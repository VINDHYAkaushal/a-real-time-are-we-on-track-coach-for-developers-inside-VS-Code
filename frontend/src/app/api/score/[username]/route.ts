import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username } = await params;
  const login = decodeURIComponent(username);

  // Look up user
  const user = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true, username: true, avatarUrl: true },
  });

  if (!user) {
    return Response.json({ error: "User not found" }, { status: 404 });
  }

  // Get user's scores
  const scoreRow = await prisma.score.findFirst({
    where: { userId: user.id },
    orderBy: { calculatedAt: "desc" },
  });

  if (!scoreRow) {
    return Response.json({ error: "No scores calculated yet" }, { status: 404 });
  }

  // Calculate percentiles: for each sub-score, count how many users score lower
  const allScores = await prisma.score.findMany({
    select: { total: true, consistency: true, velocity: true, depth: true, breadth: true, community: true },
  });

  const totalUsers = allScores?.length ?? 1;

  function percentile(field: string, value: number): number {
    if (!allScores || totalUsers <= 1) return 50;
    const below = allScores.filter(
      (s: Record<string, number | null>) => (s[field] ?? 0) < value,
    ).length;
    return Math.round((below / totalUsers) * 100);
  }

  // Convert weighted DB scores back to 0-100 range for display
  const subScores = {
    consistency: { score: Math.round((scoreRow.consistency ?? 0) / 3), max: 100, weight: "30%", percentile: percentile("consistency", scoreRow.consistency ?? 0) },
    velocity: { score: Math.round((scoreRow.velocity ?? 0) / 2.5), max: 100, weight: "25%", percentile: percentile("velocity", scoreRow.velocity ?? 0) },
    depth: { score: Math.round((scoreRow.depth ?? 0) / 2), max: 100, weight: "20%", percentile: percentile("depth", scoreRow.depth ?? 0) },
    breadth: { score: Math.round((scoreRow.breadth ?? 0) / 1.5), max: 100, weight: "15%", percentile: percentile("breadth", scoreRow.breadth ?? 0) },
    community: { score: scoreRow.community ?? 0, max: 100, weight: "10%", percentile: percentile("community", scoreRow.community ?? 0) },
  };

  return Response.json({
    username: user.username,
    avatarUrl: user.avatarUrl,
    buildScore: {
      total: scoreRow.total ?? 0,
      max: 1000,
      percentile: percentile("total", scoreRow.total ?? 0),
    },
    subScores,
    calculatedAt: scoreRow.calculatedAt,
  }, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=1800",
    },
  });
}
