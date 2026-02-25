import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.trim().length > 0;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const admin = await requireAdmin(session);
  if (!admin.ok) return new Response(admin.message, { status: admin.status });

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const reason = isNonEmptyString(body.reason) ? body.reason.trim().slice(0, 300) : null;

  const updated = await prisma.user.update({
    where: { id },
    data: {
      bannedAt: new Date(),
      banReason: reason,
      bannedById: admin.userId,
    },
    select: { id: true, username: true, role: true, bannedAt: true, banReason: true },
  });

  await prisma.adminAction.create({
    data: {
      actorId: admin.userId,
      action: "BAN_USER",
      targetUserId: updated.id,
      reason: reason ?? undefined,
      meta: { username: updated.username },
    },
  });

  return Response.json({
    ok: true,
    user: {
      id: updated.id,
      username: updated.username,
      role: updated.role,
      bannedAt: updated.bannedAt?.toISOString() ?? null,
      banReason: updated.banReason ?? null,
    },
  });
}

