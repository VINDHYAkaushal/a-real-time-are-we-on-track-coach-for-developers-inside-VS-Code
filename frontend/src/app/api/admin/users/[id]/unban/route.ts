import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const admin = await requireAdmin(session);
  if (!admin.ok) return new Response(admin.message, { status: admin.status });

  const { id } = await params;

  const updated = await prisma.user.update({
    where: { id },
    data: { bannedAt: null, banReason: null, bannedById: null },
    select: { id: true, username: true, role: true, bannedAt: true, banReason: true },
  });

  await prisma.adminAction.create({
    data: {
      actorId: admin.userId,
      action: "UNBAN_USER",
      targetUserId: updated.id,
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

