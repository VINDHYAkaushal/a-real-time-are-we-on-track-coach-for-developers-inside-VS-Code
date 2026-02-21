import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STAGES = [
  "inbox",
  "reviewing",
  "shortlist",
  "interview",
  "offer",
  "reject",
] as const;

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) return NextResponse.json({ error: "No company workspace" }, { status: 403 });

  const candidates = await prisma.candidate.findMany({
    where: { companyId: membership.companyId },
    include: { latestSnapshot: true },
    take: 2000,
  });

  const stages: Record<string, number> = Object.fromEntries(STAGES.map((s) => [s, 0]));
  const langCounts = new Map<string, number>();
  let scoredCount = 0;
  let scoreSum = 0;

  for (const c of candidates) {
    stages[c.stage] = (stages[c.stage] ?? 0) + 1;
    const snap = c.latestSnapshot;
    if (!snap) continue;
    scoredCount += 1;
    scoreSum += snap.buildScore;

    const mix = snap.languageMix as unknown;
    if (Array.isArray(mix)) {
      for (const lang of (mix as { name?: unknown }[]).slice(0, 3)) {
        if (typeof lang?.name === "string" && lang.name) {
          langCounts.set(lang.name, (langCounts.get(lang.name) ?? 0) + 1);
        }
      }
    }
  }

  const topLanguages = Array.from(langCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const avgBuildScore = scoredCount ? Math.round(scoreSum / scoredCount) : null;

  return NextResponse.json({
    stages,
    totals: {
      candidates: candidates.length,
      withSnapshot: scoredCount,
      avgBuildScore,
    },
    topLanguages,
  });
}

