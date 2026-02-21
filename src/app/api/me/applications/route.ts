import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const apps = await prisma.application.findMany({
    where: { userId },
    include: {
      job: {
        select: {
          id: true,
          title: true,
          location: true,
          active: true,
          company: { select: { id: true, name: true, slug: true } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return NextResponse.json(
    apps.map((a) => ({
      id: a.id,
      jobId: a.jobId,
      stage: a.stage,
      note: a.note,
      email: a.email,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      job: a.job,
    })),
  );
}

