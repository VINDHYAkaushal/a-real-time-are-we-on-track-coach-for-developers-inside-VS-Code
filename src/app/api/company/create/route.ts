import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as
    | { name?: unknown; slug?: unknown }
    | null;

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const requestedSlug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!name) return NextResponse.json({ error: "Missing name" }, { status: 400 });

  const base = slugify(requestedSlug || name);
  if (!base) return NextResponse.json({ error: "Invalid slug" }, { status: 400 });

  // Ensure user doesn't already have a company.
  const existing = await prisma.companyMember.findFirst({ where: { userId } });
  if (existing) {
    const membership = await prisma.companyMember.findUnique({
      where: { companyId_userId: { companyId: existing.companyId, userId } },
      include: { company: true },
    });
    return NextResponse.json(
      {
        error: "Already has company",
        membership: membership
          ? {
              role: membership.role,
              company: { id: membership.company.id, name: membership.company.name, slug: membership.company.slug },
            }
          : null,
      },
      { status: 409 },
    );
  }

  let slug = base;
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.company.findUnique({ where: { slug } });
    if (!exists) break;
    slug = `${base}-${Math.floor(Math.random() * 10000)}`;
  }
  const conflict = await prisma.company.findUnique({ where: { slug } });
  if (conflict) return NextResponse.json({ error: "Slug unavailable" }, { status: 409 });

  const company = await prisma.company.create({
    data: {
      name,
      slug,
      members: {
        create: { userId, role: "admin" },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    company: { id: company.id, name: company.name, slug: company.slug },
  });
}

