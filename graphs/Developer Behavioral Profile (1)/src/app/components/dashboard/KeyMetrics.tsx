import { Activity, GitPullRequest, MessageSquare, Users, Flame, Calendar } from 'lucide-react';

type Props = {
  metrics: {
    recentDays: number;
    recentTotalContributions: number;
    recentActiveDays: number;
    recentLongestStreak: number;
    recentActiveWeeks: number;
    recentPRs: number;
    recentReviews: number;
    yearTotalContributions: number;
    followers: number;
  };
};

export function KeyMetrics({ metrics }: Props) {
  const stats = [
    {
      label: 'Total Contributions',
      value: metrics.recentTotalContributions,
      icon: Activity,
      color: 'text-blue-400',
    },
    {
      label: 'Active Days',
      value: metrics.recentActiveDays,
      icon: Calendar,
      color: 'text-green-400',
    },
    {
      label: 'Longest Streak',
      value: `${metrics.recentLongestStreak} days`,
      icon: Flame,
      color: 'text-orange-400',
    },
    {
      label: 'Pull Requests',
      value: metrics.recentPRs,
      icon: GitPullRequest,
      color: 'text-purple-400',
    },
    {
      label: 'Code Reviews',
      value: metrics.recentReviews,
      icon: MessageSquare,
      color: 'text-cyan-400',
    },
    {
      label: 'Followers',
      value: metrics.followers,
      icon: Users,
      color: 'text-pink-400',
    },
  ];

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-6">
      <h3 className="text-lg font-bold mb-6">Recent Activity (90 days)</h3>
      
      <div className="grid grid-cols-2 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="p-4 rounded-lg border border-gray-800 bg-gray-950/50"
          >
            <div className="flex items-center gap-2 mb-2">
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
              <p className="text-xs text-gray-500 uppercase tracking-wider">
                {stat.label}
              </p>
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-gray-800">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">Year Total Contributions</span>
          <span className="font-bold text-lg">{metrics.yearTotalContributions}</span>
        </div>
      </div>
    </div>
  );
}
