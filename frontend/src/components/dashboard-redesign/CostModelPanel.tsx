"use client";

import { useState } from "react";
import { Calculator, ChevronDown, ChevronUp } from "lucide-react";

type DashboardResponse = {
  ok: true;
  summary: {
    sessions: { current: number; baseline: number };
    tokens_total: { current: number | null; baseline: number | null };
    cost_usd: { current: number | null; baseline: number | null; usd_per_1k_tokens: number | null };
    retries_avg: { current: number | null; baseline: number | null };
  };
};

function fmtUsd(n: number | null) {
  return typeof n === "number" && Number.isFinite(n) ? `$${n.toFixed(2)}` : "—";
}

function fmtInt(n: number | null) {
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n).toLocaleString() : "—";
}

export function CostModelPanel(props: { dash: DashboardResponse | null; error: string | null }) {
  const [isExpanded, setIsExpanded] = useState(false);

  const summary = props.dash?.summary ?? null;
  const price = summary?.cost_usd.usd_per_1k_tokens ?? null;
  const curTokens = summary?.tokens_total.current ?? null;
  const baseTokens = summary?.tokens_total.baseline ?? null;
  const curCost = summary?.cost_usd.current ?? null;
  const baseCost = summary?.cost_usd.baseline ?? null;

  const tokensSaved = typeof baseTokens === "number" && typeof curTokens === "number" ? Math.max(0, baseTokens - curTokens) : null;
  const costSaved = typeof baseCost === "number" && typeof curCost === "number" ? Math.max(0, baseCost - curCost) : null;

  return (
    <section>
      <div
        className="bg-[#111] border border-[#222] rounded-xl overflow-hidden hover:border-[#333] transition-colors cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-cyan-500/10 flex items-center justify-center">
              <Calculator className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h4 className="text-lg font-semibold">Cost Model Transparency</h4>
              <p className="text-sm text-[#888] font-mono">Click to view assumptions and methodology</p>
            </div>
          </div>
          {isExpanded ? <ChevronUp className="w-5 h-5 text-[#888]" /> : <ChevronDown className="w-5 h-5 text-[#888]" />}
        </div>

        {isExpanded ? (
          <div className="border-t border-[#222] bg-[#0a0a0a] p-6 space-y-6">
            <div>
              <h5 className="text-sm font-mono uppercase tracking-wider text-[#888] mb-4">How Savings Are Calculated</h5>
              <p className="text-sm text-[#ccc] leading-relaxed mb-4">
                Savings are calculated by comparing the selected time window to the immediately preceding window of the same
                length ("prev period"). If a metric isn't available yet (e.g. token usage), we show "—" instead of a guess.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Pricing</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Token price:</span>
                    <span className="font-mono">{price === null ? "—" : `$${price} / 1k`}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Baseline</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Avg retries / session:</span>
                    <span className="font-mono">
                      {typeof summary?.retries_avg.baseline === "number" ? summary.retries_avg.baseline.toFixed(2) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Total tokens:</span>
                    <span className="font-mono">{fmtInt(baseTokens)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Delta</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Current avg retries:</span>
                    <span className="font-mono text-emerald-400">
                      {typeof summary?.retries_avg.current === "number" ? summary.retries_avg.current.toFixed(2) : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Tokens saved:</span>
                    <span className="font-mono text-emerald-400">{tokensSaved === null ? "—" : fmtInt(tokensSaved)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#111] border border-[#222] rounded-lg p-6">
              <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-4">Calculation Breakdown</h6>

              <div className="space-y-4 font-mono text-sm">
                <div className="flex items-start gap-3">
                  <span className="text-[#666] w-8">1.</span>
                  <div className="flex-1">
                    <p className="text-[#ccc] mb-2">Total tokens (current vs prev period):</p>
                    <div className="bg-[#0a0a0a] rounded p-3 border border-[#222]">
                      <code className="text-emerald-400">
                        baseline {fmtInt(baseTokens)} → current {fmtInt(curTokens)}
                      </code>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="text-[#666] w-8">2.</span>
                  <div className="flex-1">
                    <p className="text-[#ccc] mb-2">Total tokens saved:</p>
                    <div className="bg-[#0a0a0a] rounded p-3 border border-[#222]">
                      <code className="text-emerald-400">
                        {tokensSaved === null ? "—" : `${fmtInt(tokensSaved)} tokens`}
                      </code>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="text-[#666] w-8">3.</span>
                  <div className="flex-1">
                    <p className="text-[#ccc] mb-2">Cost savings:</p>
                    <div className="bg-[#0a0a0a] rounded p-3 border border-[#222]">
                      <code className="text-emerald-400">
                        {costSaved === null ? "—" : fmtUsd(costSaved)}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
              <h6 className="text-xs font-mono uppercase tracking-wider text-amber-400 mb-2">Important Note</h6>
              <p className="text-sm text-[#ccc]">
                Baseline is the immediately preceding period (same length). This avoids synthetic estimates, but it does mean
                “saved” can be noisy early on when you have little data.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

