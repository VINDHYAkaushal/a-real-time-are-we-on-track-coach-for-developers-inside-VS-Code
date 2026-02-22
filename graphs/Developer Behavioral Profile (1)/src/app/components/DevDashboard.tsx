import { BuildScoreHeader } from './dashboard/BuildScoreHeader';
import { SubScoresRadar } from './dashboard/SubScoresRadar';
import { ContributionCalendar } from './dashboard/ContributionCalendar';
import { LanguageDistribution } from './dashboard/LanguageDistribution';
import { TopArtifacts } from './dashboard/TopArtifacts';
import { KeyMetrics } from './dashboard/KeyMetrics';
import { TrajectoryView } from './dashboard/TrajectoryView';

// Mock data based on the BuildScoreResult type
const mockData = {
  buildScore: 272,
  tier: 'C' as const,
  subScores: {
    consistency: 45,
    velocity: 38,
    breadth: 52,
    depth: 28,
    community: 31,
  },
  metrics: {
    recentDays: 90,
    recentTotalContributions: 142,
    recentActiveDays: 56,
    recentLongestStreak: 12,
    recentActiveWeeks: 9,
    recentPRs: 8,
    recentReviews: 5,
    yearTotalContributions: 487,
    followers: 23,
  },
  languageMix: [
    { name: 'TypeScript', size: 45820, pct: 35.2 },
    { name: 'JavaScript', size: 32100, pct: 24.7 },
    { name: 'Python', size: 21450, pct: 16.5 },
    { name: 'CSS', size: 15200, pct: 11.7 },
    { name: 'HTML', size: 8900, pct: 6.8 },
    { name: 'Go', size: 4200, pct: 3.2 },
    { name: 'Rust', size: 2430, pct: 1.9 },
  ],
  topArtifacts: [
    {
      name: 'react-dashboard',
      url: 'https://github.com/user/react-dashboard',
      description: 'A modern analytics dashboard built with React and TypeScript',
      stars: 124,
      forks: 18,
      primaryLanguage: 'TypeScript',
      pushedAt: '2026-02-15T10:30:00Z',
      diskUsage: 2340,
      tier: 'B' as const,
      score: 85,
    },
    {
      name: 'api-gateway',
      url: 'https://github.com/user/api-gateway',
      description: 'High-performance API gateway with rate limiting',
      stars: 89,
      forks: 12,
      primaryLanguage: 'Go',
      pushedAt: '2026-02-18T14:20:00Z',
      diskUsage: 1820,
      tier: 'B' as const,
      score: 78,
    },
    {
      name: 'ml-toolkit',
      url: 'https://github.com/user/ml-toolkit',
      description: 'Machine learning utilities for data preprocessing',
      stars: 56,
      forks: 8,
      primaryLanguage: 'Python',
      pushedAt: '2026-01-28T09:15:00Z',
      diskUsage: 980,
      tier: 'C' as const,
      score: 62,
    },
  ],
  calendar: {
    recent: generateMockCalendarData(90),
    year: generateMockCalendarData(365),
  },
  trajectory: {
    primary: 'SWE internship',
    alternates: ['Founders', 'PM', 'Research'] as [string, string, string],
    confidence: 0.72,
    scoresByTrajectory: {
      'SWE internship': 0.72,
      'Founders': 0.58,
      'PM': 0.45,
      'Quant': 0.38,
      'Research': 0.32,
      'Pre-med': 0.18,
    },
  },
};

function generateMockCalendarData(days: number) {
  const data = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const count = Math.random() > 0.4 ? Math.floor(Math.random() * 15) : 0;
    data.push({
      date: date.toISOString().split('T')[0],
      count,
    });
  }
  return data;
}

export function DevDashboard() {
  return (
    <div className="min-h-screen bg-black text-white p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header with BuildScore */}
        <BuildScoreHeader score={mockData.buildScore} tier={mockData.tier} />

        {/* Main Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left Column */}
          <div className="space-y-6">
            <SubScoresRadar subScores={mockData.subScores} />
            <KeyMetrics metrics={mockData.metrics} />
            <LanguageDistribution languages={mockData.languageMix} />
          </div>

          {/* Right Column */}
          <div className="space-y-6">
            <TrajectoryView trajectory={mockData.trajectory} />
            <TopArtifacts artifacts={mockData.topArtifacts} />
          </div>
        </div>

        {/* Full Width Calendar */}
        <ContributionCalendar calendar={mockData.calendar.recent} />
      </div>
    </div>
  );
}
