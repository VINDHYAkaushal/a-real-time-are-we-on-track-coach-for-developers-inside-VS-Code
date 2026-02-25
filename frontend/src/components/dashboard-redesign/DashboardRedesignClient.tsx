"use client";

import { useState } from "react";

import { DashboardHeader } from "./DashboardHeader";
import { LeverageChartClient } from "@/app/extension/LeverageChartClient";
import { MetricsHero } from "./MetricsHero";
import { SavingsBreakdown } from "./SavingsBreakdown";
import { SessionExplorer } from "./SessionExplorer";
import { TelemetryFeedClient } from "@/app/extension/TelemetryFeedClient";
import { CostModelPanel } from "./CostModelPanel";

export function DashboardRedesignClient() {
  const [timeRange, setTimeRange] = useState("week");

  return (
    <div className="rounded-2xl border border-border/50 bg-[#0a0a0a] text-white overflow-hidden">
      <DashboardHeader timeRange={timeRange} onTimeRangeChange={setTimeRange} />

      <main className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
        <MetricsHero timeRange={timeRange} />
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LeverageChartClient variant="dashboard" />
          <TelemetryFeedClient variant="dashboard" />
        </section>
        <SavingsBreakdown />
        <SessionExplorer />
        <CostModelPanel />
      </main>
    </div>
  );
}

