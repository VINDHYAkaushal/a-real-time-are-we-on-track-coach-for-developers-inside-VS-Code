import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireNotBanned } from "@/lib/admin";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const viewer = await requireNotBanned(session);
  if (!viewer.ok) return new Response(viewer.message, { status: viewer.status });
  const login = viewer.login;
  const userId = viewer.userId;

  const { id: proposalId } = await params;

  try {
    await prisma.signalProposalUpvote.create({
      data: { proposalId, userId },
    });
  } catch {
    // unique constraint -> already upvoted; treat as OK
  }

  const counts = await prisma.signalProposal.findUnique({
    where: { id: proposalId },
    select: { _count: { select: { upvotes: true, comments: true } } },
  });

  return Response.json({
    ok: true,
    upvotes: counts?._count.upvotes ?? 0,
    comments: counts?._count.comments ?? 0,
    viewerHasUpvoted: true,
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const viewer = await requireNotBanned(session);
  if (!viewer.ok) return new Response(viewer.message, { status: viewer.status });
  const userId = viewer.userId;

  const { id: proposalId } = await params;

  await prisma.signalProposalUpvote.deleteMany({ where: { proposalId, userId } });

  const counts = await prisma.signalProposal.findUnique({
    where: { id: proposalId },
    select: { _count: { select: { upvotes: true, comments: true } } },
  });

  return Response.json({
    ok: true,
    upvotes: counts?._count.upvotes ?? 0,
    comments: counts?._count.comments ?? 0,
    viewerHasUpvoted: false,
  });
}

