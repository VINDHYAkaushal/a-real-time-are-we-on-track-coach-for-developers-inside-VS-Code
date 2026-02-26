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

type Snap = {
  ts: string;
  mode: "OnTrack" | "Drifting" | "Looping" | string;
  rollingLeverage: number; // legacy (0..2)
  pConverging?: number; // preferred (0..1)
  similarity?: number;
  churn?: number;
  iteration?: number;
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function sigmoid(x: number) {
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function parseRangeToWindowMs(rangeRaw: string | null) {
  const s = String(rangeRaw ?? "").trim().toLowerCase();
  const h = 60 * 60 * 1000;
  const d = 24 * h;
  if (s === "6h") return 6 * h;
  if (s === "24h" || s === "1d") return 24 * h;
  if (s === "7d" || s === "1w" || s === "week") return 7 * d;
  if (s === "30d" || s === "1m" || s === "month") return 30 * d;
  if (s === "all") return null;
  // default: 24h
  return 24 * h;
}

function downsampleToBuckets(snaps: Snap[], startMs: number, endMs: number, maxPoints: number) {
  if (!snaps.length) return snaps;
  const windowMs = Math.max(1, endMs - startMs);
  const target = Math.max(10, Math.min(500, maxPoints));
  const bucketMs = Math.max(1000, Math.floor(windowMs / target));
  const buckets = new Map<number, Snap>();

  for (const s of snaps) {
    const tsMs = new Date(s.ts).getTime();
    if (!Number.isFinite(tsMs)) continue;
    const idx = Math.max(0, Math.floor((tsMs - startMs) / bucketMs));
    // Keep last snap per bucket (iterating in ascending time means overwrite is safe).
    buckets.set(idx, s);
  }

  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v)
    .slice(-target);
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const limitRaw = url.searchParams.get("limit");
  const limit = Math.max(10, Math.min(500, Number(limitRaw ?? "180") || 180));
  const range = url.searchParams.get("range");
  const endMs = Date.now();
  const parsedWindowMs = parseRangeToWindowMs(range);
  let windowMs: number;
  let startMs: number;
  let startTs: Date;

  if (parsedWindowMs === null) {
    // "all" means: show the full data extent (oldest snapshot → now) so the chart fills the width.
    const earliest = await prisma.intentEvent.findFirst({
      where: { userId, type: "OPTIMIZER_STATE_SNAPSHOT" },
      orderBy: { ts: "asc" },
      select: { ts: true },
    });
    const earliestMs = earliest?.ts instanceof Date ? earliest.ts.getTime() : null;
    startMs = typeof earliestMs === "number" && Number.isFinite(earliestMs) ? earliestMs : endMs - 24 * 60 * 60 * 1000;
    startTs = new Date(startMs);
    windowMs = Math.max(1, endMs - startMs);
  } else {
    windowMs = parsedWindowMs;
    startMs = endMs - windowMs;
    startTs = new Date(startMs);
  }
  const approx = url.searchParams.get("approx") === "1";
  const sinceRaw = url.searchParams.get("since");
  const sinceMs = sinceRaw ? new Date(sinceRaw).getTime() : null;
  const waitMsRaw = url.searchParams.get("waitMs");
  const waitMs = Math.max(0, Math.min(25_000, Number(waitMsRaw ?? "0") || 0));

  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  // Long-poll: if caller provides `since`, hold the request until a newer snapshot exists or timeout.
  if (typeof sinceMs === "number" && Number.isFinite(sinceMs) && waitMs > 0) {
    const deadline = Date.now() + waitMs;
    while (Date.now() < deadline) {
      const latest = await prisma.intentEvent.findFirst({
        where: { userId, type: "OPTIMIZER_STATE_SNAPSHOT", ts: { gte: startTs } },
        orderBy: { ts: "desc" },
        select: { ts: true },
      });
      const latestMs = latest?.ts instanceof Date ? latest.ts.getTime() : null;
      if (typeof latestMs === "number" && latestMs > sinceMs) break;
      await sleep(1000);
    }
  }

  // Prefer "true" snapshots uploaded by the extension.
  const rows = await prisma.intentEvent.findMany({
    where: { userId, type: "OPTIMIZER_STATE_SNAPSHOT", ts: { gte: startTs } },
    orderBy: { ts: "asc" },
    take: Math.min(50_000, Math.max(limit * 50, 5000)),
    select: { ts: true, payload: true },
  });

  const snaps: Snap[] = (rows ?? [])
    .map((r: any) => {
      const p = (r?.payload && typeof r.payload === "object") ? (r.payload as any) : {};
      const lev = typeof p.rollingLeverage === "number" ? p.rollingLeverage : null;
      const pConv = typeof p.pConverging === "number" ? clamp01(p.pConverging) : null;
      const mode = typeof p.mode === "string" ? p.mode : "OnTrack";
      if (!(r?.ts instanceof Date) || lev === null) return null;
      return {
        ts: r.ts.toISOString(),
        mode,
        rollingLeverage: lev,
        pConverging: pConv ?? undefined,
        similarity: typeof p.similarity === "number" ? p.similarity : undefined,
        churn: typeof p.churn === "number" ? p.churn : undefined,
        iteration: typeof p.iteration === "number" ? p.iteration : undefined,
      } satisfies Snap;
    })
    .filter(Boolean) as Snap[];

  // If no snapshots yet (e.g. extension not reloaded), derive an approximation
  // from raw telemetry so the chart still populates.
  if (snaps.length === 0 && approx) {
    const evRows = await prisma.intentEvent.findMany({
      where: { userId, ts: { gte: startTs }, type: { in: ["DIAGNOSTICS_SNAPSHOT", "EDITOR_CHURN_SNAPSHOT", "ACCEPTANCE_EVENT"] } },
      orderBy: { ts: "asc" },
      take: Math.min(2500, limit * 20),
      select: { ts: true, type: true, payload: true },
    });

    let lastErrors: number | null = null;
    let churnAcc = 0;
    let iteration = 0;
    const recentLeverages: number[] = [];

    for (const r of evRows ?? []) {
      const ts = r.ts instanceof Date ? r.ts.toISOString() : null;
      const type = typeof (r as any)?.type === "string" ? String((r as any).type) : null;
      const p = (r as any)?.payload && typeof (r as any).payload === "object" ? (r as any).payload : {};
      if (!ts || !type) continue;

      if (type === "ACCEPTANCE_EVENT") {
        iteration = 0;
        churnAcc = 0;
        lastErrors = null;
        recentLeverages.length = 0;
        continue;
      }

      if (type === "EDITOR_CHURN_SNAPSHOT") {
        const churn = typeof (p as any).churn_chars === "number" ? (p as any).churn_chars : 0;
        churnAcc += Math.max(0, churn);
        continue;
      }

      if (type === "DIAGNOSTICS_SNAPSHOT") {
        const errors = typeof (p as any).errors === "number" ? (p as any).errors : null;
        if (errors === null) continue;

        const errorDelta = lastErrors === null ? 0 : lastErrors - errors; // positive is good
        const progress = clamp01(errorDelta / 5);
        const cost = clamp01(churnAcc / 80);
        const lev = cost > 0 ? progress / cost : progress > 0 ? 1 : 0;
        const rollingLeverage = Number.isFinite(lev) ? Math.max(0, Math.min(2, lev)) : 0;
        const pConverging = clamp01(sigmoid(2.2 * (rollingLeverage - 0.55) - 0.25 * cost));

        recentLeverages.push(rollingLeverage);
        if (recentLeverages.length > 5) recentLeverages.shift();

        const low = recentLeverages.length === 5 && recentLeverages.every((x) => x < 0.55);
        const mode: Snap["mode"] = low ? "Looping" : rollingLeverage < 0.55 ? "Drifting" : "OnTrack";

        iteration += 1;
        snaps.push({
          ts,
          mode,
          rollingLeverage,
          pConverging,
          churn: churnAcc,
          iteration,
        });

        lastErrors = errors;
        churnAcc = 0;
      }
    }
  }

  // Normalize to probability for graphing. Keep legacy rollingLeverage in payload for debugging.
  const normalized = snaps.map((s) => ({
    ...s,
    rollingLeverage: s.pConverging ?? clamp01(sigmoid(2.2 * (s.rollingLeverage - 0.55))),
  }));
  const points = downsampleToBuckets(normalized, startMs, endMs, limit);

  return new Response(JSON.stringify({ ok: true, points, range: { start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(), windowMs } }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

