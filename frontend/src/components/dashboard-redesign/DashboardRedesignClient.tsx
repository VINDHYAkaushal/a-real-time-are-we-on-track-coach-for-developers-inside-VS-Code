"use client";

import { useState } from "react";

import { DashboardHeader } from "./DashboardHeader";
import { MetricsHero } from "./MetricsHero";
import { SavingsBreakdown } from "./SavingsBreakdown";
import { SessionExplorer } from "./SessionExplorer";
import { CostModelPanel } from "./CostModelPanel";

export function DashboardRedesignClient() {
  const [timeRange, setTimeRange] = useState("week");

  return (
    <div className="rounded-2xl border border-border/50 bg-[#0a0a0a] text-white overflow-hidden">
      <DashboardHeader timeRange={timeRange} onTimeRangeChange={setTimeRange} />

      <main className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
        <MetricsHero timeRange={timeRange} />
        <SavingsBreakdown />
        <SessionExplorer />
        <CostModelPanel />
      </main>
    </div>
  );
}

