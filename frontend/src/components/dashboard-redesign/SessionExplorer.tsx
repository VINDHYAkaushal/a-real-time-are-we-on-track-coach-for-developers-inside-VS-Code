"use client";

import { useState } from "react";
import { ChevronRight, Activity, TrendingDown, Clock } from "lucide-react";

type DashboardResponse = {
  ok: true;
  sessions: Array<{
    id: string;
    repo_root: string | null;
    started_at: string;
    tokens_baseline: number | null;
    tokens_actual: number | null;
    retries: number;
    thrash_events: number;
    time_to_converge_sec: number | null;
    status: "converged" | "intervened" | "failed";
  }>;
};

export function SessionExplorer(props: { dash: DashboardResponse | null; error: string | null }) {
  const [selectedSession, setSelectedSession] = useState<string | null>(null);

  const sessions = props.dash?.sessions ?? [];

  function statusClass(status: (typeof sessions)[number]["status"]) {
    if (status === "converged") return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
    if (status === "intervened") return "bg-amber-500/10 text-amber-400 border-amber-500/30";
    return "bg-red-500/10 text-red-400 border-red-500/30";
  }

  function fmtNum(n: number | null) {
    return typeof n === "number" && Number.isFinite(n) ? n.toLocaleString() : "—";
  }

  function fmtTime(sec: number | null) {
    if (typeof sec !== "number" || !Number.isFinite(sec)) return "—";
    return `${(sec / 60).toFixed(1)}m`;
  }

  function calculateSavings(session: (typeof sessions)[number]) {
    const a = session.tokens_baseline;
    const b = session.tokens_actual;
    if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b) || a === 0) return null;
    const saved = a - b;
    const percent = ((saved / a) * 100).toFixed(0);
    return { saved, percent };
  }

  return (
    <section className="space-y-6">
      <div>
        <h3 className="text-2xl font-semibold tracking-tight mb-1">Session Explorer</h3>
        <p className="text-sm text-[#888] font-mono">Drill down • Where trust is built</p>
      </div>

      {props.error ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 font-mono text-xs text-red-200">
          {props.error}
        </div>
      ) : null}

      <div className="bg-[#111] border border-[#222] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#222]">
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Session</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Repo</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Timestamp</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Tokens</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Saved</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Retries</th>
                <th className="text-right px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Time</th>
                <th className="text-left px-6 py-4 text-xs font-mono uppercase tracking-wider text-[#888]">Status</th>
                <th className="px-6 py-4" />
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => {
                const savings = calculateSavings(session);
                const selected = selectedSession === session.id;
                return (
                  <tr
                    key={session.id}
                    className="border-b border-[#1a1a1a] hover:bg-[#1a1a1a]/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedSession(selected ? null : session.id)}
                  >
                    <td className="px-6 py-4">
                      <span className="font-mono text-sm text-emerald-400">{session.id}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm">{session.repo_root ?? "—"}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-[#888] font-mono">{new Date(session.started_at).toLocaleString()}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="text-sm font-mono">
                        <span className="text-[#666] line-through">{fmtNum(session.tokens_baseline)}</span>
                        <span className="ml-2 text-emerald-400">{fmtNum(session.tokens_actual)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-sm font-mono text-emerald-400">
                          {savings ? `-${Math.max(0, savings.saved).toLocaleString()}` : "—"}
                        </span>
                        <span className="text-xs text-[#666] font-mono">{savings ? `${savings.percent}%` : ""}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-mono">{session.retries}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-mono">{fmtTime(session.time_to_converge_sec)}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs font-mono px-2 py-1 rounded border ${statusClass(session.status)}`}>
                        {session.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <ChevronRight className={`w-4 h-4 text-[#666] transition-transform ${selected ? "rotate-90" : ""}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {selectedSession ? (
          <div className="border-t border-[#222] bg-[#0a0a0a] p-6">
            <SessionDetail session={sessions.find((s) => s.id === selectedSession)!} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function SessionDetail({ session }: { session: DashboardResponse["sessions"][number] }) {
  function fmtNum(n: number | null) {
    return typeof n === "number" && Number.isFinite(n) ? n.toLocaleString() : "—";
  }
  function fmtTime(sec: number | null) {
    if (typeof sec !== "number" || !Number.isFinite(sec)) return "—";
    return `${(sec / 60).toFixed(1)}m`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <div className="flex-1 space-y-4">
          <h4 className="text-lg font-semibold mb-4">Session detail</h4>
          <div className="space-y-2 text-sm font-mono text-[#ccc]">
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Session</span>
              <span className="text-emerald-400">{session.id}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Repo</span>
              <span>{session.repo_root ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Started</span>
              <span>{new Date(session.started_at).toLocaleString()}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Time-to-converge</span>
              <span>{fmtTime(session.time_to_converge_sec)}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Retries</span>
              <span>{session.retries}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-[#666]">Thrash events</span>
              <span>{session.thrash_events}</span>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-80 space-y-4">
          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingDown className="w-4 h-4 text-emerald-400" />
              <h5 className="text-sm font-mono uppercase tracking-wider text-[#888]">Token Usage</h5>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Baseline estimate:</span>
                <span className="font-mono">{fmtNum(session.tokens_baseline)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Actual usage:</span>
                <span className="font-mono text-emerald-400">{fmtNum(session.tokens_actual)}</span>
              </div>
              <div className="pt-2 border-t border-[#222]">
                <div className="flex justify-between text-sm font-semibold">
                  <span>Saved:</span>
                  <span className="text-emerald-400 font-mono">
                    {typeof session.tokens_baseline === "number" && typeof session.tokens_actual === "number"
                      ? Math.max(0, session.tokens_baseline - session.tokens_actual).toLocaleString()
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h5 className="text-sm font-mono uppercase tracking-wider text-[#888]">Efficiency</h5>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Retries:</span>
                <span className="font-mono">{session.retries}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Thrash events:</span>
                <span className="font-mono">{session.thrash_events}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-[#666]">Convergence time:</span>
                <span className="font-mono">{fmtTime(session.time_to_converge_sec)}</span>
              </div>
            </div>
          </div>

          <div className="bg-[#111] border border-[#222] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-emerald-400" />
              <h5 className="text-sm font-mono uppercase tracking-wider text-[#888]">Interventions</h5>
            </div>
            <div className="space-y-2">
              <div className="text-xs bg-[#1a1a1a] rounded p-2 font-mono text-[#888]">
                Interventions are inferred from telemetry (e.g. loop warnings). Detailed timeline coming next.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

