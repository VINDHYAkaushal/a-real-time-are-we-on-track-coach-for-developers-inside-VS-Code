import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { ApplicationStage } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const allowedStages = new Set([
  "inbox",
  "reviewing",
  "shortlist",
  "interview",
  "offer",
  "reject",
]);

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

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      company: { select: { id: true, name: true, slug: true } },
      _count: { select: { applications: true } },
    },
  });

  if (!job || job.companyId !== auth.membership.companyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const stage = searchParams.get("stage");
  const stageFilter = stage && allowedStages.has(stage) ? stage : null;
  const q = (searchParams.get("q") ?? "").trim();

  const applications = await prisma.application.findMany({
    where: {
      companyId: auth.membership.companyId,
      jobId: job.id,
      ...(stageFilter ? { stage: stageFilter as ApplicationStage } : {}),
      ...(q
        ? {
            OR: [
              { username: { contains: q } },
              { email: { contains: q } },
              { note: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: [{ stage: "asc" }, { updatedAt: "desc" }],
    take: 500,
  });

  return NextResponse.json({
    job: {
      id: job.id,
      title: job.title,
      location: job.location,
      active: job.active,
      updatedAt: job.updatedAt.toISOString(),
      company: job.company,
      applicantCount: job._count.applications,
    },
    applications: applications.map((a) => ({
      id: a.id,
      username: a.username,
      stage: a.stage,
      email: a.email,
      note: a.note,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
  });
}

