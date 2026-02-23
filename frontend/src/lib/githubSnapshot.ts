import type { Snapshot, SubScores } from "./snapshotTypes";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

function logNorm(n: number, max: number) {
  const x = Math.log10(1 + Math.max(0, n));
  const m = Math.log10(1 + Math.max(1, max));
  return clamp(x / m, 0, 1);
}

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

type RepoMeta = {
  fullName: string;
  name: string;
  htmlUrl: string;
  description: string | null;
  private: boolean;
  updatedAt: string;
  pushedAt: string;
  language: string | null;
  stars: number;
  forks: number;
  size: number;
};

export type PRData = {
  title: string;
  body: string | null;
  state: string;
  merged: boolean;
  repo: string;
  created_at: string;
  comments: number;
};

export type ReviewComment = {
  body: string;
  repo: string;
  created_at: string;
  pull_request_url: string;
};

/** Raw GitHub data collected during ingestion, for persistence. */
export type RawGitHubData = {
  raw_repos: RepoMeta[];
  raw_commits: Array<{ date: string; repo: string }>;
  raw_languages: Record<string, number>;
  raw_prs: PRData[];
};

function repoApiBase(fullName: string) {
  const [owner, repo, ...rest] = fullName.split("/");
  if (!owner || !repo || rest.length) return null;
  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

async function gh<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `GitHub API error (${res.status})`);
  }
  return (await res.json()) as T;
}

async function fetchRepoMeta(fullName: string, token: string): Promise<RepoMeta> {
  type RepoResp = {
    full_name: string;
    name: string;
    html_url: string;
    description: string | null;
    private: boolean;
    updated_at: string;
    pushed_at: string;
    language: string | null;
    stargazers_count: number;
    forks_count: number;
    size: number;
  };
  const base = repoApiBase(fullName);
  if (!base) throw new Error(`Invalid repo full name: ${fullName}`);
  const r = await gh<RepoResp>(base, token);
  return {
    fullName: r.full_name,
    name: r.name,
    htmlUrl: r.html_url,
    description: r.description ?? null,
    private: Boolean(r.private),
    updatedAt: r.updated_at,
    pushedAt: r.pushed_at,
    language: r.language ?? null,
    stars: Number(r.stargazers_count ?? 0) || 0,
    forks: Number(r.forks_count ?? 0) || 0,
    size: Number(r.size ?? 0) || 0,
  };
}

async function fetchLanguages(fullName: string, token: string): Promise<Record<string, number>> {
  const base = repoApiBase(fullName);
  if (!base) return {};
  return await gh<Record<string, number>>(`${base}/languages`, token);
}

async function fetchCommitDatesSince(fullName: string, token: string, sinceIso: string, perPage = 100): Promise<string[]> {
  type CommitResp = Array<{ commit?: { author?: { date?: string } } }>;
  const base = repoApiBase(fullName);
  if (!base) return [];
  const url = new URL(`${base}/commits`);
  url.searchParams.set("since", sinceIso);
  url.searchParams.set("per_page", String(perPage));
  const data = await gh<CommitResp>(url.toString(), token);
  const out: string[] = [];
  for (const c of data) {
    const date = c?.commit?.author?.date;
    if (typeof date === "string") out.push(date);
  }
  return out;
}

async function fetchRecentPRs(
  login: string,
  token: string,
  sinceIso: string,
  perPage = 50,
): Promise<PRData[]> {
  // Search for PRs authored by this user across all repos
  const q = `type:pr+author:${login}+created:>=${sinceIso.slice(0, 10)}`;
  const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&per_page=${perPage}&sort=created&order=desc`;
  type SearchResult = {
    items?: Array<{
      title?: string;
      body?: string | null;
      state?: string;
      pull_request?: { merged_at?: string | null };
      repository_url?: string;
      created_at?: string;
      comments?: number;
    }>;
  };
  try {
    const data = await gh<SearchResult>(url, token);
    return (data.items ?? []).map((item) => ({
      title: item.title ?? "",
      body: item.body ?? null,
      state: item.state ?? "unknown",
      merged: Boolean(item.pull_request?.merged_at),
      repo: item.repository_url?.replace("https://api.github.com/repos/", "") ?? "",
      created_at: item.created_at ?? "",
      comments: Number(item.comments ?? 0),
    }));
  } catch {
    return [];
  }
}

function computeSubScores(params: {
  commits90: number;
  activeDays90: number;
  languageCount: number;
  topLanguagePct: number;
  stars: number;
  forks: number;
  mergedPRs?: number;
}): SubScores {
  // Velocity now blends commit volume (60%) with merged PRs (40%)
  const commitVelocity = logNorm(params.commits90, 600);
  const prVelocity = logNorm(params.mergedPRs ?? 0, 50);
  const velocity = Math.round(100 * (commitVelocity * 0.6 + prVelocity * 0.4));
  const consistency = Math.round(100 * clamp(params.activeDays90 / 75, 0, 1));
  const breadth = Math.round(100 * clamp((params.languageCount - 1) / 8, 0, 1));

  const depth = Math.round(
    100 *
      clamp(
        (params.topLanguagePct / 100) * 0.65 + logNorm(params.commits90, 400) * 0.35,
        0,
        1,
      ),
  );

  const community = Math.round(100 * clamp(logNorm(params.stars + params.forks, 20000), 0, 1));

  return { consistency, velocity, breadth, depth, community };
}

function buildScore(sub: SubScores) {
  const score =
    (sub.consistency * 0.3 +
      sub.velocity * 0.25 +
      sub.breadth * 0.2 +
      sub.depth * 0.15 +
      sub.community * 0.1) *
    10;
  return Math.round(clamp(score, 0, 1000));
}

export type SnapshotResult = {
  snapshot: Snapshot;
  rawData: RawGitHubData;
};

export async function generateSnapshotFromSelection(params: {
  githubLogin: string;
  accessToken: string;
  repos: string[];
}): Promise<SnapshotResult> {
  const computedAt = new Date();
  const since90 = new Date(computedAt);
  since90.setDate(since90.getDate() - 90);
  const sinceIso = since90.toISOString();

  const selected = params.repos.slice(0, 20);
  const forCalendar = selected.slice(0, 12);

  const metas: RepoMeta[] = [];
  for (const fullName of selected) {
    try {
      metas.push(await fetchRepoMeta(fullName, params.accessToken));
    } catch {
      // ignore invalid/missing repos; keep generating
    }
  }
  if (!metas.length) {
    throw new Error("Could not fetch metadata for any selected repos.");
  }

  const languageBytes: Record<string, number> = {};
  for (const m of metas) {
    try {
      const langs = await fetchLanguages(m.fullName, params.accessToken);
      for (const [k, v] of Object.entries(langs)) {
        languageBytes[k] = (languageBytes[k] ?? 0) + (Number(v) || 0);
      }
    } catch {
      // ignore language errors; still generate snapshot
    }
  }

  const totalBytes = Object.values(languageBytes).reduce((acc, v) => acc + v, 0);
  const languageMix = Object.entries(languageBytes)
    .map(([name, bytes]) => ({ name, bytes, pct: totalBytes ? (bytes / totalBytes) * 100 : 0 }))
    .sort((a, b) => b.bytes - a.bytes);

  const topLanguagePct = languageMix[0]?.pct ?? 0;
  const languageCount = languageMix.filter((l) => l.pct >= 5).length || Math.min(1, languageMix.length);

  const countsByDate = new Map<string, number>();
  let commits90 = 0;
  const allCommits: Array<{ date: string; repo: string }> = [];
  for (const fullName of forCalendar) {
    try {
      const dates = await fetchCommitDatesSince(fullName, params.accessToken, sinceIso, 100);
      commits90 += dates.length;
      for (const d of dates) {
        const day = d.slice(0, 10);
        countsByDate.set(day, (countsByDate.get(day) ?? 0) + 1);
        allCommits.push({ date: d, repo: fullName });
      }
    } catch {
      // ignore
    }
  }

  // Fetch PR data
  const prs = await fetchRecentPRs(params.githubLogin, params.accessToken, sinceIso);

  const recent: Array<{ date: string; count: number }> = [];
  const start = new Date(computedAt);
  start.setDate(start.getDate() - 179);
  for (let i = 0; i < 180; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = isoDate(d);
    recent.push({ date: key, count: countsByDate.get(key) ?? 0 });
  }

  const activeDays90 = recent.slice(-90).filter((d) => d.count > 0).length;

  const stars = metas.reduce((acc, r) => acc + r.stars, 0);
  const forks = metas.reduce((acc, r) => acc + r.forks, 0);

  const mergedPRs = prs.filter((p) => p.merged).length;
  const subScores = computeSubScores({ commits90, activeDays90, languageCount, topLanguagePct, stars, forks, mergedPRs });
  const score = buildScore(subScores);

  const repoNodes = metas
    .map((m) => {
      const recency = clamp(1 - (Date.now() - new Date(m.pushedAt).getTime()) / (1000 * 60 * 60 * 24 * 180), 0, 1);
      const impact = 0.5 * logNorm(m.stars, 8000) + 0.25 * logNorm(m.forks, 1000) + 0.25 * recency;
      return {
        name: m.name,
        url: m.htmlUrl,
        description: m.description,
        primaryLanguage: m.language,
        stars: m.stars,
        forks: m.forks,
        private: m.private,
        updatedAt: m.updatedAt,
        score: Math.round(impact * 1000),
      };
    })
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 60);

  return {
    snapshot: {
      computedAt: computedAt.toISOString(),
      githubLogin: params.githubLogin,
      buildScore: score,
      subScores,
      calendar: { recent },
      repos: repoNodes,
    },
    rawData: {
      raw_repos: metas,
      raw_commits: allCommits,
      raw_languages: languageBytes,
      raw_prs: prs,
    },
  };
}
