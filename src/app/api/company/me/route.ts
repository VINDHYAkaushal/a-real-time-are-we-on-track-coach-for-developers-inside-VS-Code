import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    userId,
    membership: membership
      ? {
          id: membership.id,
          role: membership.role,
          company: {
            id: membership.company.id,
            name: membership.company.name,
            slug: membership.company.slug,
          },
        }
      : null,
  });
}

