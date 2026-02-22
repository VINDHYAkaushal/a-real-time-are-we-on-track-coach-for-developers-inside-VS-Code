import { TrendingUp, Award } from 'lucide-react';

type Props = {
  score: number;
  tier: 'S' | 'A' | 'B' | 'C';
};

const tierColors = {
  S: 'text-purple-400 border-purple-400 bg-purple-500/10',
  A: 'text-blue-400 border-blue-400 bg-blue-500/10',
  B: 'text-green-400 border-green-400 bg-green-500/10',
  C: 'text-gray-400 border-gray-400 bg-gray-500/10',
};

export function BuildScoreHeader({ score, tier }: Props) {
  const percentage = (score / 1000) * 100;

  return (
    <div className="rounded-xl border border-gray-800 bg-gradient-to-br from-gray-950 to-black p-8">
      <div className="flex items-start justify-between">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-gray-400" />
            <h1 className="text-2xl font-bold">Your BuildScore</h1>
          </div>
          
          <div className="flex items-baseline gap-3">
            <span className="text-7xl font-bold tracking-tight">{score}</span>
            <span className="text-3xl text-gray-600">/ 1000</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-2 w-64 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-gray-600 to-white rounded-full transition-all"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className="text-sm text-gray-500">{percentage.toFixed(1)}%</span>
          </div>
        </div>

        <div className={`px-6 py-3 rounded-lg border ${tierColors[tier]}`}>
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Tier</p>
          <p className="text-4xl font-bold">{tier}</p>
        </div>
      </div>

      <div className="mt-6 pt-6 border-t border-gray-800">
        <div className="flex items-center gap-2 text-sm text-gray-400">
          <TrendingUp className="w-4 h-4" />
          <span>Updated just now</span>
        </div>
      </div>
    </div>
  );
}
