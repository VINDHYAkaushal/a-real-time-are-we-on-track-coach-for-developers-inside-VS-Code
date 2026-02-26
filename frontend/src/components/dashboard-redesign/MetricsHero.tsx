"use client";

import { DollarSign, RotateCcw, Clock, Flame, Coins, PiggyBank } from "lucide-react";

import { Sparkline } from "./Sparkline";

type DashboardResponse = {
  ok: true;
  summary: {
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
};

function MetricCard(props: {
  icon: React.ReactNode;
  label: string;
  value: string;
  change: string;
  trend: "up" | "down";
  sparklineData: number[];
}) {
  const isPositive = props.trend === "down";

  return (
    <div className="bg-[#111] border border-[#222] rounded-xl p-6 hover:border-[#333] transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
          {props.icon}
        </div>
        <div
          className={[
            "text-xs font-mono px-2 py-1 rounded",
            isPositive ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400",
          ].join(" ")}
        >
          {props.change}
        </div>
      </div>

      <div className="space-y-1 mb-4">
        <p className="text-sm text-[#888] font-mono uppercase tracking-wider">{props.label}</p>
        <p className="text-3xl font-bold tracking-tight">{props.value}</p>
      </div>

      <Sparkline data={props.sparklineData} color={isPositive ? "#10b981" : "#ef4444"} />
    </div>
  );
}

function fmtUsd(n: number | null) {
  return typeof n === "number" && Number.isFinite(n) ? `$${n.toFixed(2)}` : "—";
}

function fmtInt(n: number | null) {
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n).toLocaleString() : "—";
}

function pctChange(cur: number | null, base: number | null) {
  if (typeof cur !== "number" || typeof base !== "number" || !Number.isFinite(cur) || !Number.isFinite(base) || base === 0) return null;
  return ((cur - base) / base) * 100;
}

function sparkFrom(series: Array<number | null>) {
  if (!series.length) return [];
  if (series.some((v) => typeof v !== "number" || !Number.isFinite(v))) return [];
  return series as number[];
}

export function MetricsHero(props: { timeRange: string; dash: DashboardResponse | null; error: string | null }) {
  const dash = props.dash;
  const summary = dash?.summary ?? null;

  const tokensCur = summary?.tokens_total.current ?? null;
  const tokensBase = summary?.tokens_total.baseline ?? null;
  const tokensDeltaPct = pctChange(tokensCur, tokensBase);
  const tokensSaved =
    typeof tokensBase === "number" && typeof tokensCur === "number"
      ? Math.max(0, tokensBase - tokensCur)
      : null;

  const retryCur = summary?.retries_avg.current ?? null;
  const retryBase = summary?.retries_avg.baseline ?? null;
  const retryDeltaPct = pctChange(retryCur, retryBase);

  const ttcCur = summary?.time_to_converge_sec_avg.current ?? null;
  const ttcBase = summary?.time_to_converge_sec_avg.baseline ?? null;
  const ttcDeltaPct = pctChange(ttcCur, ttcBase);

  const thrashCur = summary ? summary.thrash_events.current : null;
  const thrashBase = summary ? summary.thrash_events.baseline : null;
  const thrashDeltaPct = pctChange(thrashCur, thrashBase);

  const costCur = summary?.cost_usd.current ?? null;
  const costBase = summary?.cost_usd.baseline ?? null;
  const costDeltaPct = pctChange(costCur, costBase);

  const tokensSpark = sparkFrom(dash?.series?.map((p) => p.tokens_current) ?? []);
  const retriesSpark = sparkFrom(dash?.series?.map((p) => p.retries_current) ?? []);

  const metrics = [
    {
      icon: <DollarSign className="w-5 h-5" />,
      label: "Cost (this period)",
      value: fmtUsd(costCur),
      change:
        costDeltaPct === null
          ? "— vs prev period"
          : `${costDeltaPct <= 0 ? "↓" : "↑"} ${Math.abs(costDeltaPct).toFixed(0)}% vs prev period`,
      trend: (costDeltaPct ?? 0) <= 0 ? ("down" as const) : ("up" as const),
      sparklineData: tokensSpark.length ? tokensSpark : [],
    },
    {
      icon: <Coins className="w-5 h-5" />,
      label: "Tokens (this period)",
      value: fmtInt(tokensCur),
      change:
        tokensDeltaPct === null
          ? "— vs prev period"
          : `${tokensDeltaPct <= 0 ? "↓" : "↑"} ${Math.abs(tokensDeltaPct).toFixed(0)}% vs prev period`,
      trend: (tokensDeltaPct ?? 0) <= 0 ? ("down" as const) : ("up" as const),
      sparklineData: tokensSpark.length ? tokensSpark : [],
    },
    {
      icon: <PiggyBank className="w-5 h-5" />,
      label: "Tokens saved",
      value: fmtInt(tokensSaved),
      change:
        typeof tokensSaved === "number"
          ? "vs prev period"
          : "—",
      trend: "down" as const,
      sparklineData: [],
    },
    {
      icon: <RotateCcw className="w-5 h-5" />,
      label: "Retries (avg / session)",
      value: retryCur === null ? "—" : retryCur.toFixed(2),
      change:
        retryDeltaPct === null
          ? "— vs prev period"
          : `${retryDeltaPct <= 0 ? "↓" : "↑"} ${Math.abs(retryDeltaPct).toFixed(0)}% vs prev period`,
      trend: (retryDeltaPct ?? 0) <= 0 ? ("down" as const) : ("up" as const),
      sparklineData: retriesSpark.length ? retriesSpark : [],
    },
    {
      icon: <Clock className="w-5 h-5" />,
      label: "Time-to-converge (avg)",
      value: ttcCur === null ? "—" : `${(ttcCur / 60).toFixed(1)}m`,
      change:
        ttcDeltaPct === null
          ? "— vs prev period"
          : `${ttcDeltaPct <= 0 ? "↓" : "↑"} ${Math.abs(ttcDeltaPct).toFixed(0)}% vs prev period`,
      trend: (ttcDeltaPct ?? 0) <= 0 ? ("down" as const) : ("up" as const),
      sparklineData: [],
    },
    {
      icon: <Flame className="w-5 h-5" />,
      label: "Thrash events",
      value: thrashCur === null ? "—" : String(thrashCur),
      change:
        thrashDeltaPct === null
          ? "— vs prev period"
          : `${thrashDeltaPct <= 0 ? "↓" : "↑"} ${Math.abs(thrashDeltaPct).toFixed(0)}% vs prev period`,
      trend: (thrashDeltaPct ?? 0) <= 0 ? ("down" as const) : ("up" as const),
      sparklineData: [],
    },
  ];

  return (
    <section>
      <div className="mb-6">
        <h3 className="text-2xl font-semibold tracking-tight mb-1">Convergence Summary</h3>
        <p className="text-sm text-[#888] font-mono">
          Measured impact •{" "}
          {props.timeRange === "week"
            ? "Last 7 days"
            : props.timeRange === "day"
              ? "Last 24 hours"
              : props.timeRange === "month"
                ? "Last 30 days"
                : "All time"}
        </p>
      </div>

      {props.error ? (
        <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {props.error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((metric, index) => (
          <MetricCard key={index} {...metric} />
        ))}
      </div>
    </section>
  );
}

