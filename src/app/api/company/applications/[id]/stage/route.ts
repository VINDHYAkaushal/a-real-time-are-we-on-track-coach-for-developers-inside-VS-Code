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

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) return NextResponse.json({ error: "No company workspace" }, { status: 403 });

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { stage?: unknown } | null;
  const stage = typeof body?.stage === "string" ? body.stage : "";
  if (!allowedStages.has(stage)) return NextResponse.json({ error: "Invalid stage" }, { status: 400 });

  const app = await prisma.application.findUnique({ where: { id } });
  if (!app || app.companyId !== membership.companyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updated = await prisma.application.update({
    where: { id },
    data: { stage: stage as ApplicationStage },
  });

  return NextResponse.json({
    ok: true,
    application: { id: updated.id, stage: updated.stage, username: updated.username, jobId: updated.jobId },
  });
}

