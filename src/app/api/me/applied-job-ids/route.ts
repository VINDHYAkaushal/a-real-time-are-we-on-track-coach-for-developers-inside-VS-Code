import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const rows = await prisma.application.findMany({
    where: { userId },
    select: { jobId: true },
    orderBy: { updatedAt: "desc" },
    take: 2000,
  });

  return NextResponse.json({ jobIds: rows.map((r) => r.jobId) });
}

