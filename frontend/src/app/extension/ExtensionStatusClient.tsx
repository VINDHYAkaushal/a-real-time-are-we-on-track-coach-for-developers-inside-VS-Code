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

export function ExtensionStatusClient() {
  const [data, setData] = useState<RecentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let t: any = null;

    async function poll() {
      try {
        const res = await fetch("/api/telemetry/recent?limit=3", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as RecentResponse | null;
        if (!alive) return;
        if (!json?.ok) return;
        setData(json);
        setError(null);
      } catch (e) {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Failed to load status");
      }
    }

    void poll();
    t = setInterval(poll, 5000);
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, []);

  const lastUsedAt = data?.token?.last_used_at ?? null;
  const lastEventAt = data?.events?.[0]?.ts ?? null;

  const connected = useMemo(() => {
    if (!lastUsedAt) return false;
    const ms = Date.now() - new Date(lastUsedAt).getTime();
    return Number.isFinite(ms) && ms <= 90_000;
  }, [lastUsedAt]);

  return (
    <div className="rounded-2xl border border-border/50 bg-card/40 p-6">
      <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
        Extension status
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={[
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px]",
            connected
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-amber-500/30 bg-amber-500/10 text-amber-200",
          ].join(" ")}
          title={lastUsedAt ? `last seen: ${new Date(lastUsedAt).toLocaleString()}` : "No telemetry received yet"}
        >
          <span className={["inline-block h-1.5 w-1.5 rounded-full", connected ? "bg-emerald-400" : "bg-amber-400"].join(" ")} />
          {connected ? "Connected" : lastUsedAt ? "Disconnected (stale)" : "Waiting for extension…"}
        </span>
        {data?.token?.label ? (
          <span className="rounded-full border border-border/50 bg-card/30 px-3 py-1 font-mono text-[11px] text-muted-foreground">
            {data.token.label}
          </span>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {error}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-border/50 bg-background/30 p-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Last seen</div>
          <div className="mt-1 font-mono text-xs text-foreground">{timeAgo(lastUsedAt)}</div>
        </div>
        <div className="rounded-xl border border-border/50 bg-background/30 p-3">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Last event</div>
          <div className="mt-1 font-mono text-xs text-foreground">{timeAgo(lastEventAt)}</div>
        </div>
      </div>
    </div>
  );
}

