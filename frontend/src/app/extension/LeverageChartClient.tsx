"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Point = {
  ts: string;
  mode: "OnTrack" | "Drifting" | "Looping" | string;
  rollingLeverage: number; // now used as P(converge) in [0..1]
  similarity?: number;
  churn?: number;
  iteration?: number;
};

type Resp = { ok: true; points: Point[]; range?: { start: string; end: string; windowMs: number } };

function timeAgo(iso: string | null) {
  if (!iso) return "never";
  const ms = Date.now() - new Date(iso).getTime();
  const secs = Math.floor(ms / 1000);
  if (secs < 5) return "just now";
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function modeColor(mode: string) {
  if (mode === "Looping") return "#ff4d4d";
  if (mode === "Drifting") return "#ffcc66";
  return "#58f5a4";
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function rangeToWindowMs(range: string) {
  const h = 60 * 60 * 1000;
  const d = 24 * h;
  if (range === "6h") return 6 * h;
  if (range === "24h") return 24 * h;
  if (range === "7d") return 7 * d;
  if (range === "30d") return 30 * d;
  return 3650 * d;
}

function fmtShortTime(ms: number) {
  const d = new Date(ms);
  // "2:34 PM" / "14:34" depending on locale
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function fmtAxisLabel(ms: number, windowMs: number) {
  const d = new Date(ms);
  const day = 24 * 60 * 60 * 1000;
  if (windowMs <= day) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (windowMs <= 7 * day) return d.toLocaleString([], { weekday: "short", hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function LeverageChartClient(props: { variant?: "default" | "dashboard" } = {}) {
  const [points, setPoints] = useState<Point[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"6h" | "24h" | "7d" | "30d" | "all">("24h");
  const [domain, setDomain] = useState<{ startMs: number; endMs: number; windowMs: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const last = points.length ? points[points.length - 1] : null;
  const avg = useMemo(() => {
    if (!points.length) return null;
    const vals = points.map((p) => p.rollingLeverage).filter((n) => Number.isFinite(n));
    if (!vals.length) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [points]);

  useEffect(() => {
    let alive = true;
    let timer: number | null = null;
    let since: string | null = null;
    let ctrl: AbortController | null = null;

    async function fetchOnce(params: { since?: string | null; waitMs?: number }) {
      const sp = new URLSearchParams({ limit: "240", approx: "0" });
      sp.set("range", range);
      if (params.since) sp.set("since", params.since);
      if (typeof params.waitMs === "number") sp.set("waitMs", String(params.waitMs));
      const res = await fetch(`/api/telemetry/leverage?${sp.toString()}`, { cache: "no-store", signal: ctrl?.signal });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `HTTP ${res.status}`);
      }
      return (await res.json()) as Resp;
    }

    async function tickLongPoll() {
      let hadError = false;
      try {
        ctrl = new AbortController();
        const json = await fetchOnce({ since, waitMs: since ? 25_000 : 0 });
        if (!alive) return;
        setPoints(Array.isArray(json.points) ? json.points : []);
        if (json.range?.start && json.range?.end && typeof json.range.windowMs === "number") {
          const s = new Date(json.range.start).getTime();
          const e = new Date(json.range.end).getTime();
          if (Number.isFinite(s) && Number.isFinite(e) && e >= s) {
            setDomain({ startMs: s, endMs: e, windowMs: Math.max(1, e - s) });
          }
        } else {
          setDomain(null);
        }
        const pts = Array.isArray(json.points) ? json.points : [];
        since = pts.length ? String(pts[pts.length - 1]!.ts) : since;
        setError(null);
      } catch (e) {
        if (!alive) return;
        hadError = true;
        setError(e instanceof Error ? e.message : "Failed to load leverage");
      } finally {
        if (!alive) return;
        setLoading(false);
        // If long-poll returns quickly (new point) or times out, immediately re-arm.
        // On errors, back off slightly.
        const backoff = hadError ? 1500 : 0;
        timer = window.setTimeout(tickLongPoll, backoff);
      }
    }

    void tickLongPoll();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
      try {
        ctrl?.abort();
      } catch {
        // ignore
      }
    };
  }, [range]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // HiDPI scale.
    const cssW = canvas.clientWidth || 900;
    const cssH = canvas.clientHeight || 220;
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear.
    ctx.clearRect(0, 0, cssW, cssH);

    if (!points.length) return;

    const maxY = 1;
    const minY = 0;

    // Pads include room for axis labels.
    const padL = 44;
    const padR = 12;
    const padT = 16;
    const padB = 28;
    const w = cssW - padL - padR;
    const h = cssH - padT - padB;

    const nowMs = Date.now();
    const fallbackWinMs =
      range === "all"
        ? (points.length ? Math.max(60_000, nowMs - new Date(points[0]!.ts).getTime()) : 24 * 60 * 60 * 1000)
        : rangeToWindowMs(range);
    const hardStartMs = domain?.startMs ?? (nowMs - fallbackWinMs);
    const hardEndMs = domain?.endMs ?? nowMs;
    const hardWinMs = domain?.windowMs ?? Math.max(1, hardEndMs - hardStartMs);

    // Fill width for each range by auto-fitting to the actual data extent (within the range).
    // If you only have recent snapshots, a fixed 7d/30d window would visually "cluster" on the right.
    const tsVals = points
      .map((p) => new Date(p.ts).getTime())
      .filter((t) => Number.isFinite(t)) as number[];
    const dataMinMs = tsVals.length ? Math.min(...tsVals) : hardStartMs;
    const dataMaxMs = tsVals.length ? Math.max(...tsVals) : hardEndMs;

    const rawSpan = Math.max(1, dataMaxMs - dataMinMs);
    const padMs = Math.min(30 * 60 * 1000, Math.max(15 * 1000, Math.floor(rawSpan * 0.06)));

    const startMs = Math.max(hardStartMs, dataMinMs - padMs);
    const endMs = Math.min(hardEndMs, dataMaxMs + padMs);
    const span = Math.max(1, endMs - startMs);

    const x = (tsMs: number) => padL + (Math.max(0, Math.min(1, (tsMs - startMs) / span))) * w;
    const y = (v: number) => padT + (1 - (v - minY) / Math.max(0.0001, maxY - minY)) * h;

    // Grid + y ticks.
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "rgba(255,255,255,0.70)";
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    ctx.textBaseline = "middle";

    const ticks = [0, 0.25, 0.5, 0.75, 1];
    for (const t of ticks) {
      const py = y(t);
      ctx.beginPath();
      ctx.moveTo(padL, py);
      ctx.lineTo(cssW - padR, py);
      ctx.stroke();
      ctx.fillText(`${Math.round(t * 100)}%`, 6, py);
    }

    // Axes labels.
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("P(converge)", padL, 12);
    ctx.fillText(fmtAxisLabel(startMs, hardWinMs), padL, cssH - 8);
    ctx.textAlign = "right";
    ctx.fillText(fmtAxisLabel(endMs, hardWinMs), cssW - padR, cssH - 8);
    ctx.textAlign = "left";

    // Line.
    ctx.strokeStyle = "rgba(88,245,164,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    points.forEach((p, i) => {
      const tsMs = new Date(p.ts).getTime();
      const px = x(Number.isFinite(tsMs) ? tsMs : startMs);
      const py = y(clamp01(p.rollingLeverage));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Points.
    points.forEach((p) => {
      const tsMs = new Date(p.ts).getTime();
      const px = x(Number.isFinite(tsMs) ? tsMs : startMs);
      const py = y(clamp01(p.rollingLeverage));
      ctx.fillStyle = modeColor(p.mode);
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }, [points, range, domain]);

  const variant = props.variant ?? "default";
  const outerClass =
    variant === "dashboard"
      ? "bg-[#111] border border-[#222] rounded-xl p-6"
      : "mt-6 rounded-2xl border border-border/50 bg-card/40 p-6";
  const panelClass =
    variant === "dashboard"
      ? "mt-5 rounded-xl border border-[#222] bg-[#0a0a0a] p-3"
      : "mt-5 rounded-xl border border-border/50 bg-background/30 p-3";
  const softPanelClass =
    variant === "dashboard"
      ? "mt-4 rounded-xl border border-[#222] bg-[#0a0a0a] p-4 text-sm text-muted-foreground"
      : "mt-4 rounded-xl border border-border/50 bg-background/30 p-4 text-sm text-muted-foreground";

  return (
    <div className={outerClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Convergence probability
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight">Convergence over time</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Probability snapshots uploaded by the extension (updates live).
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {(["6h", "24h", "7d", "30d", "all"] as const).map((r) => {
              const active = range === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={
                    "rounded-full border px-2.5 py-1 font-mono text-[10px] transition " +
                    (active
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-border/40 bg-background/20 text-muted-foreground hover:border-border/70 hover:text-foreground")
                  }
                >
                  {r}
                </button>
              );
            })}
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            now:{" "}
            <span className="text-foreground">{last ? `${Math.round(clamp01(last.rollingLeverage) * 100)}%` : "—"}</span>{" "}
            · avg:{" "}
            <span className="text-foreground">
              {avg === null ? "—" : `${Math.round(clamp01(avg) * 100)}%`}
            </span>
          </div>
          <div className="font-mono text-[10px] text-muted-foreground">
            last update: {timeAgo(last?.ts ?? null)}
          </div>
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      {loading && !points.length ? (
        <div className={softPanelClass}>
          Loading leverage…
        </div>
      ) : null}

      <div className={panelClass}>
        <div className="h-[220px] w-full">
          <canvas ref={canvasRef} className="h-full w-full" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: "#58f5a4" }} />
              OnTrack
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: "#ffcc66" }} />
              Drifting
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: "#ff4d4d" }} />
              Looping
            </span>
          </div>
          <div className="font-mono text-[10px]">points: {points.length}</div>
        </div>
      </div>
    </div>
  );
}

