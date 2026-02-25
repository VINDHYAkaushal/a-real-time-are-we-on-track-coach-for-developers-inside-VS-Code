import { useState } from 'react';
import { DashboardHeader } from './components/DashboardHeader';
import { MetricsHero } from './components/MetricsHero';
import { SavingsBreakdown } from './components/SavingsBreakdown';
import { SessionExplorer } from './components/SessionExplorer';
import { CostModelPanel } from './components/CostModelPanel';

export default function App() {
  const [timeRange, setTimeRange] = useState('week');

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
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
