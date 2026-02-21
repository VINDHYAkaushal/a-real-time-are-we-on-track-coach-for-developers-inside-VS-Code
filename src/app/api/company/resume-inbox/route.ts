import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";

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

const allowedStatus = new Set(["inbox", "accepted", "rejected"]);

export async function GET(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { searchParams } = new URL(req.url);
  const statusRaw = searchParams.get("status") ?? "inbox";
  const status = allowedStatus.has(statusRaw) ? statusRaw : "inbox";

  const items = await prisma.resumeInboxItem.findMany({
    where: { companyId: auth.membership.companyId, status: status as never },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    status,
    items: items.map((i) => ({
      id: i.id,
      status: i.status,
      createdAt: i.createdAt.toISOString(),
      reviewedAt: i.reviewedAt?.toISOString() ?? null,
      blob: {
        pathname: i.blobPathname,
        url: i.blobUrl,
        downloadUrl: i.blobDownloadUrl,
        originalFilename: i.originalFilename,
        contentType: i.contentType,
        sizeBytes: i.sizeBytes,
      },
      displayName: i.displayName,
      githubLogin: i.githubLogin,
      email: i.email,
      note: i.note,
      detected: i.detected,
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const body = (await req.json().catch(() => null)) as
    | {
        blob?: unknown;
        detected?: unknown;
        extractedText?: unknown;
        displayName?: unknown;
        githubLogin?: unknown;
        email?: unknown;
        note?: unknown;
      }
    | null;

  const blob =
    body?.blob && typeof body.blob === "object"
      ? (body.blob as {
          pathname?: unknown;
          url?: unknown;
          downloadUrl?: unknown;
          originalFilename?: unknown;
          contentType?: unknown;
          sizeBytes?: unknown;
        })
      : null;

  if (
    !blob ||
    typeof blob.pathname !== "string" ||
    typeof blob.url !== "string" ||
    typeof blob.downloadUrl !== "string" ||
    typeof blob.originalFilename !== "string" ||
    typeof blob.contentType !== "string" ||
    typeof blob.sizeBytes !== "number"
  ) {
    return NextResponse.json({ error: "Invalid blob" }, { status: 400 });
  }

  const githubLoginRaw = typeof body?.githubLogin === "string" ? body.githubLogin : "";
  const githubLogin = normalizeGitHubUsername(githubLoginRaw) || null;
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : null;
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim().slice(0, 200) : null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : null;

  const item = await prisma.resumeInboxItem.create({
    data: {
      companyId: auth.membership.companyId,
      status: "inbox",
      blobPathname: blob.pathname,
      blobUrl: blob.url,
      blobDownloadUrl: blob.downloadUrl,
      originalFilename: blob.originalFilename.slice(0, 260),
      contentType: blob.contentType.slice(0, 100),
      sizeBytes: Math.max(0, Math.floor(blob.sizeBytes)),
      detected: body?.detected ?? undefined,
      extractedText: body?.extractedText ?? undefined,
      displayName: displayName ?? undefined,
      githubLogin: githubLogin ?? undefined,
      email: email ?? undefined,
      note: note ?? undefined,
    },
  });

  return NextResponse.json({ id: item.id });
}

