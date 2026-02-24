import { prisma } from "./db";
import type { Snapshot, SubScores } from "./snapshotTypes";
import type { RawGitHubData } from "./githubSnapshot";
import type { AIAnalysis } from "./ai";

/** Look up the internal user UUID from their GitHub username. */
async function getUserId(username: string): Promise<string | null> {
  const user = await prisma.user.findFirst({
    where: { username: { equals: username, mode: "insensitive" } },
    select: { id: true },
  });
  return user?.id ?? null;
}

/** Persist raw GitHub data to the github_data table (upsert by user). */
export async function storeGitHubData(userId: string, raw: RawGitHubData) {
  // Delete old row if exists, then insert fresh
  await prisma.gitHubData.deleteMany({ where: { userId } });
  try {
    await prisma.gitHubData.create({
      data: {
        userId,
        rawRepos: raw.raw_repos,
        rawCommits: raw.raw_commits,
        rawLanguages: raw.raw_languages,
        rawPrs: raw.raw_prs,
        rawReviewComments: raw.raw_review_comments ?? [],
        rawCommitMessages: raw.raw_commit_messages ?? [],
        rawRepoStructures: raw.raw_repo_structures ?? [],
        rawReadmeSnippets: raw.raw_readme_snippets ?? [],
        rawCommitTiming: raw.raw_commit_timing ?? {},
        rawContributionCalendar: raw.raw_contribution_calendar ?? [],
        rawRepoMetadataExtended: raw.raw_repo_metadata_extended ?? [],
      },
    });
  } catch (e) {
    console.error("[snapshotStore] failed to store github_data:", e);
  }
}

/**
 * Persist scores to the scores table.
 * DB columns use weighted ranges: consistency 0-300, velocity 0-250, depth 0-200, breadth 0-150, community 0-100.
 */
export async function storeScores(userId: string, total: number, sub: SubScores) {
  // Delete old row, insert fresh
  await prisma.score.deleteMany({ where: { userId } });
  try {
    await prisma.score.create({
      data: {
        userId,
        total,
        consistency: Math.round(sub.consistency * 3), // 0-100 → 0-300
        velocity: Math.round(sub.velocity * 2.5), // 0-100 → 0-250
        depth: Math.round(sub.depth * 2), // 0-100 → 0-200
        breadth: Math.round(sub.breadth * 1.5), // 0-100 → 0-150
        community: Math.round(sub.community * 1), // 0-100 → 0-100
      },
    });
  } catch (e) {
    console.error("[snapshotStore] failed to store scores:", e);
  }
}

/** Persist AI analysis to the profiles table. */
export async function storeAIAnalysis(userId: string, analysis: AIAnalysis) {
  try {
    await prisma.profile.upsert({
      where: { userId },
      update: {
        aiSummary: analysis.summary,
        aiStrengths: analysis.strengths,
        aiWorkStyle: analysis.workStyle,
        updatedAt: new Date(),
      },
      create: {
        userId,
        aiSummary: analysis.summary,
        aiStrengths: analysis.strengths,
        aiWorkStyle: analysis.workStyle,
      },
    });
  } catch (e) {
    console.error("[snapshotStore] failed to store AI analysis:", e);
  }
}

/** Read AI analysis from the profiles table. */
export async function readAIAnalysis(login: string): Promise<AIAnalysis | null> {
  const userId = await getUserId(login);
  if (!userId) return null;

  const data = await prisma.profile.findUnique({
    where: { userId },
    select: { aiSummary: true, aiStrengths: true, aiWorkStyle: true },
  });

  if (!data?.aiSummary) return null;

  return {
    summary: data.aiSummary,
    strengths: Array.isArray(data.aiStrengths) ? (data.aiStrengths as any[]) : [],
    workStyle: (data.aiWorkStyle as string | null) ?? "",
  };
}

/** Save a full snapshot: raw GitHub data + scores. */
export async function saveSnapshot(
  username: string,
  snapshot: Snapshot,
  rawData: RawGitHubData,
) {
  const userId = await getUserId(username);
  if (!userId) {
    console.error("[snapshotStore] user not found:", username);
    return;
  }
  await Promise.all([
    storeGitHubData(userId, rawData),
    storeScores(userId, snapshot.buildScore, snapshot.subScores),
  ]);
}

/** Read the latest snapshot for a user by reconstructing from DB tables. */
export async function readLatestSnapshot(login: string): Promise<Snapshot | null> {
  const user = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true, username: true, avatarUrl: true },
  });
  if (!user) return null;

  const [ghData, scoreData] = await Promise.all([
    prisma.gitHubData.findUnique({ where: { userId: user.id } }),
    prisma.score.findUnique({ where: { userId: user.id } }),
  ]);

  if (!scoreData) return null;

  // Convert weighted DB scores back to 0-100 range
  const subScores: SubScores = {
    consistency: Math.round((scoreData.consistency ?? 0) / 3),
    velocity: Math.round((scoreData.velocity ?? 0) / 2.5),
    depth: Math.round((scoreData.depth ?? 0) / 2),
    breadth: Math.round((scoreData.breadth ?? 0) / 1.5),
    community: scoreData.community ?? 0,
  };

  // Reconstruct calendar from raw commits if available
  const rawCommits = (ghData?.rawCommits ?? []) as Array<{ date: string; repo: string }>;
  const countsByDate = new Map<string, number>();
  for (const c of rawCommits) {
    const day = c.date?.slice(0, 10);
    if (day) countsByDate.set(day, (countsByDate.get(day) ?? 0) + 1);
  }
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - 179);
  const recent: Array<{ date: string; count: number }> = [];
  for (let i = 0; i < 180; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    recent.push({ date: key, count: countsByDate.get(key) ?? 0 });
  }

  // Reconstruct repo nodes from raw repos
  const rawRepos = (ghData?.rawRepos ?? []) as Array<{
    name: string; htmlUrl: string; description: string | null;
    language: string | null; stars: number; forks: number;
    private: boolean; updatedAt: string;
  }>;

  // Build lookup maps from extended metadata and structures
  const extendedMetas = (ghData?.rawRepoMetadataExtended ?? []) as Array<{
    fullName: string; isFork: boolean; topics: string[];
  }>;
  const extMetaByName = new Map<string, { isFork: boolean; topics: string[] }>();
  for (const ext of extendedMetas) {
    const shortName = ext.fullName?.split("/")[1];
    if (shortName) extMetaByName.set(shortName, ext);
  }

  const structures = (ghData?.rawRepoStructures ?? []) as Array<{
    repo: string; hasTests: boolean; hasCI: boolean;
  }>;
  const structByName = new Map<string, { hasTests: boolean; hasCI: boolean }>();
  for (const s of structures) {
    const shortName = s.repo?.split("/")[1];
    if (shortName) structByName.set(shortName, s);
  }

  const repos = rawRepos.slice(0, 60).map((r) => {
    const ext = extMetaByName.get(r.name);
    const struct = structByName.get(r.name);
    return {
      name: r.name,
      url: r.htmlUrl,
      description: r.description,
      primaryLanguage: r.language,
      stars: r.stars,
      forks: r.forks,
      private: r.private,
      updatedAt: r.updatedAt,
      isFork: ext?.isFork,
      topics: ext?.topics,
      hasTests: struct?.hasTests,
      hasCI: struct?.hasCI,
    };
  });

  // Compute additional snapshot fields
  const commitTimingData = ghData?.rawCommitTiming as import("./snapshotTypes").CommitTimingData | undefined;
  const forkCount = extendedMetas.filter((e) => e.isFork).length;
  const forkRatio = extendedMetas.length > 0 ? forkCount / extendedMetas.length : undefined;

  const rawLangs = (ghData?.rawLanguages ?? {}) as Record<string, number>;
  const totalBytes = Object.values(rawLangs).reduce((acc, v) => acc + v, 0);
  const topLanguages = totalBytes > 0
    ? Object.entries(rawLangs)
        .map(([name, bytes]) => ({ name, pct: Math.round((bytes / totalBytes) * 1000) / 10 }))
        .sort((a, b) => b.pct - a.pct)
        .slice(0, 5)
    : undefined;

  const dataFreshness = ghData?.ingestedAt?.toISOString?.() ?? undefined;

  return {
    computedAt: scoreData.calculatedAt?.toISOString?.() ?? ghData?.ingestedAt?.toISOString?.() ?? new Date().toISOString(),
    githubLogin: user.username,
    buildScore: scoreData.total ?? 0,
    subScores,
    calendar: { recent },
    repos,
    commitTimingData: commitTimingData ?? undefined,
    forkRatio,
    topLanguages,
    dataFreshness,
  };
}

/** Read snapshot history (currently returns single latest — extend later for trend). */
export async function readSnapshotHistory(login: string, _take = 10): Promise<Snapshot[]> {
  const latest = await readLatestSnapshot(login);
  return latest ? [latest] : [];
}

// Keep backward compat — old callers used appendSnapshot
export const appendSnapshot = async (snapshot: Snapshot) => {
  // No-op: use saveSnapshot(username, snapshot, rawData) instead
  console.warn("[snapshotStore] appendSnapshot is deprecated; use saveSnapshot instead");
};
