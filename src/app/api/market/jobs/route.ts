import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();

  const jobs = await prisma.job.findMany({
    where: {
      active: true,
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { company: { name: { contains: q } } },
              { company: { slug: { contains: q } } },
            ],
          }
        : {}),
    },
    include: {
      company: { select: { id: true, name: true, slug: true } },
      _count: { select: { applications: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return NextResponse.json(
    jobs.map((j) => ({
      id: j.id,
      title: j.title,
      location: j.location,
      description: j.description,
      active: j.active,
      updatedAt: j.updatedAt.toISOString(),
      company: j.company,
      applicantCount: j._count.applications,
    })),
  );
}

