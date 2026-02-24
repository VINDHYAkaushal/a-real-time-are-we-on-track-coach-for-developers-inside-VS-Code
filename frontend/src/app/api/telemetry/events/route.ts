import crypto from "node:crypto";

import { prisma } from "@/lib/db";

export const runtime = "nodejs";

type IncomingEvent = {
  event_id?: unknown;
  ts?: unknown;
  type?: unknown;
  payload?: unknown;
};

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function getBearerToken(req: Request) {
  const auth = req.headers.get("authorization") ?? req.headers.get("Authorization") ?? "";
  const m = /^Bearer\s+(.+)\s*$/i.exec(auth);
  return m?.[1] ?? null;
}

function isIsoDate(s: string) {
  // Cheap ISO check; server will coerce in Postgres if close enough.
  return /\d{4}-\d{2}-\d{2}T/.test(s);
}

export async function POST(req: Request) {
  const token = getBearerToken(req);
  if (!token) return new Response("Unauthorized", { status: 401 });

  const tokenHash = sha256Hex(token);
  const tokRow = await prisma.intentExtensionToken.findUnique({
    where: { tokenHash },
    select: { userId: true },
  });

  if (!tokRow?.userId) return new Response("Unauthorized", { status: 401 });

  // Best-effort: touch last_used_at (don't fail ingestion if this fails).
  try {
    await prisma.intentExtensionToken.update({
      where: { tokenHash },
      data: { lastUsedAt: new Date() },
    });
  } catch {
    // ignore
  }

  const body = (await req.json().catch(() => null)) as
    | {
        sessionId?: unknown;
        repoRoot?: unknown;
        startedAt?: unknown;
        events?: unknown;
      }
    | null;

  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : null;
  if (!sessionId) return new Response("Missing sessionId", { status: 400 });

  const repoRoot = typeof body?.repoRoot === "string" ? body.repoRoot.slice(0, 800) : null;
  const startedAt =
    typeof body?.startedAt === "string" && isIsoDate(body.startedAt) ? body.startedAt : null;

  const incomingEvents = Array.isArray(body?.events) ? (body?.events as IncomingEvent[]) : [];

  // Upsert session row so inserts don't fail on FK.
  try {
    await prisma.intentSession.upsert({
      where: { id: sessionId },
      update: {
        repoRoot,
      },
      create: {
        id: sessionId,
        userId: tokRow.userId,
        repoRoot,
        startedAt: startedAt ? new Date(startedAt) : new Date(),
      },
    });
  } catch (e) {
    console.error("[telemetry] failed to upsert session:", e);
    return new Response("Failed to upsert session", { status: 500 });
  }

  const rows = incomingEvents
    .map((e) => {
      const type = typeof e.type === "string" ? e.type.slice(0, 80) : null;
      const ts = typeof e.ts === "string" && isIsoDate(e.ts) ? e.ts : null;
      const payload = e.payload && typeof e.payload === "object" ? e.payload : {};
      return type && ts
        ? {
            userId: tokRow.userId,
            sessionId,
            ts: new Date(ts),
            type,
            payload,
          }
        : null;
    })
    .filter(Boolean) as Array<{ userId: string; sessionId: string; ts: Date; type: string; payload: object }>;

  if (!rows.length) return Response.json({ ok: true, inserted: 0 });

  try {
    await prisma.intentEvent.createMany({ data: rows as any[] });
  } catch (e) {
    console.error("[telemetry] failed to insert events:", e);
    return new Response("Failed to insert events", { status: 500 });
  }

  return Response.json({ ok: true, inserted: rows.length });
}

