import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const admin = await requireAdmin(session);
  if (!admin.ok) return new Response(admin.message, { status: admin.status });

  const { id: userId } = await params;
  const url = new URL(req.url);
  const takeRaw = url.searchParams.get("take");
  const take = Math.max(1, Math.min(200, Number(takeRaw ?? "100") || 100));

  const rows = await prisma.signalProposalComment.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      body: true,
      createdAt: true,
      proposal: { select: { id: true, name: true } },
      user: { select: { username: true, avatarUrl: true } },
    },
  });

  return Response.json(
    {
      ok: true,
      comments: rows.map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
        author: c.user.username,
        avatarUrl: c.user.avatarUrl ?? null,
        proposal: { id: c.proposal.id, name: c.proposal.name },
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

