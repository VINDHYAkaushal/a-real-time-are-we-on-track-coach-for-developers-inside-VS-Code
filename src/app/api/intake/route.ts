import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";

export const dynamic = "force-dynamic";

const ipBuckets = globalThis as unknown as {
  __intakeBuckets?: Map<string, number[]>;
};
ipBuckets.__intakeBuckets ??= new Map();

function rateLimit(ip: string) {
  const now = Date.now();
  const windowMs = 60_000;
  const max = 20;
  const arr = ipBuckets.__intakeBuckets!.get(ip) ?? [];
  const fresh = arr.filter((t) => now - t < windowMs);
  fresh.push(now);
  ipBuckets.__intakeBuckets!.set(ip, fresh);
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

  const body = (await req.json().catch(() => null)) as
    | { companySlug?: unknown; usernameOrUrl?: unknown; email?: unknown; note?: unknown }
    | null;

  const companySlug = typeof body?.companySlug === "string" ? body.companySlug.trim().toLowerCase() : "";
  const usernameOrUrl = typeof body?.usernameOrUrl === "string" ? body.usernameOrUrl : "";
  const username = normalizeGitHubUsername(usernameOrUrl);

  if (!companySlug) return NextResponse.json({ error: "Missing companySlug" }, { status: 400 });
  if (!username) return NextResponse.json({ error: "Invalid username or URL" }, { status: 400 });

  const company = await prisma.company.findUnique({ where: { slug: companySlug } });
  if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });

  const latestSnapshot = await prisma.snapshot.findFirst({
    where: { username },
    orderBy: { computedAt: "desc" },
  });

  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : null;
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : null;

  const notesCombined = [note, email ? `Email: ${email}` : null].filter(Boolean).join("\n");

  const candidate = await prisma.candidate.upsert({
    where: { companyId_username: { companyId: company.id, username } },
    update: {
      stage: "inbox",
      source: "intake",
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
    },
    create: {
      companyId: company.id,
      username,
      stage: "inbox",
      source: "intake",
      notes: notesCombined || undefined,
      latestSnapshotId: latestSnapshot?.id ?? undefined,
    },
  });

  return NextResponse.json({
    ok: true,
    candidate: { id: candidate.id, username: candidate.username, stage: candidate.stage },
  });
}

