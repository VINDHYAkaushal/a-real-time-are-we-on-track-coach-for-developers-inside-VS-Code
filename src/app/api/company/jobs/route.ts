import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function requireMembership(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return { error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    include: { company: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) return { error: NextResponse.json({ error: "No company workspace" }, { status: 403 }) };
  return { userId, membership };
}

export async function GET(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const jobs = await prisma.job.findMany({
    where: { companyId: auth.membership.companyId },
    include: { _count: { select: { applications: true } } },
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
      createdAt: j.createdAt.toISOString(),
      updatedAt: j.updatedAt.toISOString(),
      applicantCount: j._count.applications,
    })),
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const body = (await req.json().catch(() => null)) as
    | { title?: unknown; location?: unknown; description?: unknown; active?: unknown }
    | null;

  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 140) : "";
  const location = typeof body?.location === "string" ? body.location.trim().slice(0, 140) : null;
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 5000) : null;
  const active = typeof body?.active === "boolean" ? body.active : true;

  if (!title) return NextResponse.json({ error: "Missing title" }, { status: 400 });

  const job = await prisma.job.create({
    data: {
      companyId: auth.membership.companyId,
      title,
      location: location || undefined,
      description: description || undefined,
      active,
    },
  });

  return NextResponse.json({
    ok: true,
    job: {
      id: job.id,
      title: job.title,
      location: job.location,
      description: job.description,
      active: job.active,
      createdAt: job.createdAt.toISOString(),
      updatedAt: job.updatedAt.toISOString(),
    },
  });
}

