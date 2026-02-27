import { readLatestSnapshot, readAIAnalysis } from "@/lib/snapshotStore";
import { mockBuildScore, mockSubScores } from "@/lib/identityMock";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  const { username: raw } = await ctx.params;
  const username = decodeURIComponent(raw || "");

  const [snapshot, ai] = await Promise.all([readLatestSnapshot(username), readAIAnalysis(username)]);

  const sub = snapshot?.subScores ?? mockSubScores(username);
  const buildScore = snapshot?.buildScore ?? mockBuildScore(sub);
  const tier = buildScore >= 850 ? "S" : buildScore >= 700 ? "A" : buildScore >= 500 ? "B" : "C";
  const topLangs = snapshot?.topLanguages?.slice(0, 3).map((l) => l.name) ?? [];
  const summarySnippet = ai?.summary ? ai.summary.split(".").slice(0, 2).join(".").slice(0, 160) + "." : null;

  return Response.json(
    {
      ok: true,
      username,
      buildScore,
      tier,
      topLangs,
      summarySnippet,
      subScores: sub,
    },
    {
      status: 200,
      headers: {
        // Cache at the edge/CDN; OG images don't need to be realtime.
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}

