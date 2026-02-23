import { supabase } from "./supabase";
import type { Snapshot, SubScores } from "./snapshotTypes";
import type { RawGitHubData } from "./githubSnapshot";

/** Look up the internal user UUID from their GitHub username. */
async function getUserId(username: string): Promise<string | null> {
  const { data } = await supabase
    .from("users")
    .select("id")
    .ilike("username", username)
    .single();
  return data?.id ?? null;
}

/** Persist raw GitHub data to the github_data table (upsert by user). */
export async function storeGitHubData(userId: string, raw: RawGitHubData) {
  // Delete old row if exists, then insert fresh
  await supabase.from("github_data").delete().eq("user_id", userId);
  const { error } = await supabase.from("github_data").insert({
    user_id: userId,
    raw_repos: raw.raw_repos,
    raw_commits: raw.raw_commits,
    raw_languages: raw.raw_languages,
    raw_prs: raw.raw_prs,
  });
  if (error) console.error("[snapshotStore] failed to store github_data:", error.message);
}

/**
 * Persist scores to the scores table.
 * DB columns use weighted ranges: consistency 0-300, velocity 0-250, depth 0-200, breadth 0-150, community 0-100.
 */
export async function storeScores(userId: string, total: number, sub: SubScores) {
  // Delete old row, insert fresh
  await supabase.from("scores").delete().eq("user_id", userId);
  const { error } = await supabase.from("scores").insert({
    user_id: userId,
    total,
    consistency: Math.round(sub.consistency * 3),   // 0-100 → 0-300
    velocity: Math.round(sub.velocity * 2.5),       // 0-100 → 0-250
    depth: Math.round(sub.depth * 2),               // 0-100 → 0-200
    breadth: Math.round(sub.breadth * 1.5),         // 0-100 → 0-150
    community: Math.round(sub.community * 1),       // 0-100 → 0-100
  });
  if (error) console.error("[snapshotStore] failed to store scores:", error.message);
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
  const { data: user } = await supabase
    .from("users")
    .select("id, username, avatar_url")
    .ilike("username", login)
    .single();
  if (!user) return null;

  const [ghResult, scoreResult] = await Promise.all([
    supabase.from("github_data").select("*").eq("user_id", user.id).order("ingested_at", { ascending: false }).limit(1).single(),
    supabase.from("scores").select("*").eq("user_id", user.id).order("calculated_at", { ascending: false }).limit(1).single(),
  ]);

  const ghData = ghResult.data;
  const scoreData = scoreResult.data;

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
  const rawCommits = (ghData?.raw_commits ?? []) as Array<{ date: string; repo: string }>;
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
  const rawRepos = (ghData?.raw_repos ?? []) as Array<{
    name: string; htmlUrl: string; description: string | null;
    language: string | null; stars: number; forks: number;
    private: boolean; updatedAt: string;
  }>;
  const repos = rawRepos.slice(0, 60).map((r) => ({
    name: r.name,
    url: r.htmlUrl,
    description: r.description,
    primaryLanguage: r.language,
    stars: r.stars,
    forks: r.forks,
    private: r.private,
    updatedAt: r.updatedAt,
  }));

  return {
    computedAt: scoreData.calculated_at ?? ghData?.ingested_at ?? new Date().toISOString(),
    githubLogin: user.username,
    buildScore: scoreData.total ?? 0,
    subScores,
    calendar: { recent },
    repos,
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
