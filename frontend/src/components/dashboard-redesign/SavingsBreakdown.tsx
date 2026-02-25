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

export function SavingsBreakdown() {
  const [view, setView] = useState<ViewType>("session");

  const views = [
    { value: "session" as const, label: "By Session" },
    { value: "repo" as const, label: "By Repo" },
    { value: "day" as const, label: "By Day" },
    { value: "task" as const, label: "By Task Type" },
  ];

  // Mock data - baseline vs optimized
  const sessionData = [
    { name: "S1", baseline: 12500, optimized: 8300 },
    { name: "S2", baseline: 15200, optimized: 10100 },
    { name: "S3", baseline: 9800, optimized: 7200 },
    { name: "S4", baseline: 18500, optimized: 11800 },
    { name: "S5", baseline: 14100, optimized: 9500 },
    { name: "S6", baseline: 11200, optimized: 8100 },
    { name: "S7", baseline: 13800, optimized: 9200 },
  ];

  const retryData = [
    { name: "Mon", baseline: 4.2, optimized: 2.1 },
    { name: "Tue", baseline: 3.8, optimized: 1.9 },
    { name: "Wed", baseline: 5.1, optimized: 2.4 },
    { name: "Thu", baseline: 4.5, optimized: 2.0 },
    { name: "Fri", baseline: 3.9, optimized: 1.7 },
    { name: "Sat", baseline: 2.8, optimized: 1.3 },
    { name: "Sun", baseline: 3.2, optimized: 1.5 },
  ];

  const cumulativeData = [
    { day: "Day 1", saved: 0 },
    { day: "Day 2", saved: 4.2 },
    { day: "Day 3", saved: 9.8 },
    { day: "Day 4", saved: 16.5 },
    { day: "Day 5", saved: 24.1 },
    { day: "Day 6", saved: 33.7 },
    { day: "Day 7", saved: 47.3 },
  ];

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tokens Per Task */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Tokens Per Resolved Task</h4>
            <p className="text-xs text-[#666] font-mono">Line graph • Over time</p>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={sessionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#222" />
              <XAxis dataKey="name" stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
              <YAxis stroke="#666" style={{ fontSize: "12px", fontFamily: "monospace" }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: "12px", fontFamily: "monospace" }} />
              <Line type="monotone" dataKey="baseline" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="optimized" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Avg Retries Per Session */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Avg Retries Per Session</h4>
            <p className="text-xs text-[#666] font-mono">Bar chart • Before vs after intervention</p>
          </div>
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
        </div>

        {/* Cumulative Tokens Saved */}
        <div className="bg-[#111] border border-[#222] rounded-xl p-6 lg:col-span-2">
          <div className="mb-4">
            <h4 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-1">Cumulative Tokens Saved</h4>
            <p className="text-xs text-[#666] font-mono">Area graph • Running total of savings</p>
          </div>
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
              <Area type="monotone" dataKey="saved" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorSaved)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* View selector is currently cosmetic in the mock */}
      <div className="hidden">{view}</div>
    </section>
  );
}

