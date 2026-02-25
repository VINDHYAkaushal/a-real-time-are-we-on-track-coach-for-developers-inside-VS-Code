import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const admin = await requireAdmin(session);
  if (!admin.ok) return new Response(admin.message, { status: admin.status });

  const { id } = await params;

  const existing = await prisma.signalProposal.findUnique({
    where: { id },
    select: { id: true, authorId: true, name: true },
  });
  if (!existing) return new Response("Not found", { status: 404 });

  await prisma.signalProposal.delete({ where: { id } });

  await prisma.adminAction.create({
    data: {
      actorId: admin.userId,
      action: "DELETE_PROPOSAL",
      targetUserId: existing.authorId,
      targetProposalId: existing.id,
      meta: { name: existing.name },
    },
  });

  return Response.json({ ok: true });
}

