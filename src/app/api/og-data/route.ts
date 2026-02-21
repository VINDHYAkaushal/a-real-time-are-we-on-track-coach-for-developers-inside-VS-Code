import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

function scoreTier(score: number): "S" | "A" | "B" | "C" {
  if (score >= 850) return "S";
  if (score >= 700) return "A";
  if (score >= 500) return "B";
  return "C";
}

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const u = searchParams.get("u");
  if (!u) return NextResponse.json({ error: "Missing u" }, { status: 400 });

  const snap = await prisma.snapshot.findFirst({
    where: { username: u },
    orderBy: { computedAt: "desc" },
  });

  if (!snap) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const metrics = snap.metrics as unknown as {
    profile?: { login?: string; name?: string | null; avatarUrl?: string };
  };
  const profile = metrics?.profile;

  const languageMix = (snap.languageMix as unknown as { name: string }[]) ?? [];
  const topLang = languageMix[0]?.name ?? null;

  return NextResponse.json({
    username: u,
    name: profile?.name ?? null,
    login: profile?.login ?? u,
    avatarUrl: profile?.avatarUrl ?? null,
    buildScore: snap.buildScore,
    tier: scoreTier(snap.buildScore),
    topLanguage: topLang,
    computedAt: snap.computedAt.toISOString(),
  });
}

