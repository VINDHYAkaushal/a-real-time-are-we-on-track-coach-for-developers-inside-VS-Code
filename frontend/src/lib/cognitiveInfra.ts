import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";

export type CognitiveInfraSignals = {
  window: { start: string | null; end: string | null; events: number };
  focus: { coherence: number | null; top_file: string | null; files_active: number };
  switching: { unique_files: number; files_per_min: number | null };
  cadence: { burstiness: number | null; churn_total: number; snapshots: number };
  validation: { last_ok_ts: string | null; minutes_since_ok: number | null; churn_since_ok: number };
  loop: {
    recurrence: number | null; // 0..1 (max region repeat share)
    total_region_edits: number;
    top_region_hash: string | null;
    top_region_edits: number | null;
  };
  prompt: {
    prompts: number;
    tokens_total: number | null;
    churn_per_prompt: number | null;
  };
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function safeNumber(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function safeString(v: unknown): string | null {
  return typeof v === "string" && v ? v : null;
}

type EventRow = { ts: Date; type: string; payload: any };

export async function computeCognitiveInfraSignalsForUserId(opts: {
  userId: string;
  now?: Date;
  limitEvents?: number;
}): Promise<CognitiveInfraSignals> {
  const now = opts.now ?? new Date();
  const limitEvents = Math.max(500, Math.min(20_000, Math.round(opts.limitEvents ?? 10_000)));

  // Whole-history profile signals: take the most recent N events (bounded),
  // then aggregate deterministically.
  const rowsDesc = (await prisma.intentEvent.findMany({
    where: {
      userId: opts.userId,
      type: {
        in: [
          "FILE_ACTIVITY_SNAPSHOT",
          "EDITOR_CHURN_SNAPSHOT",
          "FILE_CHURN_SNAPSHOT",
          "EDIT_REGION_SNAPSHOT",
          "COMMAND_RAN",
          "ACCEPTANCE_EVENT",
          "ASK_PROMPT",
          "LLM_USAGE",
        ],
      },
    },
    orderBy: { ts: "desc" },
    take: limitEvents,
    select: { ts: true, type: true, payload: true },
  })) as unknown as EventRow[];
  const rows = rowsDesc.reverse();

  // --- Focus coherence + switching proxy -------------------------------------
  const msByFile = new Map<string, number>();
  for (const r of rows) {
    if (r.type !== "FILE_ACTIVITY_SNAPSHOT") continue;
    const active = Array.isArray(r.payload?.active_files) ? r.payload.active_files : [];
    for (const it of active) {
      const path = safeString(it?.path);
      const ms = safeNumber(it?.ms_active);
      if (!path || ms === null || ms <= 0) continue;
      msByFile.set(path, (msByFile.get(path) ?? 0) + ms);
    }
  }

  let totalMs = 0;
  let topFile: string | null = null;
  let topMs = 0;
  for (const [path, ms] of msByFile.entries()) {
    totalMs += ms;
    if (ms > topMs) {
      topMs = ms;
      topFile = path;
    }
  }

  const coherence = totalMs > 0 ? clamp01(topMs / totalMs) : null;
  const uniqueFiles = msByFile.size;
  const windowMs =
    rows.length >= 2 ? Math.max(0, rows[rows.length - 1]!.ts.getTime() - rows[0]!.ts.getTime()) : 0;
  const windowMins = windowMs > 0 ? windowMs / 60000 : null;
  const filesPerMin = windowMins && windowMins > 0 ? uniqueFiles / windowMins : null;

  // --- Cadence (edit burstiness) ---------------------------------------------
  const churn: Array<{ ts: number; v: number }> = [];
  for (const r of rows) {
    if (r.type !== "EDITOR_CHURN_SNAPSHOT") continue;
    const v = safeNumber(r.payload?.churn_chars);
    if (v === null || v < 0) continue;
    churn.push({ ts: r.ts.getTime(), v });
  }

  const churnTotal = churn.reduce((a, b) => a + b.v, 0);
  let burstiness: number | null = null;
  if (churnTotal > 0 && churn.length >= 3) {
    const sorted = [...churn].sort((a, b) => b.v - a.v);
    const k = Math.max(1, Math.ceil(sorted.length * 0.2));
    const top = sorted.slice(0, k).reduce((a, b) => a + b.v, 0);
    burstiness = clamp01(top / churnTotal);
  }

  // --- Validation staleness ---------------------------------------------------
  let lastOkTs: number | null = null;
  for (const r of rows) {
    if (r.type === "ACCEPTANCE_EVENT") {
      const t = r.ts.getTime();
      if (lastOkTs === null || t > lastOkTs) lastOkTs = t;
      continue;
    }
    if (r.type === "COMMAND_RAN") {
      const exitCode = safeNumber(r.payload?.exit_code);
      if (exitCode !== 0) continue;
      const t = r.ts.getTime();
      if (lastOkTs === null || t > lastOkTs) lastOkTs = t;
    }
  }

  const minutesSinceOk =
    lastOkTs === null ? null : Math.max(0, (now.getTime() - lastOkTs) / 60000);

  const churnSinceOk =
    lastOkTs === null
      ? churnTotal
      : churn.reduce((acc, p) => (p.ts > lastOkTs ? acc + p.v : acc), 0);

  // --- Loop recurrence (region fingerprints) ---------------------------------
  let regionEditsTotal = 0;
  const editsByRegion = new Map<string, number>();
  for (const r of rows) {
    if (r.type !== "EDIT_REGION_SNAPSHOT") continue;
    const total = safeNumber(r.payload?.total);
    if (total !== null && total > 0) regionEditsTotal += total;
    const top = Array.isArray(r.payload?.top_regions) ? r.payload.top_regions : [];
    for (const it of top) {
      const h = safeString(it?.region_hash);
      const n = safeNumber(it?.edits);
      if (!h || n === null || n <= 0) continue;
      editsByRegion.set(h, (editsByRegion.get(h) ?? 0) + n);
    }
  }
  let topRegionHash: string | null = null;
  let topRegionEdits: number | null = null;
  for (const [h, n] of editsByRegion.entries()) {
    if (topRegionEdits === null || n > topRegionEdits) {
      topRegionEdits = n;
      topRegionHash = h;
    }
  }
  const recurrence =
    regionEditsTotal > 0 && topRegionEdits !== null ? clamp01(topRegionEdits / regionEditsTotal) : null;

  // --- Prompt efficiency (gateway asks + tokens) ------------------------------
  let promptCount = 0;
  let tokensTotal: number | null = null;
  for (const r of rows) {
    if (r.type === "ASK_PROMPT") {
      promptCount += 1;
      continue;
    }
    if (r.type === "LLM_USAGE") {
      const tt = safeNumber(r.payload?.total_tokens);
      if (tt === null) continue;
      tokensTotal = (tokensTotal ?? 0) + tt;
    }
  }
  const churnPerPrompt = promptCount > 0 ? churnTotal / promptCount : null;

  return {
    window: {
      start: rows.length ? rows[0]!.ts.toISOString() : null,
      end: rows.length ? rows[rows.length - 1]!.ts.toISOString() : null,
      events: rows.length,
    },
    focus: { coherence, top_file: topFile, files_active: uniqueFiles },
    switching: { unique_files: uniqueFiles, files_per_min: filesPerMin },
    cadence: { burstiness, churn_total: churnTotal, snapshots: churn.length },
    validation: {
      last_ok_ts: lastOkTs === null ? null : new Date(lastOkTs).toISOString(),
      minutes_since_ok: minutesSinceOk,
      churn_since_ok: churnSinceOk,
    },
    loop: {
      recurrence,
      total_region_edits: regionEditsTotal,
      top_region_hash: topRegionHash,
      top_region_edits: topRegionEdits,
    },
    prompt: {
      prompts: promptCount,
      tokens_total: tokensTotal,
      churn_per_prompt: churnPerPrompt,
    },
  };
}

export async function computeCognitiveInfraSignalsForLogin(opts: {
  login: string;
  now?: Date;
  limitEvents?: number;
}): Promise<CognitiveInfraSignals | null> {
  const userId = await getUserIdByLogin(opts.login);
  if (!userId) return null;
  return await computeCognitiveInfraSignalsForUserId({
    userId,
    now: opts.now,
    limitEvents: opts.limitEvents,
  });
}

