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

export async function PATCH(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { action?: unknown } | null;
  const action = typeof body?.action === "string" ? body.action : "";

  const item = await prisma.resumeInboxItem.findFirst({
    where: { id, companyId: auth.membership.companyId },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (action === "reject") {
    await prisma.resumeInboxItem.update({
      where: { id: item.id },
      data: {
        status: "rejected",
        reviewedAt: new Date(),
        reviewedByUserId: auth.userId,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (action !== "accept") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  if (item.status === "accepted" && item.acceptedApplicationId) {
    return NextResponse.json({ ok: true, applicationId: item.acceptedApplicationId });
  }

  const githubLogin = normalizeGitHubUsername(item.githubLogin ?? "") || null;
  const email = item.email ?? null;
  const displayName = item.displayName ?? null;
  const note = item.note ?? null;

  const username =
    githubLogin ||
    (email ? `email:${email.toLowerCase()}` : null) ||
    `resume:${crypto.randomUUID()}`;

  const latestSnapshot = githubLogin
    ? await prisma.snapshot.findFirst({
        where: { username: githubLogin },
        orderBy: { computedAt: "desc" },
      })
    : null;

  const notesCombined = [
    displayName ? `Name: ${displayName}` : null,
    email ? `Email: ${email}` : null,
    note,
  ]
    .filter(Boolean)
    .join("\n");

  // Add to company-wide cards pool.
  await prisma.candidate.upsert({
    where: { companyId_username: { companyId: auth.membership.companyId, username } },
    update: {
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
      stage: "reviewing",
    },
    create: {
      companyId: auth.membership.companyId,
      username,
      source: "resume_inbox",
      stage: "reviewing",
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
      addedByUserId: auth.userId,
    },
  });

  // Persist alongside a job/application for now via a dedicated "Talent pool" job.
  const poolJob =
    (await prisma.job.findFirst({
      where: { companyId: auth.membership.companyId, title: "Talent pool" },
      select: { id: true },
    })) ??
    (await prisma.job.create({
      data: {
        companyId: auth.membership.companyId,
        title: "Talent pool",
        location: null,
        description: "Internal holding job for accepted resume inbox items.",
        active: false,
      },
      select: { id: true },
    }));

  const application = await prisma.application.create({
    data: {
      companyId: auth.membership.companyId,
      jobId: poolJob.id,
      username,
      stage: "inbox",
      email: email ?? undefined,
      note: notesCombined || undefined,
    },
  });

  await prisma.resumeDocument.create({
    data: {
      companyId: auth.membership.companyId,
      jobId: poolJob.id,
      applicationId: application.id,
      blobPathname: item.blobPathname,
      blobUrl: item.blobUrl,
      blobDownloadUrl: item.blobDownloadUrl,
      originalFilename: item.originalFilename,
      contentType: item.contentType,
      sizeBytes: item.sizeBytes,
      extractedText: item.extractedText ?? undefined,
      highlights: item.detected ?? undefined,
    },
  });

  await prisma.resumeInboxItem.update({
    where: { id: item.id },
    data: {
      status: "accepted",
      reviewedAt: new Date(),
      reviewedByUserId: auth.userId,
      acceptedApplicationId: application.id,
    },
  });

  return NextResponse.json({ ok: true, applicationId: application.id });
}

