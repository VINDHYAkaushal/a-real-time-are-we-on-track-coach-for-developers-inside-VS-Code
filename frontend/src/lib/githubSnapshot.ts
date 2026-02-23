import type { CommitTimingData, Snapshot, SubScores } from "./snapshotTypes";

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

export type CommitMessageSample = {
  sha: string;
  repo: string;
  message: string;
  date: string;
  additions: number;
  deletions: number;
};

export type RepoStructure = {
  repo: string;
  topLevelFiles: string[];
  hasTests: boolean;
  hasCI: boolean;
  hasLintConfig: boolean;
};

export type ReadmeSnippet = {
  repo: string;
  content: string;
};

export type ExtendedRepoMeta = {
  fullName: string;
  isFork: boolean;
  topics: string[];
  defaultBranch: string;
  archived: boolean;
  createdAt: string;
  openIssues: number;
};

/** Raw GitHub data collected during ingestion, for persistence. */
export type RawGitHubData = {
  raw_repos: RepoMeta[];
  raw_commits: Array<{ date: string; repo: string }>;
  raw_languages: Record<string, number>;
  raw_prs: PRData[];
  raw_review_comments: ReviewComment[];
  raw_commit_messages: CommitMessageSample[];
  raw_repo_structures: RepoStructure[];
  raw_readme_snippets: ReadmeSnippet[];
  raw_commit_timing: CommitTimingData;
  raw_contribution_calendar: Array<{ date: string; count: number }>;
  raw_repo_metadata_extended: ExtendedRepoMeta[];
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

async function fetchCommitMessages(
  fullName: string,
  token: string,
  sinceIso: string,
): Promise<CommitMessageSample[]> {
  const base = repoApiBase(fullName);
  if (!base) return [];
  try {
    type CommitResp = Array<{
      sha?: string;
      commit?: { message?: string; author?: { date?: string } };
      stats?: { additions?: number; deletions?: number };
    }>;
    const url = `${base}/commits?since=${encodeURIComponent(sinceIso)}&per_page=10`;
    const data = await gh<CommitResp>(url, token);
    return data.map((c) => ({
      sha: c.sha ?? "",
      repo: fullName,
      message: (c.commit?.message ?? "").slice(0, 500),
      date: c.commit?.author?.date ?? "",
      additions: c.stats?.additions ?? 0,
      deletions: c.stats?.deletions ?? 0,
    }));
  } catch {
    return [];
  }
}

async function fetchReviewComments(
  login: string,
  token: string,
  sinceIso: string,
): Promise<ReviewComment[]> {
  try {
    const q = `type:pr+reviewed-by:${login}+updated:>=${sinceIso.slice(0, 10)}`;
    const searchUrl = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&per_page=10&sort=updated&order=desc`;
    type SearchResult = { items?: Array<{ pull_request?: { url?: string }; repository_url?: string }> };
    const search = await gh<SearchResult>(searchUrl, token);
    const comments: ReviewComment[] = [];
    for (const item of (search.items ?? []).slice(0, 10)) {
      const prUrl = item.pull_request?.url;
      if (!prUrl) continue;
      try {
        type ReviewResp = Array<{ body?: string; submitted_at?: string }>;
        const reviews = await gh<ReviewResp>(`${prUrl}/reviews?per_page=5`, token);
        const repo = item.repository_url?.replace("https://api.github.com/repos/", "") ?? "";
        for (const r of reviews) {
          if (r.body && r.body.trim()) {
            comments.push({
              body: r.body.slice(0, 500),
              repo,
              created_at: r.submitted_at ?? "",
              pull_request_url: prUrl,
            });
          }
        }
      } catch {
        // skip this PR's reviews
      }
      if (comments.length >= 30) break;
    }
    return comments.slice(0, 30);
  } catch {
    return [];
  }
}

async function fetchRepoTree(
  fullName: string,
  token: string,
  defaultBranch: string,
): Promise<RepoStructure> {
  const empty: RepoStructure = { repo: fullName, topLevelFiles: [], hasTests: false, hasCI: false, hasLintConfig: false };
  const base = repoApiBase(fullName);
  if (!base) return empty;
  try {
    type TreeResp = { tree?: Array<{ path?: string; type?: string }> };
    const data = await gh<TreeResp>(`${base}/git/trees/${encodeURIComponent(defaultBranch)}`, token);
    const files = (data.tree ?? []).map((t) => t.path ?? "").filter(Boolean);
    const lower = files.map((f) => f.toLowerCase());
    return {
      repo: fullName,
      topLevelFiles: files.slice(0, 50),
      hasTests: lower.some((f) => /^(test|tests|__tests__|spec|__test__)$/i.test(f) || /jest|vitest|pytest|mocha/.test(f)),
      hasCI: lower.some((f) => f === ".github" || f === ".circleci" || f === "jenkinsfile" || f === ".travis.yml"),
      hasLintConfig: lower.some((f) => /eslint|prettier|\.editorconfig|biome|stylelint|pylint|ruff/.test(f)),
    };
  } catch {
    return empty;
  }
}

async function fetchReadmeSnippet(fullName: string, token: string): Promise<ReadmeSnippet | null> {
  const base = repoApiBase(fullName);
  if (!base) return null;
  try {
    const res = await fetch(`${base}/readme`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github.raw+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return { repo: fullName, content: text.slice(0, 500) };
  } catch {
    return null;
  }
}

async function fetchExtendedRepoMeta(fullName: string, token: string): Promise<ExtendedRepoMeta | null> {
  const base = repoApiBase(fullName);
  if (!base) return null;
  try {
    type RepoResp = {
      full_name: string;
      fork: boolean;
      topics?: string[];
      default_branch: string;
      archived: boolean;
      created_at: string;
      open_issues_count: number;
    };
    const r = await gh<RepoResp>(base, token);
    return {
      fullName: r.full_name,
      isFork: Boolean(r.fork),
      topics: r.topics ?? [],
      defaultBranch: r.default_branch ?? "main",
      archived: Boolean(r.archived),
      createdAt: r.created_at ?? "",
      openIssues: r.open_issues_count ?? 0,
    };
  } catch {
    return null;
  }
}

function computeCommitTiming(commits: Array<{ date: string }>): CommitTimingData {
  const hourDistribution: Record<number, number> = {};
  const dayDistribution: Record<string, number> = {};
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  for (const c of commits) {
    if (!c.date) continue;
    const d = new Date(c.date);
    if (isNaN(d.getTime())) continue;
    const hour = d.getUTCHours();
    hourDistribution[hour] = (hourDistribution[hour] ?? 0) + 1;
    const dayName = dayNames[d.getUTCDay()];
    dayDistribution[dayName] = (dayDistribution[dayName] ?? 0) + 1;
  }
  return { hourDistribution, dayDistribution };
}

function computeLongestStreak(calendar: Array<{ date: string; count: number }>): number {
  let longest = 0;
  let current = 0;
  for (const day of calendar) {
    if (day.count > 0) {
      current++;
      if (current > longest) longest = current;
    } else {
      current = 0;
    }
  }
  return longest;
}

function computeSubScores(params: {
  commits90: number;
  activeDays90: number;
  languageCount: number;
  topLanguagePct: number;
  stars: number;
  forks: number;
  mergedPRs?: number;
  longestStreak?: number;
  hasTestsRatio?: number;
  hasCIRatio?: number;
  topicCount?: number;
  originalRepoRatio?: number;
  reviewCommentsGiven?: number;
  forkContributions?: number;
}): SubScores {
  const streak = params.longestStreak ?? 0;
  const regularity = params.activeDays90 > 0 ? clamp(params.activeDays90 / 90, 0, 1) : 0;

  // Consistency: active days (50%) + longest streak (30%) + regularity (20%)
  const consistency = Math.round(
    100 *
      (clamp(params.activeDays90 / 75, 0, 1) * 0.5 +
        clamp(streak / 30, 0, 1) * 0.3 +
        regularity * 0.2),
  );

  // Velocity: commit volume (40%) + merged PRs (35%) + atomic commit signal (25%)
  const commitVelocity = logNorm(params.commits90, 600);
  const prVelocity = logNorm(params.mergedPRs ?? 0, 50);
  const atomicSignal = params.commits90 > 0 ? clamp(params.commits90 / Math.max(params.activeDays90, 1) / 5, 0, 1) : 0;
  const velocity = Math.round(100 * (commitVelocity * 0.4 + prVelocity * 0.35 + atomicSignal * 0.25));

  // Depth: top language focus (30%) + has-tests ratio (25%) + has-CI ratio (25%) + commit volume (20%)
  const testsRatio = params.hasTestsRatio ?? 0;
  const ciRatio = params.hasCIRatio ?? 0;
  const depth = Math.round(
    100 *
      clamp(
        (params.topLanguagePct / 100) * 0.3 +
          testsRatio * 0.25 +
          ciRatio * 0.25 +
          logNorm(params.commits90, 400) * 0.2,
        0,
        1,
      ),
  );

  // Breadth: language count (40%) + topic diversity (30%) + original-repo ratio (30%)
  const topicDiversity = clamp((params.topicCount ?? 0) / 10, 0, 1);
  const originalRatio = params.originalRepoRatio ?? 1;
  const breadth = Math.round(
    100 *
      (clamp((params.languageCount - 1) / 8, 0, 1) * 0.4 +
        topicDiversity * 0.3 +
        originalRatio * 0.3),
  );

  // Community: stars+forks (50%) + review comments given (30%) + fork contributions (20%)
  const starsForks = logNorm(params.stars + params.forks, 20000);
  const reviewSignal = logNorm(params.reviewCommentsGiven ?? 0, 50);
  const forkSignal = logNorm(params.forkContributions ?? 0, 20);
  const community = Math.round(100 * clamp(starsForks * 0.5 + reviewSignal * 0.3 + forkSignal * 0.2, 0, 1));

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

  // --- Deep ingestion: extended repo metadata (reuses cached repo API responses where possible) ---
  const extendedMetas: ExtendedRepoMeta[] = [];
  for (const m of metas) {
    const ext = await fetchExtendedRepoMeta(m.fullName, params.accessToken);
    if (ext) extendedMetas.push(ext);
  }

  // Build a map of defaultBranch per repo
  const defaultBranchMap = new Map<string, string>();
  for (const ext of extendedMetas) {
    defaultBranchMap.set(ext.fullName, ext.defaultBranch);
  }

  // Top repos by stars for deeper fetches
  const sortedByStars = [...metas].sort((a, b) => b.stars - a.stars);
  const top5 = sortedByStars.slice(0, 5);
  const top8 = sortedByStars.slice(0, 8);

  // Fetch commit messages for top 5 repos
  const commitMessages: CommitMessageSample[] = [];
  for (const m of top5) {
    const msgs = await fetchCommitMessages(m.fullName, params.accessToken, sinceIso);
    commitMessages.push(...msgs);
  }

  // Fetch review comments
  const reviewComments = await fetchReviewComments(params.githubLogin, params.accessToken, sinceIso);

  // Fetch repo tree structures for top 8
  const repoStructures: RepoStructure[] = [];
  for (const m of top8) {
    const branch = defaultBranchMap.get(m.fullName) ?? "main";
    repoStructures.push(await fetchRepoTree(m.fullName, params.accessToken, branch));
  }

  // Fetch README snippets for top 5
  const readmeSnippets: ReadmeSnippet[] = [];
  for (const m of top5) {
    const snippet = await fetchReadmeSnippet(m.fullName, params.accessToken);
    if (snippet) readmeSnippets.push(snippet);
  }

  // --- Derive signals ---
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
  const longestStreak = computeLongestStreak(recent);
  const commitTimingData = computeCommitTiming(allCommits);

  const stars = metas.reduce((acc, r) => acc + r.stars, 0);
  const forks = metas.reduce((acc, r) => acc + r.forks, 0);

  const mergedPRs = prs.filter((p) => p.merged).length;

  // Derived ratios for enhanced scoring
  const reposWithStructure = repoStructures.length || 1;
  const hasTestsRatio = repoStructures.filter((r) => r.hasTests).length / reposWithStructure;
  const hasCIRatio = repoStructures.filter((r) => r.hasCI).length / reposWithStructure;

  const allTopics = new Set<string>();
  for (const ext of extendedMetas) {
    for (const t of ext.topics) allTopics.add(t);
  }
  const topicCount = allTopics.size;

  const originalRepos = extendedMetas.filter((e) => !e.isFork).length;
  const originalRepoRatio = extendedMetas.length > 0 ? originalRepos / extendedMetas.length : 1;
  const forkRatio = extendedMetas.length > 0 ? 1 - originalRepoRatio : 0;

  const forkContributions = extendedMetas.filter((e) => e.isFork).length;

  const subScores = computeSubScores({
    commits90,
    activeDays90,
    languageCount,
    topLanguagePct,
    stars,
    forks,
    mergedPRs,
    longestStreak,
    hasTestsRatio,
    hasCIRatio,
    topicCount,
    originalRepoRatio,
    reviewCommentsGiven: reviewComments.length,
    forkContributions,
  });
  const score = buildScore(subScores);

  // Build repo nodes with extended metadata
  const extMetaMap = new Map<string, ExtendedRepoMeta>();
  for (const ext of extendedMetas) extMetaMap.set(ext.fullName, ext);
  const structureMap = new Map<string, RepoStructure>();
  for (const s of repoStructures) structureMap.set(s.repo, s);

  const repoNodes = metas
    .map((m) => {
      const recency = clamp(1 - (Date.now() - new Date(m.pushedAt).getTime()) / (1000 * 60 * 60 * 24 * 180), 0, 1);
      const impact = 0.5 * logNorm(m.stars, 8000) + 0.25 * logNorm(m.forks, 1000) + 0.25 * recency;
      const ext = extMetaMap.get(m.fullName);
      const struct = structureMap.get(m.fullName);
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
        isFork: ext?.isFork,
        topics: ext?.topics,
        hasTests: struct?.hasTests,
        hasCI: struct?.hasCI,
      };
    })
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 60);

  const topLanguages = languageMix.slice(0, 5).map((l) => ({ name: l.name, pct: Math.round(l.pct * 10) / 10 }));

  return {
    snapshot: {
      computedAt: computedAt.toISOString(),
      githubLogin: params.githubLogin,
      buildScore: score,
      subScores,
      calendar: { recent },
      repos: repoNodes,
      commitTimingData,
      forkRatio,
      topLanguages,
    },
    rawData: {
      raw_repos: metas,
      raw_commits: allCommits,
      raw_languages: languageBytes,
      raw_prs: prs,
      raw_review_comments: reviewComments,
      raw_commit_messages: commitMessages,
      raw_repo_structures: repoStructures,
      raw_readme_snippets: readmeSnippets,
      raw_commit_timing: commitTimingData,
      raw_contribution_calendar: recent,
      raw_repo_metadata_extended: extendedMetas,
    },
  };
}
