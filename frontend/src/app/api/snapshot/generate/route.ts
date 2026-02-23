import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { generateAIAnalysis } from "@/lib/ai";
import { getUserIdByLogin, isDataFresh } from "@/lib/freshness";
import { generateSnapshotFromSelection } from "@/lib/githubSnapshot";
import { saveSnapshot, storeAIAnalysis } from "@/lib/snapshotStore";

export const runtime = "nodejs";

async function listRecentRepos(token: string) {
  const url = new URL("https://api.github.com/user/repos");
  url.searchParams.set("visibility", "all");
  url.searchParams.set("affiliation", "owner,collaborator,organization_member");
  url.searchParams.set("per_page", "100");
  url.searchParams.set("sort", "updated");
  url.searchParams.set("direction", "desc");
  url.searchParams.set("page", "1");

  const res = await fetch(url.toString(), {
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
  const json = (await res.json()) as Array<{ full_name?: unknown }> | unknown;
  if (!Array.isArray(json)) return [];
  return json
    .map((r) => (typeof r?.full_name === "string" ? r.full_name : null))
    .filter(Boolean) as string[];
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const token = session?.accessToken ?? null;
  if (!login || !token) return new Response("Unauthorized", { status: 401 });

  // Check for ?force=true to bypass freshness check
  const url = new URL(req.url);
  const force = url.searchParams.get("force") === "true";

  // Freshness check: skip re-ingestion if data is < 24 hours old
  if (!force) {
    const userId = await getUserIdByLogin(login);
    if (userId) {
      const fresh = await isDataFresh(userId);
      if (fresh) {
        return Response.json({ ok: true, cached: true, profileUrl: `/${encodeURIComponent(login)}` });
      }
    }
  }

  const repos = await listRecentRepos(token);
  if (!repos.length) return new Response("No repos found for this account", { status: 400 });

  // Default: use top N most recently updated repos to avoid a picker screen.
  const selected = repos.slice(0, 12);

  try {
    const { snapshot, rawData } = await generateSnapshotFromSelection({
      githubLogin: login,
      accessToken: token,
      repos: selected,
    });
    await saveSnapshot(login, snapshot, rawData);

    // Run AI analysis (non-blocking — don't fail the whole request if AI is down)
    const userId = await getUserIdByLogin(login);
    if (userId) {
      try {
        const analysis = await generateAIAnalysis(rawData, snapshot.subScores);
        await storeAIAnalysis(userId, analysis);
      } catch (aiErr) {
        console.error("[generate] AI analysis failed (non-fatal):", aiErr instanceof Error ? aiErr.message : aiErr);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Snapshot generation failed";
    return new Response(msg, { status: 502 });
  }

  return Response.json({ ok: true, cached: false, profileUrl: `/${encodeURIComponent(login)}` });
}
