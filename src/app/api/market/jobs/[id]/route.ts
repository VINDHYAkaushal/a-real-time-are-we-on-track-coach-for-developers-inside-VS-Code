import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      company: { select: { id: true, name: true, slug: true } },
      _count: { select: { applications: true } },
    },
  });

  if (!job || !job.active) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: job.id,
    title: job.title,
    location: job.location,
    description: job.description,
    updatedAt: job.updatedAt.toISOString(),
    company: job.company,
    applicantCount: job._count.applications,
  });
}

