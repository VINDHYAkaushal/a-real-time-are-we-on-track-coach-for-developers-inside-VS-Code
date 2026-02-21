/**
 * Client for the viz-samples API.
 * GET http://localhost:3000/api/viz-samples?users=<comma-separated-github-usernames>
 * Returns: [{ dev_id, role, skills, consistency, velocity, breadth, depth, community }]
 */

export type VizSampleRow = {
  dev_id: string;
  role: string | null;
  skills: string[];
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};

const DEFAULT_VIZ_API = "http://localhost:3000";

function getVizSamplesBaseUrl(): string {
  if (typeof process !== "undefined" && process.env?.VIZ_SAMPLES_API_URL) {
    return process.env.VIZ_SAMPLES_API_URL;
  }
  return DEFAULT_VIZ_API;
}

/**
 * Fetches dev samples from the viz-samples API for the given GitHub usernames.
 */
export async function fetchVizSamples(usernames: string[]): Promise<VizSampleRow[]> {
  if (usernames.length === 0) return [];
  const base = getVizSamplesBaseUrl().replace(/\/$/, "");
  const usersParam = usernames.map((u) => encodeURIComponent(u.trim())).join(",");
  const url = `${base}/api/viz-samples?users=${usersParam}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`viz-samples API error: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  if (!Array.isArray(data)) {
    throw new Error("viz-samples API did not return an array");
  }
  return data as VizSampleRow[];
}
