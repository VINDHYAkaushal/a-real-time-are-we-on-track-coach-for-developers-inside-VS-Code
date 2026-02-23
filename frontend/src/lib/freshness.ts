import { supabase } from "./supabase";

const FRESHNESS_HOURS = 24;

/** Look up the internal user UUID from their GitHub username. */
export async function getUserIdByLogin(login: string): Promise<string | null> {
  const { data } = await supabase
    .from("users")
    .select("id")
    .ilike("username", login)
    .single();
  return data?.id ?? null;
}

/** Returns true if the user's github_data was ingested less than 24 hours ago. */
export async function isDataFresh(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from("github_data")
    .select("ingested_at")
    .eq("user_id", userId)
    .order("ingested_at", { ascending: false })
    .limit(1)
    .single();

  if (!data?.ingested_at) return false;

  const ingestedAt = new Date(data.ingested_at);
  const ageMs = Date.now() - ingestedAt.getTime();
  return ageMs < FRESHNESS_HOURS * 60 * 60 * 1000;
}
