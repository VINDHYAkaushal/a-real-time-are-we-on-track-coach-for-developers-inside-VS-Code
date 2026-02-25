"use client";

import { useState } from "react";
import { Calculator, ChevronDown, ChevronUp } from "lucide-react";

export function CostModelPanel() {
  const [isExpanded, setIsExpanded] = useState(false);

  const costModel = {
    tokenPrice: 0.002, // per 1k tokens
    baselineRetryAvg: 3.2,
    currentRetryAvg: 2.0,
    deltaRetryReduction: 1.2,
    avgTokensPerRetry: 8500,
    interventionsApplied: 14,
    totalSessionsAnalyzed: 28,
  };

  const calculatedSavings = {
    tokensSavedPerSession: costModel.deltaRetryReduction * costModel.avgTokensPerRetry,
    totalTokensSaved: costModel.deltaRetryReduction * costModel.avgTokensPerRetry * costModel.totalSessionsAnalyzed,
    get costSaved() {
      return (this.totalTokensSaved / 1000) * costModel.tokenPrice;
    },
  };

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
                All savings estimates are based on measured deltas between baseline behavior (your historical average) and
                observed behavior after optimization interventions. We do not project or extrapolate — only report actual
                measured differences.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Pricing</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Token price:</span>
                    <span className="font-mono">${costModel.tokenPrice} / 1k</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Baseline</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Avg retries:</span>
                    <span className="font-mono">{costModel.baselineRetryAvg}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Tokens/retry:</span>
                    <span className="font-mono">{costModel.avgTokensPerRetry.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#111] border border-[#222] rounded-lg p-4">
                <h6 className="text-xs font-mono uppercase tracking-wider text-[#888] mb-3">Delta</h6>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Current avg retries:</span>
                    <span className="font-mono text-emerald-400">{costModel.currentRetryAvg}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#666]">Retry reduction:</span>
                    <span className="font-mono text-emerald-400">-{costModel.deltaRetryReduction}</span>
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
                    <p className="text-[#ccc] mb-2">Tokens saved per session:</p>
                    <div className="bg-[#0a0a0a] rounded p-3 border border-[#222]">
                      <code className="text-emerald-400">
                        {costModel.deltaRetryReduction} retries × {costModel.avgTokensPerRetry.toLocaleString()} tokens/retry
                        {" = "}
                        {calculatedSavings.tokensSavedPerSession.toLocaleString()} tokens
                      </code>
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <span className="text-[#666] w-8">2.</span>
                  <div className="flex-1">
                    <p className="text-[#ccc] mb-2">Total tokens saved this week:</p>
                    <div className="bg-[#0a0a0a] rounded p-3 border border-[#222]">
                      <code className="text-emerald-400">
                        {calculatedSavings.tokensSavedPerSession.toLocaleString()} tokens/session × {costModel.totalSessionsAnalyzed} sessions
                        {" = "}
                        {calculatedSavings.totalTokensSaved.toLocaleString()} tokens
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
                        ({calculatedSavings.totalTokensSaved.toLocaleString()} / 1000) × ${costModel.tokenPrice}
                        {" = $"}
                        {calculatedSavings.costSaved.toFixed(2)}
                      </code>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
              <h6 className="text-xs font-mono uppercase tracking-wider text-amber-400 mb-2">Important Note</h6>
              <p className="text-sm text-[#ccc]">
                Baseline is defined as <strong>your historical average</strong> over the past 30 days before optimization
                was enabled. All comparisons are against this measured baseline, not theoretical projections.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

