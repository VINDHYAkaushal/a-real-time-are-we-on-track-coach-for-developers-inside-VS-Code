import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const admin = await requireAdmin(session);
  if (!admin.ok) return new Response(admin.message, { status: admin.status });

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const takeRaw = url.searchParams.get("take");
  const take = Math.max(1, Math.min(50, Number(takeRaw ?? "20") || 20));

  if (!q) return Response.json({ ok: true, users: [] }, { headers: { "Cache-Control": "no-store" } });

  const rows = await prisma.user.findMany({
    where: {
      OR: [
        { username: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { githubId: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      username: true,
      name: true,
      email: true,
      githubId: true,
      avatarUrl: true,
      role: true,
      bannedAt: true,
      banReason: true,
      createdAt: true,
      _count: {
        select: {
          signalProposals: true,
          signalProposalComments: true,
          signalProposalUpvotes: true,
        },
      },
    },
  });

  return Response.json(
    {
      ok: true,
      users: rows.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        githubId: u.githubId,
        avatarUrl: u.avatarUrl,
        role: u.role,
        bannedAt: u.bannedAt?.toISOString() ?? null,
        banReason: u.banReason ?? null,
        createdAt: u.createdAt.toISOString(),
        counts: {
          proposals: u._count.signalProposals,
          comments: u._count.signalProposalComments,
          upvotes: u._count.signalProposalUpvotes,
        },
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

