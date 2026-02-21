import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { ApplicationStage } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";

export const dynamic = "force-dynamic";

const allowedStages = new Set([
  "inbox",
  "reviewing",
  "shortlist",
  "interview",
  "offer",
  "reject",
]);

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

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { id } = await ctx.params;

  const job = await prisma.job.findUnique({
    where: { id },
    include: {
      company: { select: { id: true, name: true, slug: true } },
      _count: { select: { applications: true } },
    },
  });

  if (!job || job.companyId !== auth.membership.companyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const stage = searchParams.get("stage");
  const stageFilter = stage && allowedStages.has(stage) ? stage : null;
  const q = (searchParams.get("q") ?? "").trim();

  const applications = await prisma.application.findMany({
    where: {
      companyId: auth.membership.companyId,
      jobId: job.id,
      ...(stageFilter ? { stage: stageFilter as ApplicationStage } : {}),
      ...(q
        ? {
            OR: [
              { username: { contains: q } },
              { email: { contains: q } },
              { note: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: [{ stage: "asc" }, { updatedAt: "desc" }],
    take: 500,
  });

  return NextResponse.json({
    job: {
      id: job.id,
      title: job.title,
      location: job.location,
      active: job.active,
      updatedAt: job.updatedAt.toISOString(),
      company: job.company,
      applicantCount: job._count.applications,
    },
    applications: applications.map((a) => ({
      id: a.id,
      username: a.username,
      stage: a.stage,
      email: a.email,
      note: a.note,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
  });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireMembership(req);
  if ("error" in auth) return auth.error;

  const { id: jobId } = await ctx.params;

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { id: true, companyId: true },
  });
  if (!job || job.companyId !== auth.membership.companyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = (await req.json().catch(() => null)) as
    | {
        githubLogin?: unknown;
        email?: unknown;
        displayName?: unknown;
        note?: unknown;
        resume?: unknown;
      }
    | null;

  const githubLoginRaw = typeof body?.githubLogin === "string" ? body.githubLogin : "";
  const githubLogin = normalizeGitHubUsername(githubLoginRaw);
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : null;
  const displayName =
    typeof body?.displayName === "string" ? body.displayName.trim().slice(0, 200) : null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : null;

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

  // Keep a company-wide pool record.
  await prisma.candidate.upsert({
    where: { companyId_username: { companyId: auth.membership.companyId, username } },
    update: {
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
    },
    create: {
      companyId: auth.membership.companyId,
      username,
      source: "resume_viewer",
      stage: "inbox",
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
      addedByUserId: auth.userId,
    },
  });

  const existing = await prisma.application.findFirst({
    where: {
      companyId: auth.membership.companyId,
      jobId: job.id,
      username,
      userId: null,
    },
    orderBy: { updatedAt: "desc" },
  });

  const application = existing
    ? await prisma.application.update({
        where: { id: existing.id },
        data: {
          email: email ?? undefined,
          note: notesCombined || undefined,
          stage: "inbox",
        },
      })
    : await prisma.application.create({
        data: {
          companyId: auth.membership.companyId,
          jobId: job.id,
          username,
          stage: "inbox",
          email: email ?? undefined,
          note: notesCombined || undefined,
        },
      });

  const resume =
    body?.resume && typeof body.resume === "object"
      ? (body.resume as {
          blobPathname?: unknown;
          blobUrl?: unknown;
          blobDownloadUrl?: unknown;
          originalFilename?: unknown;
          contentType?: unknown;
          sizeBytes?: unknown;
          extractedText?: unknown;
          highlights?: unknown;
        })
      : null;

  if (
    resume &&
    typeof resume.blobPathname === "string" &&
    typeof resume.blobUrl === "string" &&
    typeof resume.blobDownloadUrl === "string" &&
    typeof resume.originalFilename === "string" &&
    typeof resume.contentType === "string" &&
    typeof resume.sizeBytes === "number"
  ) {
    await prisma.resumeDocument.create({
      data: {
        companyId: auth.membership.companyId,
        jobId: job.id,
        applicationId: application.id,
        blobPathname: resume.blobPathname,
        blobUrl: resume.blobUrl,
        blobDownloadUrl: resume.blobDownloadUrl,
        originalFilename: resume.originalFilename.slice(0, 260),
        contentType: resume.contentType.slice(0, 100),
        sizeBytes: Math.max(0, Math.floor(resume.sizeBytes)),
        extractedText:
          resume.extractedText && typeof resume.extractedText === "object"
            ? (resume.extractedText as object)
            : undefined,
        highlights:
          resume.highlights && typeof resume.highlights === "object"
            ? (resume.highlights as object)
            : undefined,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    application: {
      id: application.id,
      username: application.username,
      stage: application.stage,
      email: application.email,
      note: application.note,
      updatedAt: application.updatedAt.toISOString(),
    },
  });
}

