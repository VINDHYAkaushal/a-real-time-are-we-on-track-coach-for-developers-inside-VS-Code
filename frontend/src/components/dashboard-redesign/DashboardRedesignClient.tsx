"use client";

import { useEffect, useState } from "react";

import { DashboardHeader } from "./DashboardHeader";
import { LeverageChartClient } from "@/app/extension/LeverageChartClient";
import { MetricsHero } from "./MetricsHero";
import { SavingsBreakdown } from "./SavingsBreakdown";
import { SessionExplorer } from "./SessionExplorer";
import { TelemetryFeedClient } from "@/app/extension/TelemetryFeedClient";
import { CostModelPanel } from "./CostModelPanel";

type DashboardResponse = {
  ok: true;
  range: { name: string; start: string; end: string };
  baseline_range: { start: string; end: string };
  summary: {
    sessions: { current: number; baseline: number };
    tokens_total: { current: number | null; baseline: number | null };
    cost_usd: { current: number | null; baseline: number | null; usd_per_1k_tokens: number | null };
    retries_avg: { current: number | null; baseline: number | null };
    thrash_events: { current: number; baseline: number };
    time_to_converge_sec_avg: { current: number | null; baseline: number | null };
  };
  series: Array<{
    day: string;
    tokens_current: number | null;
    tokens_baseline: number | null;
    retries_current: number | null;
    retries_baseline: number | null;
  }>;
  cumulative: Array<{ day: string; saved_tokens: number | null }>;
  sessions: Array<{
    id: string;
    repo_root: string | null;
    started_at: string;
    last_event_at: string | null;
    tokens_actual: number | null;
    tokens_baseline: number | null;
    retries: number;
    retries_baseline: number | null;
    thrash_events: number;
    time_to_converge_sec: number | null;
    status: "converged" | "intervened" | "failed";
  }>;
};

export function DashboardRedesignClient() {
  const [timeRange, setTimeRange] = useState("week");
  const [dash, setDash] = useState<DashboardResponse | null>(null);
  const [dashError, setDashError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`/api/telemetry/dashboard?range=${encodeURIComponent(timeRange)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(text || `HTTP ${res.status}`);
        }
        const json = (await res.json().catch(() => null)) as DashboardResponse | null;
        if (!alive) return;
        if (!json?.ok) throw new Error("Invalid dashboard payload");
        setDash(json);
        setDashError(null);
      } catch (e) {
        if (!alive) return;
        setDash(null);
        setDashError(e instanceof Error ? e.message : "Failed to load dashboard");
      }
    })();
    return () => {
      alive = false;
    };
  }, [timeRange]);

  return (
    <div className="rounded-2xl border border-border/50 bg-[#0a0a0a] text-white overflow-hidden">
      <DashboardHeader timeRange={timeRange} onTimeRangeChange={setTimeRange} />

      <main className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
        <MetricsHero timeRange={timeRange} dash={dash} error={dashError} />
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LeverageChartClient variant="dashboard" />
          <TelemetryFeedClient variant="dashboard" />
        </section>
        <SavingsBreakdown dash={dash} error={dashError} />
        <SessionExplorer dash={dash} error={dashError} />
        <CostModelPanel dash={dash} error={dashError} />
      </main>
    </div>
  );
}

