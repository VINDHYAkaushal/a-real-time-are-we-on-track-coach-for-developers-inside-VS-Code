import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { CandidateStage } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";

export const dynamic = "force-dynamic";

async function requireMembership(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return { error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) return { error: NextResponse.json({ error: "No company workspace" }, { status: 403 }) };
  return { userId, membership };
}

export async function GET(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const stage = searchParams.get("stage");
  const q = searchParams.get("q")?.trim() ?? "";
  const allowedStages = new Set([
    "inbox",
    "reviewing",
    "shortlist",
    "interview",
    "offer",
    "reject",
  ]);
  const stageFilter = stage && allowedStages.has(stage) ? stage : null;

  const candidates = await prisma.candidate.findMany({
    where: {
      companyId: auth.membership.companyId,
      ...(stageFilter ? { stage: stageFilter as CandidateStage } : {}),
      ...(q
        ? {
            OR: [
              { username: { contains: q } },
              { notes: { contains: q } },
            ],
          }
        : {}),
    },
    include: {
      latestSnapshot: true,
    },
    orderBy: [{ stage: "asc" }, { updatedAt: "desc" }],
    take: 250,
  });

  return NextResponse.json(
    candidates.map((c) => ({
      id: c.id,
      username: c.username,
      stage: c.stage,
      source: c.source,
      notes: c.notes,
      tags: c.tags,
      updatedAt: c.updatedAt.toISOString(),
      addedAt: c.addedAt.toISOString(),
      snapshot: c.latestSnapshot
        ? {
            id: c.latestSnapshot.id,
            computedAt: c.latestSnapshot.computedAt.toISOString(),
            buildScore: c.latestSnapshot.buildScore,
            subScores: c.latestSnapshot.subScores,
            languageMix: c.latestSnapshot.languageMix,
          }
        : null,
    })),
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const body = (await req.json().catch(() => null)) as { usernameOrUrl?: unknown; notes?: unknown } | null;
  const usernameOrUrl = typeof body?.usernameOrUrl === "string" ? body.usernameOrUrl : "";
  const username = normalizeGitHubUsername(usernameOrUrl);
  if (!username) return NextResponse.json({ error: "Invalid username or URL" }, { status: 400 });

  const latestSnapshot = await prisma.snapshot.findFirst({
    where: { username },
    orderBy: { computedAt: "desc" },
  });

  const notes = typeof body?.notes === "string" ? body.notes.slice(0, 500) : null;

  const candidate = await prisma.candidate.upsert({
    where: { companyId_username: { companyId: auth.membership.companyId, username } },
    update: {
      notes: notes ?? undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
    },
    create: {
      companyId: auth.membership.companyId,
      username,
      source: "dashboard",
      stage: "inbox",
      notes: notes ?? undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
      addedByUserId: auth.userId,
    },
    include: { latestSnapshot: true },
  });

  return NextResponse.json({
    ok: true,
    candidate: {
      id: candidate.id,
      username: candidate.username,
      stage: candidate.stage,
      snapshot: candidate.latestSnapshot
        ? {
            id: candidate.latestSnapshot.id,
            computedAt: candidate.latestSnapshot.computedAt.toISOString(),
            buildScore: candidate.latestSnapshot.buildScore,
            subScores: candidate.latestSnapshot.subScores,
            languageMix: candidate.latestSnapshot.languageMix,
          }
        : null,
    },
  });
}

