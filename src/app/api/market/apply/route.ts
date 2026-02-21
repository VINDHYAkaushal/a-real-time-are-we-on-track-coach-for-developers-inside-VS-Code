import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ipBuckets = globalThis as unknown as {
  __applyBuckets?: Map<string, number[]>;
};
ipBuckets.__applyBuckets ??= new Map();

function rateLimit(ip: string) {
  const now = Date.now();
  const windowMs = 60_000;
  const max = 20;
  const arr = ipBuckets.__applyBuckets!.get(ip) ?? [];
  const fresh = arr.filter((t) => now - t < windowMs);
  fresh.push(now);
  ipBuckets.__applyBuckets!.set(ip, fresh);
  return fresh.length <= max;
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  if (!rateLimit(ip)) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const token = await getToken({ req: req as unknown as Parameters<typeof getToken>[0]["req"] });
  const userId = token?.sub;
  const username = typeof (token as unknown as { githubLogin?: unknown })?.githubLogin === "string"
    ? ((token as unknown as { githubLogin: string }).githubLogin || "").trim()
    : "";
  if (!userId || !username) {
    return NextResponse.json({ error: "Sign in with GitHub to apply" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as
    | { jobId?: unknown; email?: unknown; note?: unknown }
    | null;

  const jobId = typeof body?.jobId === "string" ? body.jobId.trim() : "";

  if (!jobId) return NextResponse.json({ error: "Missing jobId" }, { status: 400 });

  const job = await prisma.job.findUnique({
    where: { id: jobId },
    select: { id: true, active: true, companyId: true },
  });
  if (!job || !job.active) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : null;

  const app = await prisma.application.upsert({
    where: { jobId_userId: { jobId: job.id, userId } },
    update: {
      stage: "inbox",
      username,
      email: email || undefined,
      note: note || undefined,
    },
    create: {
      companyId: job.companyId,
      jobId: job.id,
      userId,
      username,
      stage: "inbox",
      email: email || undefined,
      note: note || undefined,
    },
  });

  return NextResponse.json({
    ok: true,
    application: { id: app.id, jobId: app.jobId, username: app.username, stage: app.stage },
  });
}

