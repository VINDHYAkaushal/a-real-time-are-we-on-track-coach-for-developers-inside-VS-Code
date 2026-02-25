import { DollarSign, RotateCcw, Clock, Flame } from 'lucide-react';
import { Sparkline } from './Sparkline';

interface MetricCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  change: string;
  trend: 'up' | 'down';
  sparklineData: number[];
}

function MetricCard({ icon, label, value, change, trend, sparklineData }: MetricCardProps) {
  const isPositive = trend === 'down';
  
  return (
    <div className="bg-[#111] border border-[#222] rounded-xl p-6 hover:border-[#333] transition-colors">
      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
          {icon}
        </div>
        <div className={`text-xs font-mono px-2 py-1 rounded ${
          isPositive ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
        }`}>
          {change}
        </div>
      </div>
      
      <div className="space-y-1 mb-4">
        <p className="text-sm text-[#888] font-mono uppercase tracking-wider">{label}</p>
        <p className="text-3xl font-bold tracking-tight">{value}</p>
      </div>

      <Sparkline data={sparklineData} color={isPositive ? '#10b981' : '#ef4444'} />
    </div>
  );
}

interface MetricsHeroProps {
  timeRange: string;
}

export function MetricsHero({ timeRange }: MetricsHeroProps) {
  // Mock data - in production, this would come from actual measurements
  const metrics = [
    {
      icon: <DollarSign className="w-5 h-5" />,
      label: '$ Saved This Week',
      value: '$47.32',
      change: '↓ 23% vs baseline',
      trend: 'down' as const,
      sparklineData: [120, 110, 95, 88, 82, 75, 68]
    },
    {
      icon: <RotateCcw className="w-5 h-5" />,
      label: 'Retries Reduced',
      value: '12',
      change: '↓ 38% vs baseline',
      trend: 'down' as const,
      sparklineData: [32, 28, 24, 22, 18, 15, 12]
    },
    {
      icon: <Clock className="w-5 h-5" />,
      label: 'Time-to-Converge',
      value: '18% ↓',
      change: '2.4min avg saved',
      trend: 'down' as const,
      sparklineData: [15.2, 14.8, 14.2, 13.8, 13.1, 12.7, 12.5]
    },
    {
      icon: <Flame className="w-5 h-5" />,
      label: 'Thrash Events',
      value: '8',
      change: '↓ 42% prevented',
      trend: 'down' as const,
      sparklineData: [14, 13, 12, 10, 9, 8, 8]
    }
  ];

  return (
    <section>
      <div className="mb-6">
        <h2 className="text-2xl font-semibold tracking-tight mb-1">Convergence Summary</h2>
        <p className="text-sm text-[#888] font-mono">
          Measured impact • {timeRange === 'week' ? 'Last 7 days' : timeRange === 'day' ? 'Last 24 hours' : timeRange === 'month' ? 'Last 30 days' : 'All time'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric, index) => (
          <MetricCard key={index} {...metric} />
        ))}
      </div>
    </section>
  );
}
