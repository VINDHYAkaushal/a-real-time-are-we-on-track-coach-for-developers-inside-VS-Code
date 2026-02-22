import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Target } from 'lucide-react';

type Props = {
  trajectory: {
    primary: string;
    alternates: [string, string, string];
    confidence: number;
    scoresByTrajectory: Record<string, number>;
  };
};

const COLORS = {
  primary: '#3b82f6',
  alternate: '#6b7280',
};

export function TrajectoryView({ trajectory }: Props) {
  const chartData = Object.entries(trajectory.scoresByTrajectory)
    .map(([name, score]) => ({
      name,
      score: Math.round(score * 100),
      isPrimary: name === trajectory.primary,
    }))
    .sort((a, b) => b.score - a.score);

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <div className="flex items-center gap-2 mb-6">
        <Target className="w-5 h-5 text-gray-400" />
        <h3 className="text-lg font-bold">Career Trajectory</h3>
      </div>

      <div className="mb-6 p-4 rounded-lg bg-blue-500/10 border border-blue-500/30">
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">
              Primary Path
            </p>
            <p className="text-2xl font-bold text-blue-400">
              {trajectory.primary}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">
              Confidence
            </p>
            <p className="text-2xl font-bold">
              {Math.round(trajectory.confidence * 100)}%
            </p>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={chartData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis type="number" domain={[0, 100]} stroke="#6B7280" />
          <YAxis
            type="category"
            dataKey="name"
            width={120}
            stroke="#6B7280"
            tick={{ fill: '#9CA3AF', fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#000',
              border: '1px solid #374151',
              borderRadius: '8px',
            }}
            formatter={(value: number) => [`${value}%`, 'Match Score']}
          />
          <Bar dataKey="score" radius={[0, 4, 4, 0]}>
            {chartData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.isPrimary ? COLORS.primary : COLORS.alternate}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      <div className="mt-6 pt-4 border-t border-gray-800">
        <p className="text-xs uppercase tracking-wider text-gray-500 mb-2">
          Alternative Paths
        </p>
        <div className="flex gap-2">
          {trajectory.alternates.map((alt) => (
            <span
              key={alt}
              className="text-sm px-3 py-1 rounded-full bg-gray-800 text-gray-300"
            >
              {alt}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
