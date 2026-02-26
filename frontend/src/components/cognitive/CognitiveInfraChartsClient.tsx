"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from "recharts";

type TopFile = { file: string; ms_active: number; share: number };

type Bucket = {
  ts: string;
  churn_chars: number;
  validations_ok: number;
  prompts: number;
  tokens_total: number;
  focus_top_share: number | null;
  diffusion_files_per_min: number | null;
  loop_recurrence: number | null;
};

type Resp = {
  ok: true;
  range: { name: string; start: string; end: string; bucket_ms: number };
  top_files: TopFile[];
  buckets: Bucket[];
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function fmtPct01(x: number | null) {
  if (typeof x !== "number" || !Number.isFinite(x)) return "—";
  return `${Math.round(clamp01(x) * 100)}%`;
}

function shortTs(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso.slice(0, 16);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:00`;
}

function baseName(path: string) {
  const s = String(path || "");
  const p = s.split("/").pop();
  return p || s || "—";
}

export function CognitiveInfraChartsClient(props: { range?: "day" | "week" | "month" | "all" } = {}) {
  const [data, setData] = useState<Resp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const range = props.range ?? "week";

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/telemetry/cognitive/timeseries?range=${encodeURIComponent(range)}`, { cache: "no-store" });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || `HTTP ${res.status}`);
        }
        const json = (await res.json().catch(() => null)) as Resp | null;
        if (!alive) return;
        if (!json?.ok) throw new Error("Invalid payload");
        setData(json);
        setError(null);
      } catch (e) {
        if (!alive) return;
        setData(null);
        setError(e instanceof Error ? e.message : "Failed to load cognitive telemetry");
      }
    })();
    return () => {
      alive = false;
    };
  }, [range]);

  const buckets = data?.buckets ?? [];
  const topFiles = data?.top_files ?? [];

  const lineData = useMemo(() => {
    return buckets.map((b) => ({
      t: shortTs(b.ts),
      churn: b.churn_chars,
      validations: b.validations_ok,
      recurrence: b.loop_recurrence === null ? null : Math.round(clamp01(b.loop_recurrence) * 100),
      diffusion: b.diffusion_files_per_min === null ? null : Number(b.diffusion_files_per_min.toFixed(2)),
      prompts: b.prompts,
      tokens: b.tokens_total,
      focus: b.focus_top_share === null ? null : Math.round(clamp01(b.focus_top_share) * 100),
    }));
  }, [buckets]);

  const filesData = useMemo(() => {
    return topFiles.map((f) => ({
      file: baseName(f.file),
      share: Math.round(clamp01(f.share) * 100),
      ms: Math.round(f.ms_active),
    }));
  }, [topFiles]);

  return (
    <div className="mt-5 grid gap-4 lg:grid-cols-2">
      {error ? (
        <div className="lg:col-span-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      {/* Attention map */}
      <div className="rounded-xl border border-border/40 bg-background/20 p-5">
        <div className="mb-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Attention map</div>
          <div className="mt-1 text-sm text-muted-foreground">Top files by active time</div>
        </div>
        {filesData.length ? (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filesData} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis type="number" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 11, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" }} />
                <YAxis
                  type="category"
                  dataKey="file"
                  width={110}
                  stroke="rgba(255,255,255,0.45)"
                  tick={{ fontSize: 11, fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" }}
                />
                <Tooltip
                  contentStyle={{ background: "#0a0a0a", border: "1px solid rgba(255,255,255,0.12)" }}
                  labelStyle={{ color: "rgba(255,255,255,0.75)", fontFamily: "ui-monospace" }}
                />
                <Legend wrapperStyle={{ fontSize: 11, fontFamily: "ui-monospace" }} />
                <Bar dataKey="share" name="share (%)" fill="rgba(16,185,129,0.85)" radius={[6, 6, 6, 6]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No file activity telemetry yet.</div>
        )}
      </div>

      {/* Validation + churn */}
      <div className="rounded-xl border border-border/40 bg-background/20 p-5">
        <div className="mb-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Validation & churn</div>
          <div className="mt-1 text-sm text-muted-foreground">Feedback loop tightness over time</div>
        </div>
        {lineData.length ? (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="t" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} interval="preserveStartEnd" />
                <YAxis yAxisId="left" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} />
                <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} />
                <Tooltip contentStyle={{ background: "#0a0a0a", border: "1px solid rgba(255,255,255,0.12)" }} />
                <Legend wrapperStyle={{ fontSize: 11, fontFamily: "ui-monospace" }} />
                <Line yAxisId="left" type="monotone" dataKey="churn" name="churn" stroke="#10b981" strokeWidth={2} dot={false} />
                <Line yAxisId="right" type="monotone" dataKey="validations" name="validations ok" stroke="#60a5fa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No time series telemetry yet.</div>
        )}
      </div>

      {/* Loop recurrence + prompts/tokens */}
      <div className="lg:col-span-2 rounded-xl border border-border/40 bg-background/20 p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Loop & prompt efficiency</div>
            <div className="mt-1 text-sm text-muted-foreground">Recurrence, prompts, and token usage over time</div>
          </div>
          <div className="text-xs text-muted-foreground">
            <span className="font-mono">focus</span>: {fmtPct01(buckets.length ? buckets[buckets.length - 1]!.focus_top_share : null)} ·{" "}
            <span className="font-mono">diffusion</span>: {buckets.length && buckets[buckets.length - 1]!.diffusion_files_per_min !== null ? buckets[buckets.length - 1]!.diffusion_files_per_min!.toFixed(2) : "—"}{" "}
            files/min
          </div>
        </div>

        {lineData.length ? (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={lineData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="t" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} interval="preserveStartEnd" />
                <YAxis yAxisId="left" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} domain={[0, 100]} />
                <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.45)" tick={{ fontSize: 10, fontFamily: "ui-monospace" }} />
                <Tooltip contentStyle={{ background: "#0a0a0a", border: "1px solid rgba(255,255,255,0.12)" }} />
                <Legend wrapperStyle={{ fontSize: 11, fontFamily: "ui-monospace" }} />
                <Line yAxisId="left" type="monotone" dataKey="recurrence" name="loop recurrence (%)" stroke="#ff4d4d" strokeWidth={2} dot={false} connectNulls />
                <Line yAxisId="right" type="monotone" dataKey="prompts" name="prompts" stroke="#ffcc66" strokeWidth={2} dot={false} />
                <Line yAxisId="right" type="monotone" dataKey="tokens" name="tokens" stroke="#a78bfa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-sm text-muted-foreground">No recurrence/prompt telemetry yet.</div>
        )}
      </div>
    </div>
  );
}

