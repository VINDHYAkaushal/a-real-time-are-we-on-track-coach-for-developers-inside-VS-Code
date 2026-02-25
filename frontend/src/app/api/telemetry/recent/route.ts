import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function devBypassEnabled() {
  // Explicit opt-in; intended for local smoke testing.
  return process.env.DEV_TELEMETRY_BYPASS === "1";
}

async function getOrCreateDevUserId() {
  const username = (process.env.DEV_TELEMETRY_BYPASS_LOGIN ?? "dev").slice(0, 39);
  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (existing?.id) return existing.id;
  const created = await prisma.user.create({ data: { username }, select: { id: true } });
  return created.id;
}

type EventRow = {
  ts: string;
  type: string;
  payload: unknown;
  session_id: string;
};

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const limitRaw = url.searchParams.get("limit");
  const limit = Math.max(1, Math.min(200, Number(limitRaw ?? "50") || 50));

  const tokRow = await prisma.intentExtensionToken.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, lastUsedAt: true, label: true },
  });

  const evRows = await prisma.intentEvent.findMany({
    where: { userId },
    orderBy: { ts: "desc" },
    take: limit,
    select: { ts: true, type: true, payload: true, sessionId: true, session: { select: { repoRoot: true, startedAt: true } } },
  });

  const events = (evRows ?? []).map((e) => ({
    ts: e.ts.toISOString(),
    type: e.type,
    payload: e.payload ?? {},
    session_id: e.sessionId,
    repo_root: e.session?.repoRoot ?? null,
    started_at: e.session?.startedAt ? e.session.startedAt.toISOString() : null,
  })) as Array<EventRow & { repo_root: string | null; started_at: string | null }>;

  const payload = {
    ok: true,
    token: tokRow
      ? {
          label: tokRow.label ?? null,
          created_at: tokRow.createdAt?.toISOString?.() ?? null,
          last_used_at: tokRow.lastUsedAt?.toISOString?.() ?? null,
        }
      : null,
    events: events.map((e: any) => ({
      ts: e.ts,
      type: e.type,
      session_id: e.session_id,
      repo_root: e.repo_root ?? null,
      payload: e.payload ?? {},
    })),
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

