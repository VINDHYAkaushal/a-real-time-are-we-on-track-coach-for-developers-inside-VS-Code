export type ExtSummaryResponse = {
  login: string;
  generatedAt: string;
  summary: {
    activity: {
      last_commit_date: string | null;
      days_since_last_commit: number | null;
      active_weeks_26: number;
      active_weeks_52: number;
      total_commits_26_weeks: number;
      total_commits_52_weeks: number;
      weekly_commit_counts_12_weeks: Array<{ week_start: string; commits: number }>;
      average_commits_per_week: number;
      commit_volatility_index: number;
      activity_trend: { period_weeks: number; slope: number; classification: "increasing" | "stable" | "decreasing" };
    };
    contribution_pattern: {
      total_repositories_contributed: number;
      total_commits_all_repos: number;
      repository_entropy_score: number;
      contribution_distribution: {
        very_high_focus_percentage: number;
        medium_focus_percentage: number;
        low_focus_percentage: number;
      };
    };
    collaboration: {
      total_pull_requests_opened: number;
      total_pull_requests_merged: number;
      total_pull_requests_closed_unmerged: number;
      merge_ratio: number;
      median_time_to_merge_days: number | null;
      average_time_to_merge_days: number | null;
      fastest_merge_days: number | null;
      slowest_merge_days: number | null;
      external_repositories_contributed_to: number;
      internal_repositories_contributed_to: number;
    };
    languageMix: {
      top: Array<{ name: string; pct: number }>;
      totalSize: number;
    };
    flags: string[];
  };
};

export type CandidateContext = {
  login: string;
  atsUrl: string;
  detectedAt: number;
};

export const STORAGE_KEYS = {
  token: "devpulse:extToken",
  apiBaseUrl: "devpulse:apiBaseUrl",
} as const;

export function defaultApiBaseUrl() {
  return "http://localhost:3000";
}

export function parseGitHubLoginFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/github\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    const login = parts[0] ?? "";
    const clean = login.trim().replace(/[^a-zA-Z0-9-]/g, "").replace(/^-+/, "").replace(/-+$/, "");
    if (!clean) return null;
    if (clean.length > 39) return null;
    return clean;
  } catch {
    return null;
  }
}

export function formatDaysAgo(days: number | null) {
  if (days === null) return "Unknown";
  if (days <= 0) return "Today";
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

