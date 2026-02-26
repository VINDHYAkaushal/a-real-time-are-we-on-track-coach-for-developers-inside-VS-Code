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

function startForRange(range: string, now = new Date()) {
  const msDay = 24 * 60 * 60 * 1000;
  if (range === "day") return new Date(now.getTime() - 1 * msDay);
  if (range === "month") return new Date(now.getTime() - 30 * msDay);
  if (range === "all") return new Date(now.getTime() - 3650 * msDay);
  return new Date(now.getTime() - 7 * msDay);
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

type Bucket = {
  ts: string; // ISO start of bucket
  churn_chars: number;
  validations_ok: number;
  prompts: number;
  tokens_total: number;
  focus_top_share: number | null; // 0..1
  diffusion_files_per_min: number | null;
  loop_recurrence: number | null; // 0..1
};

type TopFile = { file: string; ms_active: number; share: number };

function safeNumber(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function safeString(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

function bucketMsForRange(range: string) {
  // Keep it simple for v0.
  if (range === "day") return 15 * 60 * 1000; // 15m buckets
  if (range === "week") return 60 * 60 * 1000; // 1h buckets
  if (range === "month") return 6 * 60 * 60 * 1000; // 6h buckets
  return 24 * 60 * 60 * 1000; // all-time: day buckets
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const range = (url.searchParams.get("range") ?? "week").toLowerCase();
  const now = new Date();
  const start = startForRange(range, now);
  const bucketMs = bucketMsForRange(range);

  // Pull raw events for the window.
  const rows = await prisma.intentEvent.findMany({
    where: {
      userId,
      ts: { gte: start, lte: now },
      type: {
        in: [
          "EDITOR_CHURN_SNAPSHOT",
          "COMMAND_RAN",
          "FILE_ACTIVITY_SNAPSHOT",
          "EDIT_REGION_SNAPSHOT",
          "ASK_PROMPT",
          "LLM_USAGE",
        ],
      },
    },
    orderBy: { ts: "asc" },
    take: 50_000,
    select: { ts: true, type: true, payload: true },
  });

  const startMs = start.getTime();
  const endMs = now.getTime();
  const bucketsCount = Math.max(1, Math.ceil((endMs - startMs) / bucketMs));
  const buckets: Bucket[] = Array.from({ length: bucketsCount }, (_, i) => ({
    ts: new Date(startMs + i * bucketMs).toISOString(),
    churn_chars: 0,
    validations_ok: 0,
    prompts: 0,
    tokens_total: 0,
    focus_top_share: null,
    diffusion_files_per_min: null,
    loop_recurrence: null,
  }));

  // Temporary per-bucket aggregators
  const msByFileByBucket = new Map<number, Map<string, number>>();
  const filesTouchedByBucket = new Map<number, Set<string>>();
  const loopWeightedByBucket = new Map<number, { sum: number; w: number }>();

  const topFilesGlobal = new Map<string, number>();

  const bucketIndexForTs = (t: number) => {
    const idx = Math.floor((t - startMs) / bucketMs);
    return Math.max(0, Math.min(buckets.length - 1, idx));
  };

  for (const r of rows as any[]) {
    const ts = r.ts instanceof Date ? r.ts.getTime() : new Date(r.ts).getTime();
    if (!Number.isFinite(ts)) continue;
    const idx = bucketIndexForTs(ts);
    const payload = r.payload && typeof r.payload === "object" ? r.payload : {};

    if (r.type === "EDITOR_CHURN_SNAPSHOT") {
      const churn = safeNumber((payload as any).churn_chars) ?? 0;
      buckets[idx]!.churn_chars += Math.max(0, churn);
      continue;
    }

    if (r.type === "COMMAND_RAN") {
      const exit = safeNumber((payload as any).exit_code);
      if (exit === 0) buckets[idx]!.validations_ok += 1;
      continue;
    }

    if (r.type === "ASK_PROMPT") {
      buckets[idx]!.prompts += 1;
      continue;
    }

    if (r.type === "LLM_USAGE") {
      const tt = safeNumber((payload as any).total_tokens) ?? 0;
      buckets[idx]!.tokens_total += Math.max(0, tt);
      continue;
    }

    if (r.type === "FILE_ACTIVITY_SNAPSHOT") {
      const active = Array.isArray((payload as any).active_files) ? (payload as any).active_files : [];
      if (!msByFileByBucket.has(idx)) msByFileByBucket.set(idx, new Map());
      if (!filesTouchedByBucket.has(idx)) filesTouchedByBucket.set(idx, new Set());
      const m = msByFileByBucket.get(idx)!;
      const s = filesTouchedByBucket.get(idx)!;
      for (const it of active) {
        const path = safeString(it?.path);
        const ms = safeNumber(it?.ms_active);
        if (!path || ms === null || ms <= 0) continue;
        m.set(path, (m.get(path) ?? 0) + ms);
        s.add(path);
        topFilesGlobal.set(path, (topFilesGlobal.get(path) ?? 0) + ms);
      }
      continue;
    }

    if (r.type === "EDIT_REGION_SNAPSHOT") {
      const total = safeNumber((payload as any).total);
      const top = Array.isArray((payload as any).top_regions) ? (payload as any).top_regions : [];
      if (total === null || total <= 0 || !top.length) continue;
      let maxEdits = 0;
      for (const it of top) {
        const n = safeNumber(it?.edits);
        if (n !== null && n > maxEdits) maxEdits = n;
      }
      const rec = total > 0 ? clamp01(maxEdits / total) : 0;
      const cur = loopWeightedByBucket.get(idx) ?? { sum: 0, w: 0 };
      cur.sum += rec * total;
      cur.w += total;
      loopWeightedByBucket.set(idx, cur);
      continue;
    }
  }

  // finalize focus/diffusion per bucket
  for (let i = 0; i < buckets.length; i++) {
    const m = msByFileByBucket.get(i) ?? null;
    if (m && m.size) {
      let total = 0;
      let top = 0;
      for (const ms of m.values()) {
        total += ms;
        if (ms > top) top = ms;
      }
      buckets[i]!.focus_top_share = total > 0 ? clamp01(top / total) : null;
    }

    const files = filesTouchedByBucket.get(i) ?? null;
    if (files && files.size) {
      const mins = bucketMs / 60000;
      buckets[i]!.diffusion_files_per_min = mins > 0 ? files.size / mins : null;
    }

    const loop = loopWeightedByBucket.get(i) ?? null;
    if (loop && loop.w > 0) buckets[i]!.loop_recurrence = clamp01(loop.sum / loop.w);
  }

  // top files summary (for attention map)
  const totalMsGlobal = [...topFilesGlobal.values()].reduce((a, b) => a + b, 0);
  const top_files: TopFile[] = [...topFilesGlobal.entries()]
    .map(([file, ms_active]) => ({ file, ms_active, share: totalMsGlobal > 0 ? clamp01(ms_active / totalMsGlobal) : 0 }))
    .sort((a, b) => b.ms_active - a.ms_active)
    .slice(0, 8);

  const payload = {
    ok: true,
    range: { name: range, start: start.toISOString(), end: now.toISOString(), bucket_ms: bucketMs },
    top_files,
    buckets,
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

