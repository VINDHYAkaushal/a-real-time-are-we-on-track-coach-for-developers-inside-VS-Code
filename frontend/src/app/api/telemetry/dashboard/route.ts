import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function devBypassEnabled() {
  return process.env.DEV_TELEMETRY_BYPASS === "1";
}

async function getOrCreateDevUserId() {
  const username = (process.env.DEV_TELEMETRY_BYPASS_LOGIN ?? "dev").slice(0, 39);
  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (existing?.id) return existing.id;
  const created = await prisma.user.create({ data: { username }, select: { id: true } });
  return created.id;
}

function startForRange(range: string, now = new Date()) {
  const msDay = 24 * 60 * 60 * 1000;
  if (range === "day") return new Date(now.getTime() - 1 * msDay);
  if (range === "month") return new Date(now.getTime() - 30 * msDay);
  if (range === "all") return new Date(now.getTime() - 3650 * msDay);
  return new Date(now.getTime() - 7 * msDay);
}

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

function clampNonNeg(n: number) {
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function tokenPricePer1kUsd(): number | null {
  const raw = process.env.AI_TOKEN_PRICE_PER_1K_USD ?? process.env.TOKEN_PRICE_PER_1K_USD ?? "";
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

type SessionAgg = {
  id: string;
  repoRoot: string | null;
  startedAt: string;
  lastEventAt: string | null;
  llmCalls: number;
  retries: number;
  thrashEvents: number;
  acceptances: number;
  timeToConvergeSec: number | null;
  tokensPrompt: number | null;
  tokensCompletion: number | null;
  tokensTotal: number | null;
};

function sumTokenPayload(payload: any) {
  const prompt = typeof payload?.prompt_tokens === "number" ? payload.prompt_tokens : null;
  const completion = typeof payload?.completion_tokens === "number" ? payload.completion_tokens : null;
  const total = typeof payload?.total_tokens === "number" ? payload.total_tokens : null;
  return { prompt, completion, total };
}

function computeTimeToConvergeSec(opts: {
  startedAtIso: string;
  snapshots: Array<{ tsMs: number; p: number | null; mode: string | null }>;
}) {
  const startedAtMs = new Date(opts.startedAtIso).getTime();
  if (!Number.isFinite(startedAtMs)) return null;

  // Consider the session converged once P(converge) stays high for a few consecutive snapshots.
  const THRESH = 0.75;
  const N = 3;

  const snaps = [...opts.snapshots].sort((a, b) => a.tsMs - b.tsMs);
  let streak = 0;
  let streakStartMs: number | null = null;

  for (const s of snaps) {
    const ok = typeof s.p === "number" && Number.isFinite(s.p) && s.p >= THRESH && s.mode !== "Looping";
    if (ok) {
      if (streak === 0) streakStartMs = s.tsMs;
      streak += 1;
      if (streak >= N && streakStartMs !== null) {
        return clampNonNeg((streakStartMs - startedAtMs) / 1000);
      }
    } else {
      streak = 0;
      streakStartMs = null;
    }
  }

  return null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const range = (url.searchParams.get("range") ?? "week").toLowerCase();

  const now = new Date();
  const curStart = startForRange(range, now);
  const curEnd = now;
  const windowMs = curEnd.getTime() - curStart.getTime();
  const baseEnd = curStart;
  const baseStart = new Date(baseEnd.getTime() - windowMs);

  // Pull sessions spanning both baseline + current windows.
  const sessions = await prisma.intentSession.findMany({
    where: { userId, startedAt: { gte: baseStart } },
    orderBy: { startedAt: "desc" },
    take: 400,
    select: { id: true, repoRoot: true, startedAt: true },
  });
  const sessionIds = sessions.map((s) => s.id);

  const events = sessionIds.length
    ? await prisma.intentEvent.findMany({
        where: {
          userId,
          sessionId: { in: sessionIds },
          ts: { gte: baseStart, lte: curEnd },
          type: {
            in: [
              "ASK_PROMPT",
              "ASK_RESPONSE",
              "ASK_ERROR",
              "LLM_USAGE",
              "ACCEPTANCE_EVENT",
              "NUDGE_SHOWN",
              "OPTIMIZER_STATE_SNAPSHOT",
            ],
          },
        },
        orderBy: { ts: "asc" },
        select: { sessionId: true, ts: true, type: true, payload: true },
      })
    : [];

  const bySession = new Map<string, SessionAgg>();
  for (const s of sessions) {
    bySession.set(s.id, {
      id: s.id,
      repoRoot: s.repoRoot ?? null,
      startedAt: s.startedAt.toISOString(),
      lastEventAt: null,
      llmCalls: 0,
      retries: 0,
      thrashEvents: 0,
      acceptances: 0,
      timeToConvergeSec: null,
      tokensPrompt: null,
      tokensCompletion: null,
      tokensTotal: null,
    });
  }

  const snapshotsBySession = new Map<string, Array<{ tsMs: number; p: number | null; mode: string | null }>>();

  for (const ev of events as any[]) {
    const agg = bySession.get(String(ev.sessionId));
    if (!agg) continue;
    const ts = ev.ts instanceof Date ? ev.ts : new Date(ev.ts);
    if (!agg.lastEventAt || ts.toISOString() > agg.lastEventAt) agg.lastEventAt = ts.toISOString();

    if (ev.type === "LLM_USAGE") agg.llmCalls += 1;
    if (ev.type === "NUDGE_SHOWN") {
      const kind = typeof ev.payload?.kind === "string" ? String(ev.payload.kind) : "";
      if (!kind || kind === "LOOP_WARNING") agg.thrashEvents += 1;
    }
    if (ev.type === "ACCEPTANCE_EVENT") {
      agg.acceptances += 1;
    }
    if (ev.type === "ASK_RESPONSE" || ev.type === "LLM_USAGE") {
      const { prompt, completion, total } = sumTokenPayload(ev.payload);
      if (total !== null) {
        agg.tokensPrompt = (agg.tokensPrompt ?? 0) + (prompt ?? 0);
        agg.tokensCompletion = (agg.tokensCompletion ?? 0) + (completion ?? 0);
        agg.tokensTotal = (agg.tokensTotal ?? 0) + total;
      }
    }
    if (ev.type === "OPTIMIZER_STATE_SNAPSHOT") {
      const p = typeof ev.payload?.pConverging === "number" ? (ev.payload.pConverging as number) : null;
      const mode = typeof ev.payload?.mode === "string" ? (ev.payload.mode as string) : null;
      const arr = snapshotsBySession.get(String(ev.sessionId)) ?? [];
      arr.push({ tsMs: ts.getTime(), p, mode });
      snapshotsBySession.set(String(ev.sessionId), arr);
    }
  }

  // Compute retries as additional LLM calls beyond the first.
  for (const agg of bySession.values()) {
    agg.retries = Math.max(0, agg.llmCalls - 1);
    if (agg.timeToConvergeSec === null) {
      const snaps = snapshotsBySession.get(agg.id) ?? [];
      agg.timeToConvergeSec = computeTimeToConvergeSec({ startedAtIso: agg.startedAt, snapshots: snaps });
    }
  }

  const inWindow = (iso: string, start: Date, end: Date) => {
    const t = new Date(iso).getTime();
    return t >= start.getTime() && t <= end.getTime();
  };

  const baseSessions = [...bySession.values()].filter((s) => inWindow(s.startedAt, baseStart, baseEnd));
  const curSessions = [...bySession.values()].filter((s) => inWindow(s.startedAt, curStart, curEnd));

  const avg = (vals: Array<number | null>) => {
    const xs = vals.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (!xs.length) return null;
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };

  const sum = (vals: Array<number | null>) => {
    const xs = vals.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    if (!xs.length) return null;
    return xs.reduce((a, b) => a + b, 0);
  };

  const baseAvgRetries = avg(baseSessions.map((s) => s.retries));
  const curAvgRetries = avg(curSessions.map((s) => s.retries));
  const baseAvgTtc = avg(baseSessions.map((s) => s.timeToConvergeSec));
  const curAvgTtc = avg(curSessions.map((s) => s.timeToConvergeSec));
  const baseThrash = sum(baseSessions.map((s) => s.thrashEvents)) ?? 0;
  const curThrash = sum(curSessions.map((s) => s.thrashEvents)) ?? 0;

  const baseTokens = sum(baseSessions.map((s) => s.tokensTotal));
  const curTokens = sum(curSessions.map((s) => s.tokensTotal));

  const price = tokenPricePer1kUsd();
  const baseCostUsd = price !== null && typeof baseTokens === "number" ? (baseTokens / 1000) * price : null;
  const curCostUsd = price !== null && typeof curTokens === "number" ? (curTokens / 1000) * price : null;

  const baselineTokensPerSession = avg(baseSessions.map((s) => s.tokensTotal)) ?? null;
  const baselineRetriesPerSession = baseAvgRetries ?? null;

  // Time series buckets (daily).
  const days: string[] = [];
  const dayBucketsCur = new Map<string, { tokens: number; retries: number }>();
  const dayBucketsBase = new Map<string, { tokens: number; retries: number }>();

  const msDay = 24 * 60 * 60 * 1000;
  for (let t = curStart.getTime(); t <= curEnd.getTime(); t += msDay) {
    const d = new Date(t);
    days.push(isoDay(d));
    dayBucketsCur.set(isoDay(d), { tokens: 0, retries: 0 });
    dayBucketsBase.set(isoDay(new Date(t - windowMs)), { tokens: 0, retries: 0 });
  }

  for (const s of curSessions) {
    const day = isoDay(new Date(s.startedAt));
    const b = dayBucketsCur.get(day);
    if (b) {
      if (typeof s.tokensTotal === "number") b.tokens += s.tokensTotal;
      b.retries += s.retries;
    }
  }

  for (const s of baseSessions) {
    const day = isoDay(new Date(s.startedAt));
    const b = dayBucketsBase.get(day);
    if (b) {
      if (typeof s.tokensTotal === "number") b.tokens += s.tokensTotal;
      b.retries += s.retries;
    }
  }

  const series = days.map((d, i) => {
    const cur = dayBucketsCur.get(d) ?? { tokens: 0, retries: 0 };
    const baseDay = isoDay(new Date(new Date(d).getTime() - windowMs));
    const base = dayBucketsBase.get(baseDay) ?? { tokens: 0, retries: 0 };
    return {
      day: d,
      idx: i,
      tokens_current: cur.tokens || null,
      tokens_baseline: base.tokens || null,
      retries_current: cur.retries || null,
      retries_baseline: base.retries || null,
    };
  });

  // Cumulative savings in tokens (only where both sides exist).
  let cum = 0;
  const cumulative = series.map((p) => {
    const a = typeof p.tokens_baseline === "number" ? p.tokens_baseline : null;
    const b = typeof p.tokens_current === "number" ? p.tokens_current : null;
    if (a !== null && b !== null) cum += Math.max(0, a - b);
    return { day: p.day, saved_tokens: cum || null };
  });

  // Session table (current window only; cap to 50 newest).
  const curSessionRows = curSessions
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .slice(0, 50)
    .map((s) => {
      const tokensActual = s.tokensTotal;
      const tokensBaseline = baselineTokensPerSession;
      const status =
        s.timeToConvergeSec !== null ? "converged" : s.thrashEvents > 0 ? "intervened" : "failed";
      return {
        id: s.id,
        repo_root: s.repoRoot,
        started_at: s.startedAt,
        last_event_at: s.lastEventAt,
        tokens_actual: tokensActual,
        tokens_baseline: tokensBaseline,
        retries: s.retries,
        retries_baseline: baselineRetriesPerSession,
        thrash_events: s.thrashEvents,
        time_to_converge_sec: s.timeToConvergeSec,
        status,
      };
    });

  const payload = {
    ok: true,
    range: {
      name: range,
      start: curStart.toISOString(),
      end: curEnd.toISOString(),
    },
    baseline_range: {
      start: baseStart.toISOString(),
      end: baseEnd.toISOString(),
    },
    summary: {
      sessions: { current: curSessions.length, baseline: baseSessions.length },
      tokens_total: { current: curTokens, baseline: baseTokens },
      cost_usd: { current: curCostUsd, baseline: baseCostUsd, usd_per_1k_tokens: price },
      retries_avg: { current: curAvgRetries, baseline: baseAvgRetries },
      thrash_events: { current: curThrash, baseline: baseThrash },
      time_to_converge_sec_avg: { current: curAvgTtc, baseline: baseAvgTtc },
    },
    series,
    cumulative,
    sessions: curSessionRows,
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

