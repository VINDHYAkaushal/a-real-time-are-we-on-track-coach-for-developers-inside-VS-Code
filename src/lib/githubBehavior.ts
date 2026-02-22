export type WeeklyCount = { week_start: string; commits: number };

export type DeveloperBehavior = {
  dev_id: string;
  activity: {
    last_commit_date: string | null;
    days_since_last_commit: number | null;
    active_weeks_26: number;
    active_weeks_52: number;
    total_commits_26_weeks: number;
    total_commits_52_weeks: number;
    weekly_commit_counts_12_weeks: WeeklyCount[];
    average_commits_per_week: number;
    commit_volatility_index: number;
    activity_trend: {
      period_weeks: number;
      slope: number;
      classification: "increasing" | "stable" | "decreasing";
    };
  };
  maintenance: {
    top_repositories: Array<{
      repo_name: string;
      repo_created_date: string | null;
      repo_age_months: number | null;
      first_commit_date: string | null;
      last_commit_date: string | null;
      months_active: number | null;
      maintenance_ratio: number | null;
      total_commits: number;
      is_fork: boolean;
      is_archived: boolean;
      primary_language: string | null;
    }>;
  };
  contribution_pattern: {
    total_repositories_contributed: number;
    total_commits_all_repos: number;
    top_repository: { repo_name: string; commit_count: number; commit_percentage: number } | null;
    second_repository: { repo_name: string; commit_count: number; commit_percentage: number } | null;
    third_repository: { repo_name: string; commit_count: number; commit_percentage: number } | null;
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
};

type ContributionDay = { date: string; contributionCount: number };
type WeekBucket = { contributionDays: ContributionDay[] };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function round(n: number, digits = 2) {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}

function safeDiv(num: number, den: number) {
  return den === 0 ? 0 : num / den;
}

function parseIsoDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(a: Date, b: Date) {
  return Math.floor((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function monthsBetween(a: Date, b: Date) {
  const yearDiff = b.getUTCFullYear() - a.getUTCFullYear();
  const monthDiff = b.getUTCMonth() - a.getUTCMonth();
  const rough = yearDiff * 12 + monthDiff;
  return rough;
}

function flattenWeeks(weeks: WeekBucket[]): { weekStart: string; sum: number }[] {
  return (weeks ?? []).map((w) => {
    const days = w.contributionDays ?? [];
    const weekStart = days[0]?.date ?? "";
    const sum = days.reduce((acc, d) => acc + (d.contributionCount ?? 0), 0);
    return { weekStart, sum };
  });
}

function countActiveWeeks(weeks: { sum: number }[]) {
  return weeks.reduce((acc, w) => acc + (w.sum > 0 ? 1 : 0), 0);
}

function computeVolatilityIndex(values: number[]) {
  const xs = values.filter((v) => Number.isFinite(v));
  if (xs.length === 0) return 0;
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  if (mean === 0) return 0;
  const variance = xs.reduce((acc, v) => acc + (v - mean) ** 2, 0) / xs.length;
  const std = Math.sqrt(variance);
  return clamp(std / mean, 0, 1);
}

function linearRegressionSlope(values: number[]) {
  const n = values.length;
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i;
    const y = values[i] ?? 0;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return 0;
  return (n * sumXY - sumX * sumY) / denom;
}

function classifyTrend(slope: number) {
  // Slope is "commits per week per week". Keep thresholds small since values are low.
  if (slope > 0.15) return "increasing" as const;
  if (slope < -0.15) return "decreasing" as const;
  return "stable" as const;
}

export type PullRequestEvent = {
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  repoOwnerLogin: string;
  repoNameWithOwner: string;
};

export function buildDeveloperBehavior(params: {
  devId: string;
  now: Date;
  halfYear: {
    totalCommitContributions: number;
    contributionCalendar: { weeks: WeekBucket[] };
    commitContributionsByRepository: Array<{
      repository: {
        nameWithOwner: string;
        url: string;
        createdAt: string;
        pushedAt: string | null;
        updatedAt: string;
        isFork: boolean;
        isArchived: boolean;
        primaryLanguage: { name: string } | null;
      };
      contributions: { totalCount: number };
    }>;
  };
  year: {
    totalCommitContributions: number;
    contributionCalendar: { weeks: WeekBucket[] };
    commitContributionsByRepository: Array<{
      repository: {
        nameWithOwner: string;
        url: string;
        createdAt: string;
        pushedAt: string | null;
        updatedAt: string;
        isFork: boolean;
        isArchived: boolean;
        primaryLanguage: { name: string } | null;
      };
      contributions: { totalCount: number };
    }>;
  };
  authoredPRs: PullRequestEvent[];
}): DeveloperBehavior {
  const { devId, now, halfYear, year, authoredPRs } = params;

  const yearWeeks = flattenWeeks(year.contributionCalendar.weeks);
  const weeks52 = yearWeeks.slice(-52);
  const weeks26 = yearWeeks.slice(-26);
  const weeks12 = yearWeeks.slice(-12);

  const weekly12: WeeklyCount[] = weeks12
    .filter((w) => w.weekStart)
    .map((w) => ({ week_start: w.weekStart, commits: w.sum }));

  const weekly26Totals = weeks26.map((w) => w.sum);
  const slope26 = linearRegressionSlope(weekly26Totals);

  // "Last commit date" approximation: last non-zero contribution day in the 52-week calendar.
  // Note: contributionCalendar counts all contributions, not commits-only.
  const lastActivityDate = (() => {
    const weeks = year.contributionCalendar.weeks ?? [];
    for (let wi = weeks.length - 1; wi >= 0; wi--) {
      const days = weeks[wi]?.contributionDays ?? [];
      for (let di = days.length - 1; di >= 0; di--) {
        const d = days[di];
        if ((d?.contributionCount ?? 0) > 0) return d.date;
      }
    }
    return null;
  })();

  const lastActivity = parseIsoDate(lastActivityDate);
  const daysSinceLast = lastActivity ? Math.max(0, daysBetween(now, lastActivity)) : null;

  const avgPerWeek = weekly26Totals.length
    ? weekly26Totals.reduce((a, b) => a + b, 0) / weekly26Totals.length
    : 0;
  const volatility = computeVolatilityIndex(weekly26Totals);

  const commitsByRepo = (year.commitContributionsByRepository ?? [])
    .map((r) => ({
      name: r.repository.nameWithOwner,
      count: r.contributions.totalCount ?? 0,
      repo: r.repository,
    }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  const totalCommitsAllRepos = commitsByRepo.reduce((acc, r) => acc + r.count, 0);

  const entropy = (() => {
    const n = commitsByRepo.length;
    if (n <= 1 || totalCommitsAllRepos === 0) return 0;
    const probs = commitsByRepo.map((r) => r.count / totalCommitsAllRepos);
    const h = -probs.reduce((acc, p) => acc + (p > 0 ? p * Math.log(p) : 0), 0);
    const hMax = Math.log(n);
    return clamp(h / hMax, 0, 1);
  })();

  function pct(count: number) {
    return totalCommitsAllRepos === 0 ? 0 : (count / totalCommitsAllRepos) * 100;
  }

  const top = commitsByRepo[0];
  const second = commitsByRepo[1];
  const third = commitsByRepo[2];

  const focusVeryHigh = top ? pct(top.count) : 0;
  const focusMedium = second ? pct(second.count) : 0;
  const focusLow = third ? pct(third.count) : 0;

  const topReposForMaintenance = commitsByRepo.slice(0, 3).map((r) => {
    const created = parseIsoDate(r.repo.createdAt);
    const pushed = parseIsoDate(r.repo.pushedAt);
    const repoAgeMonths = created ? monthsBetween(created, now) : null;
    const monthsActive = created && pushed ? Math.max(0, monthsBetween(created, pushed)) : null;
    const maintenanceRatio =
      repoAgeMonths && repoAgeMonths > 0 && monthsActive != null ? clamp(monthsActive / repoAgeMonths, 0, 1) : null;

    return {
      repo_name: r.repo.nameWithOwner,
      repo_created_date: created ? created.toISOString().slice(0, 10) : null,
      repo_age_months: repoAgeMonths,
      first_commit_date: created ? created.toISOString().slice(0, 10) : null,
      last_commit_date: pushed ? pushed.toISOString().slice(0, 10) : null,
      months_active: monthsActive,
      maintenance_ratio: maintenanceRatio != null ? round(maintenanceRatio, 2) : null,
      total_commits: r.count,
      is_fork: r.repo.isFork,
      is_archived: r.repo.isArchived,
      primary_language: r.repo.primaryLanguage?.name ?? null,
    };
  });

  // Collaboration from PR authored search
  const opened = authoredPRs.length;
  const merged = authoredPRs.filter((p) => !!p.mergedAt).length;
  const closedUnmerged = authoredPRs.filter((p) => !p.mergedAt && !!p.closedAt).length;
  const mergeRatio = opened ? merged / opened : 0;

  const mergeTimesDays = authoredPRs
    .filter((p) => p.mergedAt)
    .map((p) => {
      const created = parseIsoDate(p.createdAt);
      const mergedAt = parseIsoDate(p.mergedAt);
      if (!created || !mergedAt) return null;
      const days = (mergedAt.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
      return Number.isFinite(days) ? days : null;
    })
    .filter((d): d is number => typeof d === "number" && Number.isFinite(d))
    .sort((a, b) => a - b);

  const median = mergeTimesDays.length
    ? (() => {
        const mid = Math.floor(mergeTimesDays.length / 2);
        if (mergeTimesDays.length % 2 === 1) return mergeTimesDays[mid];
        return (mergeTimesDays[mid - 1] + mergeTimesDays[mid]) / 2;
      })()
    : null;
  const avg = mergeTimesDays.length
    ? mergeTimesDays.reduce((a, b) => a + b, 0) / mergeTimesDays.length
    : null;

  const fastest = mergeTimesDays.length ? mergeTimesDays[0] : null;
  const slowest = mergeTimesDays.length ? mergeTimesDays[mergeTimesDays.length - 1] : null;

  const repoSets = authoredPRs.reduce(
    (acc, p) => {
      const isInternal = p.repoOwnerLogin.toLowerCase() === devId.toLowerCase();
      (isInternal ? acc.internal : acc.external).add(p.repoNameWithOwner);
      return acc;
    },
    { internal: new Set<string>(), external: new Set<string>() },
  );

  return {
    dev_id: devId,
    activity: {
      last_commit_date: lastActivityDate,
      days_since_last_commit: daysSinceLast,
      active_weeks_26: countActiveWeeks(weeks26),
      active_weeks_52: countActiveWeeks(weeks52),
      total_commits_26_weeks: halfYear.totalCommitContributions ?? 0,
      total_commits_52_weeks: year.totalCommitContributions ?? 0,
      weekly_commit_counts_12_weeks: weekly12,
      average_commits_per_week: round(avgPerWeek, 2),
      commit_volatility_index: round(volatility, 2),
      activity_trend: {
        period_weeks: 26,
        slope: round(slope26, 2),
        classification: classifyTrend(slope26),
      },
    },
    maintenance: {
      top_repositories: topReposForMaintenance,
    },
    contribution_pattern: {
      total_repositories_contributed: commitsByRepo.length,
      total_commits_all_repos: totalCommitsAllRepos,
      top_repository: top
        ? {
            repo_name: top.name,
            commit_count: top.count,
            commit_percentage: round(pct(top.count), 2),
          }
        : null,
      second_repository: second
        ? {
            repo_name: second.name,
            commit_count: second.count,
            commit_percentage: round(pct(second.count), 2),
          }
        : null,
      third_repository: third
        ? {
            repo_name: third.name,
            commit_count: third.count,
            commit_percentage: round(pct(third.count), 2),
          }
        : null,
      repository_entropy_score: round(entropy, 2),
      contribution_distribution: {
        very_high_focus_percentage: round(focusVeryHigh, 2),
        medium_focus_percentage: round(focusMedium, 2),
        low_focus_percentage: round(focusLow, 2),
      },
    },
    collaboration: {
      total_pull_requests_opened: opened,
      total_pull_requests_merged: merged,
      total_pull_requests_closed_unmerged: closedUnmerged,
      merge_ratio: round(mergeRatio, 2),
      median_time_to_merge_days: median != null ? round(median, 1) : null,
      average_time_to_merge_days: avg != null ? round(avg, 1) : null,
      fastest_merge_days: fastest != null ? round(fastest, 1) : null,
      slowest_merge_days: slowest != null ? round(slowest, 1) : null,
      external_repositories_contributed_to: repoSets.external.size,
      internal_repositories_contributed_to: repoSets.internal.size,
    },
  };
}

