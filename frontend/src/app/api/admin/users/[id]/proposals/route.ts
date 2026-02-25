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
  const take = Math.max(1, Math.min(100, Number(takeRaw ?? "50") || 50));

  const rows = await prisma.signalProposal.findMany({
    where: { authorId: userId },
    orderBy: { updatedAt: "desc" },
    take,
    select: {
      id: true,
      name: true,
      createdAt: true,
      updatedAt: true,
      author: { select: { username: true } },
      _count: { select: { upvotes: true, comments: true } },
    },
  });

  return Response.json(
    {
      ok: true,
      proposals: rows.map((p) => ({
        id: p.id,
        name: p.name,
        author: p.author.username,
        createdAt: p.createdAt.toISOString(),
        lastUpdated: p.updatedAt.toISOString(),
        upvotes: p._count.upvotes,
        comments: p._count.comments,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

