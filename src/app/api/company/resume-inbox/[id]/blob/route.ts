import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { get } from "@vercel/blob";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function requireMembership(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  if (!userId) return { error: NextResponse.json({ error: "Not authenticated" }, { status: 401 }) };

  const membership = await prisma.companyMember.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  if (!membership) return { error: NextResponse.json({ error: "No company workspace" }, { status: 403 }) };
  return { userId, membership };
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Missing BLOB_READ_WRITE_TOKEN" }, { status: 500 });
  }

  const { id } = await ctx.params;
  const item = await prisma.resumeInboxItem.findFirst({
    where: { id, companyId: auth.membership.companyId },
    select: {
      blobPathname: true,
      originalFilename: true,
      contentType: true,
    },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const result = await get(item.blobPathname, {
    access: "private",
    // Explicit token is safest for local + prod.
    token: process.env.BLOB_READ_WRITE_TOKEN,
    useCache: false,
  });
  if (!result) return NextResponse.json({ error: "Blob not found" }, { status: 404 });
  if (result.statusCode !== 200 || !result.stream) {
    return NextResponse.json({ error: "Blob not available" }, { status: 502 });
  }

  const filename = item.originalFilename || "resume.pdf";
  const contentType = item.contentType || "application/pdf";

  return new Response(result.stream, {
    status: 200,
    headers: {
      "content-type": contentType,
      "content-disposition": `inline; filename="${filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
}

