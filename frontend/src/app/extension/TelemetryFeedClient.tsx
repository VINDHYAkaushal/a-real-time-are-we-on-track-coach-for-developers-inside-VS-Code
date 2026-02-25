"use client";

import { useEffect, useMemo, useState } from "react";

type TelemetryTokenStatus = {
  label: string | null;
  created_at: string | null;
  last_used_at: string | null;
} | null;

type TelemetryEvent = {
  ts: string;
  type: string;
  session_id: string;
  repo_root: string | null;
  payload: Record<string, unknown>;
};

type RecentResponse = {
  ok: true;
  token: TelemetryTokenStatus;
  events: TelemetryEvent[];
};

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

function summarize(ev: TelemetryEvent): { title: string; meta: string } {
  const p = ev.payload ?? {};
  if (ev.type === "INTENT_SET") {
    const scope = typeof p.scope === "string" ? p.scope : "?";
    const text = typeof p.text === "string" ? p.text : "";
    return { title: "Intent set", meta: `${scope}: ${text || "—"}` };
  }
  if (ev.type === "ASK_PROMPT") {
    const len = typeof p.prompt_len === "number" ? p.prompt_len : null;
    const hash = typeof p.prompt_hash === "string" ? p.prompt_hash.slice(0, 10) : null;
    return { title: "Ask prompt", meta: `${len ?? "?"} chars · ${hash ? `#${hash}` : ""}`.trim() };
  }
  if (ev.type === "ASK_RESPONSE") {
    const len = typeof p.response_len === "number" ? p.response_len : null;
    const model = typeof p.model === "string" ? p.model : null;
    const latency = typeof p.latency_ms === "number" ? p.latency_ms : null;
    return { title: "Ask response", meta: `${len ?? "?"} chars · ${model ?? "?"}${latency === null ? "" : ` · ${Math.round(latency)}ms`}` };
  }
  if (ev.type === "ASK_ERROR") {
    const err = typeof p.error === "string" ? p.error : "";
    return { title: "Ask error", meta: err.slice(0, 140) };
  }
  if (ev.type === "DIAGNOSTICS_SNAPSHOT") {
    const errors = typeof p.errors === "number" ? p.errors : null;
    const warnings = typeof p.warnings === "number" ? p.warnings : null;
    return {
      title: "Diagnostics snapshot",
      meta: `${errors ?? "?"} errors · ${warnings ?? "?"} warnings`,
    };
  }
  if (ev.type === "OPTIMIZER_STATE_SNAPSHOT") {
    const mode = typeof p.mode === "string" ? p.mode : "?";
    const lev = typeof p.rollingLeverage === "number" ? p.rollingLeverage : null;
    const pConv = typeof p.pConverging === "number" ? p.pConverging : null;
    const sim = typeof p.similarity === "number" ? p.similarity : null;
    const churn = typeof p.churn === "number" ? p.churn : null;
    return {
      title: "Leverage snapshot",
      meta: `${mode} · p ${pConv === null ? "?" : Math.round(Math.max(0, Math.min(1, pConv)) * 100) + "%"} · lev ${lev === null ? "?" : lev.toFixed(2)} · sim ${sim === null ? "?" : Math.round(sim * 100) + "%"} · cost ${churn ?? "?"}`,
    };
  }
  if (ev.type === "EDITOR_CHURN_SNAPSHOT") {
    const churn = typeof p.churn_chars === "number" ? p.churn_chars : null;
    const ins = typeof p.inserted_chars === "number" ? p.inserted_chars : null;
    const del = typeof p.deleted_chars === "number" ? p.deleted_chars : null;
    return {
      title: "Editor churn",
      meta: `churn ${churn ?? "?"} chars · +${ins ?? "?"} / -${del ?? "?"}`,
    };
  }
  if (ev.type === "GIT_DIFF_SNAPSHOT") {
    const files = typeof p.files_changed === "number" ? p.files_changed : null;
    const ins = typeof p.insertions === "number" ? p.insertions : null;
    const del = typeof p.deletions === "number" ? p.deletions : null;
    return { title: "Git diff", meta: `${files ?? "?"} files · +${ins ?? "?"} / -${del ?? "?"}` };
  }
  if (ev.type === "FILE_ACTIVITY_SNAPSHOT") {
    const active_files = Array.isArray(p.active_files) ? p.active_files : [];
    return { title: "File activity", meta: `${active_files.length} files touched` };
  }
  if (ev.type === "COMMAND_RAN") {
    const kind = typeof p.kind === "string" ? p.kind : "command";
    const name = typeof p.name === "string" ? p.name : "";
    const exit = typeof p.exit_code === "number" ? p.exit_code : null;
    return { title: `Command ran (${kind})`, meta: `${name}${exit === null ? "" : ` · exit ${exit}`}`.trim() };
  }
  if (ev.type === "ACCEPTANCE_EVENT") {
    const kind = typeof p.kind === "string" ? p.kind : "acceptance";
    return { title: "Acceptance event", meta: kind };
  }
  if (ev.type === "NUDGE_SHOWN") return { title: "Nudge shown", meta: "" };
  if (ev.type === "NUDGE_DISMISSED") return { title: "Nudge dismissed", meta: "" };
  if (ev.type === "SESSION_STARTED") return { title: "Session started", meta: "" };
  return { title: ev.type, meta: "" };
}

export function TelemetryFeedClient(props: { variant?: "default" | "dashboard" } = {}) {
  const [data, setData] = useState<RecentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const lastEventAt = useMemo(() => data?.events?.[0]?.ts ?? null, [data]);
  const connected = !!data?.token?.last_used_at;
  const intents = useMemo(() => {
    const events = data?.events ?? [];
    let global: string | null = null;
    let local: string | null = null;
    for (const ev of events) {
      if (ev.type !== "INTENT_SET") continue;
      const scope = typeof ev.payload?.scope === "string" ? String(ev.payload.scope) : null;
      const text = typeof ev.payload?.text === "string" ? String(ev.payload.text) : null;
      if (scope === "global" && global === null) global = text;
      if (scope === "local" && local === null) local = text;
      if (global !== null && local !== null) break;
    }
    return { global, local };
  }, [data]);

  const ask = useMemo(() => {
    const events = data?.events ?? [];
    type Item = {
      ask_id: string;
      ts: string;
      prompt_preview: string | null;
      prompt_hash: string | null;
      response_preview: string | null;
      error: string | null;
      model: string | null;
      latency_ms: number | null;
    };

    const byId = new Map<string, Item>();

    for (const ev of events) {
      const p = ev.payload ?? {};
      const askId = typeof p.ask_id === "string" ? p.ask_id : null;
      if (!askId) continue;
      const cur =
        byId.get(askId) ??
        ({
          ask_id: askId,
          ts: ev.ts,
          prompt_preview: null,
          prompt_hash: null,
          response_preview: null,
          error: null,
          model: null,
          latency_ms: null,
        } satisfies Item);

      // events are newest-first; keep ts from first seen
      cur.ts = cur.ts || ev.ts;

      if (ev.type === "ASK_PROMPT") {
        const text = typeof p.prompt_text === "string" ? p.prompt_text : null;
        const hash = typeof p.prompt_hash === "string" ? p.prompt_hash : null;
        cur.prompt_hash = hash;
        cur.prompt_preview = text ? text.slice(0, 220) : null;
      }
      if (ev.type === "ASK_RESPONSE") {
        const text = typeof p.response_text === "string" ? p.response_text : null;
        cur.response_preview = text ? text.slice(0, 220) : null;
        cur.model = typeof p.model === "string" ? p.model : cur.model;
        cur.latency_ms = typeof p.latency_ms === "number" ? p.latency_ms : cur.latency_ms;
      }
      if (ev.type === "ASK_ERROR") {
        cur.error = typeof p.error === "string" ? p.error : cur.error;
      }
      byId.set(askId, cur);
    }

    return [...byId.values()].slice(0, 8);
  }, [data]);

  useEffect(() => {
    let alive = true;
    let timer: number | null = null;

    async function tick() {
      setLoading((v) => v && !data);
      try {
        const res = await fetch("/api/telemetry/recent?limit=60", { cache: "no-store" });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || `HTTP ${res.status}`);
        }
        const json = (await res.json()) as RecentResponse;
        if (!alive) return;
        setData(json);
        setError(null);
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Failed to load telemetry");
      } finally {
        if (!alive) return;
        setLoading(false);
        timer = window.setTimeout(tick, 2500);
      }
    }

    void tick();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const variant = props.variant ?? "default";
  const outerClass =
    variant === "dashboard"
      ? "bg-[#111] border border-[#222] rounded-xl p-6"
      : "mt-6 rounded-2xl border border-border/50 bg-card/40 p-6";
  const panelClass =
    variant === "dashboard"
      ? "mt-4 rounded-xl border border-[#222] bg-[#0a0a0a] p-4"
      : "mt-4 rounded-xl border border-border/50 bg-background/30 p-4";
  const eventClass =
    variant === "dashboard"
      ? "rounded-xl border border-[#222] bg-[#0a0a0a] p-4"
      : "rounded-xl border border-border/50 bg-background/30 p-4";
  const eventsListClass =
    variant === "dashboard"
      ? "mt-5 max-h-[420px] overflow-y-auto space-y-2 pr-2"
      : "mt-5 max-h-[520px] overflow-y-auto space-y-2 pr-2";

  return (
    <div className={outerClass}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
            Live telemetry
          </div>
          <h2 className="mt-2 text-lg font-bold tracking-tight">Session feed</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Updates every ~2.5s. This is what your extension is uploading.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-muted-foreground/40"}`} />
            <span>{connected ? `connected · last seen ${timeAgo(data?.token?.last_used_at ?? null)}` : "not connected"}</span>
          </div>
          <div className="font-mono text-[10px] text-muted-foreground">
            last event: {timeAgo(lastEventAt)}
          </div>
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      <div className={panelClass}>
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Intent</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <div className="font-mono text-[10px] text-muted-foreground">global</div>
            <div className="mt-1 text-sm text-foreground break-words">{intents.global ?? "—"}</div>
          </div>
          <div>
            <div className="font-mono text-[10px] text-muted-foreground">local</div>
            <div className="mt-1 text-sm text-foreground break-words">{intents.local ?? "—"}</div>
          </div>
        </div>
      </div>

      <div className={panelClass}>
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">Ask history</div>
        {ask.length ? (
          <div className="mt-3 space-y-2">
            {ask.map((it) => (
              <div
                key={it.ask_id}
                className={
                  variant === "dashboard"
                    ? "rounded-xl border border-[#222] bg-[#0f0f0f] p-3"
                    : "rounded-xl border border-border/50 bg-card/20 p-3"
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {timeAgo(it.ts)}
                    {it.model ? ` · ${it.model}` : ""}
                    {typeof it.latency_ms === "number" ? ` · ${Math.round(it.latency_ms)}ms` : ""}
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {it.prompt_hash ? `#${it.prompt_hash.slice(0, 10)}` : ""}
                  </div>
                </div>
                <div className="mt-2 text-sm text-foreground whitespace-pre-wrap break-words">
                  {it.prompt_preview ?? "(prompt text not stored)"}
                </div>
                {it.error ? (
                  <div className="mt-2 text-xs text-red-200 whitespace-pre-wrap break-words">{it.error}</div>
                ) : it.response_preview ? (
                  <div className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap break-words">
                    {it.response_preview}
                  </div>
                ) : (
                  <div className="mt-2 text-xs text-muted-foreground">…waiting for response</div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-2 text-sm text-muted-foreground">No Ask prompts yet.</div>
        )}
      </div>

      {loading && !data ? (
        <div className={variant === "dashboard" ? "mt-4 rounded-xl border border-[#222] bg-[#0a0a0a] p-4 text-sm text-muted-foreground" : "mt-4 rounded-xl border border-border/50 bg-background/30 p-4 text-sm text-muted-foreground"}>
          Loading telemetry…
        </div>
      ) : null}

      {data?.events?.length ? (
        <div className={eventsListClass}>
          {data.events.slice(0, 40).map((ev, idx) => {
            const s = summarize(ev);
            return (
              <div
                key={`${ev.ts}-${idx}`}
                className={eventClass}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">{s.title}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{s.meta}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-[10px] text-muted-foreground">{timeAgo(ev.ts)}</div>
                    {ev.repo_root ? (
                      <div className="mt-1 font-mono text-[10px] text-muted-foreground truncate max-w-[280px]">
                        {ev.repo_root}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-5 rounded-xl border border-border/50 bg-background/30 p-4 text-sm text-muted-foreground">
          No events yet. Make an edit in Cursor with the token set and this feed should start populating.
        </div>
      )}
    </div>
  );
}

