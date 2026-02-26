"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type ViewType = "session" | "repo" | "day" | "task";

type DashboardResponse = {
  ok: true;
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
    tokens_actual: number | null;
    tokens_baseline: number | null;
    retries: number;
    retries_baseline: number | null;
  }>;
};

export function SavingsBreakdown(props: { dash: DashboardResponse | null; error: string | null }) {
  const [view, setView] = useState<ViewType>("session");

  const views = [
    { value: "session" as const, label: "By Session" },
    { value: "repo" as const, label: "By Repo" },
    { value: "day" as const, label: "By Day" },
    { value: "task" as const, label: "By Task Type" },
  ];

  const dash = props.dash;
  const sessionData = (dash?.sessions ?? []).slice(0, 7).map((s, idx) => ({
    name: `S${idx + 1}`,
    baseline: s.tokens_baseline,
    optimized: s.tokens_actual,
  }));

  const retryData = (dash?.series ?? []).map((p) => ({
    name: p.day.slice(5), // MM-DD
    baseline: p.retries_baseline,
    optimized: p.retries_current,
  }));

  const cumulativeData = (dash?.cumulative ?? []).map((p) => ({
    day: p.day.slice(5),
    saved: p.saved_tokens,
  }));

  const CustomTooltip = (tp: any) => {
    const { active, payload, label } = tp ?? {};
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#1a1a1a] border border-[#333] rounded-lg p-3 shadow-xl">
          <p className="text-xs text-[#888] font-mono mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm font-mono" style={{ color: entry.color }}>
              {entry.name}: {typeof entry.value === "number" ? entry.value.toLocaleString() : entry.value}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-2xl font-semibold tracking-tight mb-1">Savings Breakdown</h3>
          <p className="text-sm text-[#888] font-mono">Always showing baseline vs optimized</p>
        </div>

        <div className="flex items-center gap-2 bg-[#111] rounded-lg p-1 border border-[#222]">
          {views.map((v) => (
            <button
              key={v.value}
              onClick={() => setView(v.value)}
              type="button"
              className={[
                "px-3 py-1.5 text-xs rounded-md transition-all font-mono",
                view === v.value
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "text-[#888] hover:text-white hover:bg-[#1a1a1a]",
              ].join(" ")}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {props.error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {props.error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tokens Per Task */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Tokens Per Resolved Task</h4>
            <p className="text-xs text-[#666] font-mono">Line graph • Over time</p>
          </div>
          {sessionData.length >= 2 && sessionData.some((r) => typeof r.optimized === "number") ? (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={sessionData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                <XAxis dataKey="name" stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <YAxis stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px", fontFamily: "monospace" }} />
                <Line type="monotone" dataKey="baseline" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} connectNulls={false} />
                <Line type="monotone" dataKey="optimized" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-sm text-[#888] font-mono">
              Not enough token usage data yet. Run a few Ask prompts through the DevPulse LLM gateway to populate `LLM_USAGE.total_tokens`.
            </div>
          )}
        </div>

        {/* Avg Retries Per Session */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Avg Retries Per Session</h4>
            <p className="text-xs text-[#666] font-mono">Bar chart • Before vs after intervention</p>
          </div>
          {retryData.length >= 2 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={retryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                <XAxis dataKey="name" stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <YAxis stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px", fontFamily: "monospace" }} />
                <Bar dataKey="baseline" fill="#ef4444" />
                <Bar dataKey="optimized" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-sm text-[#888] font-mono">Not enough sessions in this window yet.</div>
          )}
        </div>

        {/* Cumulative Tokens Saved */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6 lg:col-span-2">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Cumulative Tokens Saved</h4>
            <p className="text-xs text-[#666] font-mono">Area graph • Running total of savings</p>
          </div>
          {cumulativeData.length >= 2 && cumulativeData.some((r) => typeof r.saved === "number") ? (
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={cumulativeData}>
                <defs>
                  <linearGradient id="colorSaved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#222" />
                <XAxis dataKey="day" stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <YAxis stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="saved" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorSaved)" connectNulls={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-sm text-[#888] font-mono">
              Savings will appear once both baseline + current token usage exist for the selected window.
            </div>
          )}
        </div>
      </div>

      {/* View selector is currently cosmetic in the mock */}
      <div className="hidden">{view}</div>
    </section>
  );
}

