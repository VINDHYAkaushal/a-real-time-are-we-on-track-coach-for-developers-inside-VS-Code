import type { GitHubTelemetry } from "@/lib/githubTelemetry";

export type BuildScoreResult = {
  buildScore: number; // 0-1000
  subScores: {
    consistency: number; // 0-100
    velocity: number; // 0-100
    breadth: number; // 0-100
    depth: number; // 0-100
    community: number; // 0-100
  };
  metrics: {
    recentDays: number;
    recentTotalContributions: number;
    recentActiveDays: number;
    recentLongestStreak: number;
    recentActiveWeeks: number;
    recentPRs: number;
    recentReviews: number;
    yearTotalContributions: number;
    followers: number;
  };
  languageMix: { name: string; size: number; pct: number }[];
  topArtifacts: {
    name: string;
    url: string;
    description: string | null;
    stars: number;
    forks: number;
    primaryLanguage: string | null;
    pushedAt: string | null;
    diskUsage: number | null;
    tier: "S" | "A" | "B" | "C";
    score: number;
  }[];
  calendar: {
    recent: { date: string; count: number }[];
    year: { date: string; count: number }[];
  };
  explanation: {
    weights: Record<keyof BuildScoreResult["subScores"], number>;
    formula: string;
  };
};

const WEIGHTS = {
  consistency: 0.30,
  velocity: 0.25,
  breadth: 0.20,
  depth: 0.15,
  community: 0.10,
} as const;

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}
function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
function round(n: number) {
  return Math.round(n);
}

function flattenCalendar(cal: {
  weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
}) {
  const days = cal.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })),
  );
  days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return days;
}

function streakStats(days: { date: string; count: number }[]) {
  let longest = 0;
  let current = 0;
  for (const d of days) {
    if (d.count > 0) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  const activeDays = days.reduce((acc, d) => acc + (d.count > 0 ? 1 : 0), 0);
  const activeWeeks = (() => {
    // GitHub gives a stable 7-day grid; treat each consecutive 7-day chunk as a "week bucket".
    let weeks = 0;
    for (let i = 0; i < days.length; i += 7) {
      const sum = days.slice(i, i + 7).reduce((acc, d) => acc + d.count, 0);
      if (sum > 0) weeks += 1;
    }
    return weeks;
  })();

  return { longest, activeDays, activeWeeks };
}

function computeLanguageMix(repos: GitHubTelemetry["user"]["repositories"]["nodes"]) {
  const langTotals = new Map<string, number>();
  for (const r of repos) {
    // Include private repos for aggregate language fingerprint, but never list private repo names/URLs elsewhere.
    if (r.isArchived || r.isFork) continue;
    const edges = r.languages?.edges ?? [];
    if (edges.length) {
      for (const edge of edges) {
        const name = edge.node.name;
        const prev = langTotals.get(name) ?? 0;
        langTotals.set(name, prev + edge.size);
      }
    } else if (r.primaryLanguage?.name) {
      // Fallback: some repos return an empty languages breakdown; still count primary language.
      // Use diskUsage as a rough weight, otherwise 1.
      const name = r.primaryLanguage.name;
      const weight = Math.max(1, r.diskUsage ?? 1);
      const prev = langTotals.get(name) ?? 0;
      langTotals.set(name, prev + weight);
    }
  }
  const total = Array.from(langTotals.values()).reduce((a, b) => a + b, 0) || 1;
  const sorted = Array.from(langTotals.entries())
    .map(([name, size]) => ({ name, size, pct: (size / total) * 100 }))
    .sort((a, b) => b.size - a.size)
    .slice(0, 10);
  return sorted;
}

function repoArtifactScore(repo: GitHubTelemetry["user"]["repositories"]["nodes"][number]) {
  const stars = repo.stargazerCount;
  const forks = repo.forkCount;
  const disk = repo.diskUsage ?? 0;

  const logStars = Math.log1p(stars);
  const logForks = Math.log1p(forks);
  const logDisk = Math.log1p(disk);

  const pushedAt = repo.pushedAt ? new Date(repo.pushedAt) : null;
  const daysSincePush = pushedAt ? (Date.now() - pushedAt.getTime()) / (1000 * 60 * 60 * 24) : 9999;
  const recency = Math.exp(-daysSincePush / 180); // ~6 month half-life

  // Intentionally simple + transparent, based on repo metadata only.
  const score = 20 * logStars + 10 * logForks + 18 * logDisk + 35 * recency;
  return score;
}

function tierFromArtifactScore(score: number): "S" | "A" | "B" | "C" {
  if (score >= 180) return "S";
  if (score >= 120) return "A";
  if (score >= 70) return "B";
  return "C";
}

export function computeBuildScore(telemetry: GitHubTelemetry): BuildScoreResult {
  const repos = telemetry.user.repositories.nodes ?? [];
  const recentDays = flattenCalendar(telemetry.user.recent.contributionCalendar);
  const yearDays = flattenCalendar(telemetry.user.year.contributionCalendar);

  const recentStats = streakStats(recentDays);
  const recentTotal = telemetry.user.recent.contributionCalendar.totalContributions;
  const yearTotal = telemetry.user.year.contributionCalendar.totalContributions;

  const followers = telemetry.user.followers.totalCount;
  const recentPRs = telemetry.user.recent.totalPullRequestContributions;
  const recentReviews = telemetry.user.recent.totalPullRequestReviewContributions;

  const consistency = clamp(
    100 *
      (0.7 * clamp01(recentStats.activeDays / 90) +
        0.3 * clamp01(recentStats.longest / 30)),
    0,
    100,
  );

  const velocity = clamp(100 * (1 - Math.exp(-recentTotal / 120)), 0, 100);

  const languageMix = computeLanguageMix(repos);
  const languageCount = languageMix.filter((l) => l.pct >= 5 || l.size >= 2000).length;
  const breadth = clamp((languageCount / 8) * 100, 0, 100);

  const repoScores = repos
    // Include private repos for depth scoring (privacy-safe aggregate only).
    .filter((r) => !r.isArchived && !r.isFork)
    .map((r) => repoArtifactScore(r))
    .sort((a, b) => b - a);
  const top3avg = repoScores.slice(0, 3).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(3, repoScores.length));
  const depth = clamp((top3avg / 180) * 100, 0, 100);

  const collabSignal = recentPRs * 2 + recentReviews * 3;
  const followersSignal = Math.log1p(followers) * 8;
  const community = clamp(100 * (1 - Math.exp(-(collabSignal + followersSignal) / 45)), 0, 100);

  const buildScore =
    (consistency * WEIGHTS.consistency +
      velocity * WEIGHTS.velocity +
      breadth * WEIGHTS.breadth +
      depth * WEIGHTS.depth +
      community * WEIGHTS.community) *
    10;

  const topArtifacts = repos
    .filter((r) => !r.isArchived && !r.isFork && !r.isPrivate)
    .map((r) => {
      const score = repoArtifactScore(r);
      return {
        name: r.name,
        url: r.url,
        description: r.description,
        stars: r.stargazerCount,
        forks: r.forkCount,
        primaryLanguage: r.primaryLanguage?.name ?? null,
        pushedAt: r.pushedAt,
        diskUsage: r.diskUsage,
        tier: tierFromArtifactScore(score),
        score: round(score),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return {
    buildScore: round(buildScore),
    subScores: {
      consistency: round(consistency),
      velocity: round(velocity),
      breadth: round(breadth),
      depth: round(depth),
      community: round(community),
    },
    metrics: {
      recentDays: recentDays.length,
      recentTotalContributions: recentTotal,
      recentActiveDays: recentStats.activeDays,
      recentLongestStreak: recentStats.longest,
      recentActiveWeeks: recentStats.activeWeeks,
      recentPRs,
      recentReviews,
      yearTotalContributions: yearTotal,
      followers,
    },
    languageMix: languageMix.map((l) => ({ ...l, pct: Math.round(l.pct * 10) / 10 })),
    topArtifacts,
    calendar: {
      recent: recentDays,
      year: yearDays,
    },
    explanation: {
      weights: WEIGHTS,
      formula:
        "BuildScore (0–1000) = (Consistency×0.30 + Velocity×0.25 + Breadth×0.20 + Depth×0.15 + Community×0.10) × 10",
    },
  };
}

