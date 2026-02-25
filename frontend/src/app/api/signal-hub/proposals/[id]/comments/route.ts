import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireNotBanned } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: proposalId } = await params;
  const url = new URL(req.url);
  const takeRaw = url.searchParams.get("take");
  const take = Math.max(1, Math.min(200, Number(takeRaw ?? "50") || 50));

  const rows = await prisma.signalProposalComment.findMany({
    where: { proposalId },
    orderBy: { createdAt: "desc" },
    take,
    include: { user: { select: { username: true, avatarUrl: true } } },
  });

  const comments = rows.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.createdAt.toISOString(),
    author: c.user.username,
    avatarUrl: c.user.avatarUrl ?? null,
  }));

  return Response.json({ ok: true, comments }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const viewer = await requireNotBanned(session);
  if (!viewer.ok) return new Response(viewer.message, { status: viewer.status });
  const userId = viewer.userId;

  const { id: proposalId } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = isNonEmptyString(body.body) ? body.body.trim().slice(0, 2000) : "";
  if (!text) return new Response("Missing body", { status: 400 });

  const created = await prisma.signalProposalComment.create({
    data: { proposalId, userId, body: text },
    include: { user: { select: { username: true, avatarUrl: true } } },
  });

  const counts = await prisma.signalProposal.findUnique({
    where: { id: proposalId },
    select: { _count: { select: { upvotes: true, comments: true } } },
  });

  return Response.json(
    {
      ok: true,
      comment: {
        id: created.id,
        body: created.body,
        createdAt: created.createdAt.toISOString(),
        author: created.user.username,
        avatarUrl: created.user.avatarUrl ?? null,
      },
      counts: {
        upvotes: counts?._count.upvotes ?? 0,
        comments: counts?._count.comments ?? 0,
      },
    },
    { status: 201 },
  );
}

