import { graphql } from "@octokit/graphql";

if (!process.env.GITHUB_TOKEN) {
  console.error("Error: Please set GITHUB_TOKEN environment variable.");
  process.exit(1);
}

const username = process.argv[2];
if (!username) {
  console.error("Usage: GITHUB_TOKEN=... node scripts/github-rich-profile-metrics.mjs <github_login>");
  process.exit(1);
}

const graphqlWithAuth = graphql.defaults({
  headers: { authorization: `token ${process.env.GITHUB_TOKEN}` },
});

// --- INTELLIGENT ROLE INFERENCE ENGINE ---
function determineRole(bio, skills) {
  const bioLower = (bio || "").toLowerCase();

  // 1. Direct match from GitHub Bio
  if (bioLower.match(/(machine learning|ml|ai|artificial intelligence|data scientist|deep learning|nlp|cv)/))
    return "AI/ML Engineer";
  if (bioLower.match(/(frontend|front-end|ui|ux|web developer|react|vue)/)) return "Frontend Developer";
  if (bioLower.match(/(backend|back-end|infrastructure|systems|database)/)) return "Backend Developer";
  if (bioLower.match(/(fullstack|full-stack|full stack)/)) return "Full Stack Developer";
  if (bioLower.match(/(mobile|ios|android|flutter|react native|swift)/)) return "Mobile Developer";
  if (bioLower.match(/(devops|sre|cloud|kubernetes|docker|platform)/)) return "DevOps/SRE Engineer";
  if (bioLower.match(/(security|crypto|blockchain|web3|smart contract)/)) return "Security/Web3 Engineer";

  // 2. Infer from most used languages (Skills)
  const mlLangs = ["Python", "Jupyter Notebook", "R", "Julia", "Cuda"];
  const frontLangs = ["JavaScript", "TypeScript", "HTML", "CSS", "Svelte", "Vue"];
  const backLangs = ["Go", "Rust", "Java", "C#", "C++", "C", "PHP", "Ruby", "Elixir"];
  const mobileLangs = ["Swift", "Kotlin", "Objective-C", "Dart"];
  const devopsLangs = ["HCL", "Shell", "Dockerfile", "Makefile", "Nix"];

  const scores = { ml: 0, front: 0, back: 0, mobile: 0, devops: 0 };

  skills.forEach((skill) => {
    if (mlLangs.includes(skill)) scores.ml++;
    if (frontLangs.includes(skill)) scores.front++;
    if (backLangs.includes(skill)) scores.back++;
    if (mobileLangs.includes(skill)) scores.mobile++;
    if (devopsLangs.includes(skill)) scores.devops++;
  });

  const maxScore = Math.max(scores.ml, scores.front, scores.back, scores.mobile, scores.devops);
  if (maxScore === 0) return "Software Engineer"; // Default fallback

  if (scores.ml === maxScore) return "AI/ML Engineer";
  if (scores.mobile === maxScore) return "Mobile Developer";
  if (scores.devops === maxScore) return "DevOps/SRE Engineer";

  // Strong frontend AND backend languages
  if (scores.front > 0 && scores.back > 0) return "Full Stack Developer";

  if (scores.front === maxScore) return "Frontend Developer";
  if (scores.back === maxScore) return "Backend Developer";

  return "Software Engineer";
}

// Helper: Calculate Trend Slope (Linear Regression)
function calcTrend(arr) {
  const n = arr.length;
  if (n < 2) return { slope: 0, classification: "stable" };
  let sumX = 0,
    sumY = 0,
    sumXY = 0,
    sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += arr[i];
    sumXY += i * arr[i];
    sumXX += i * i;
  }
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const classification = slope > 0.5 ? "increasing" : slope < -0.5 ? "decreasing" : "stable";
  return { slope: Number(slope.toFixed(2)), classification };
}

// Helper: Calculate Volatility (StdDev / Mean)
function calcVolatility(arr) {
  if (arr.length === 0) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  if (mean === 0) return 0;
  const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / arr.length;
  return Number((Math.sqrt(variance) / mean).toFixed(2));
}

// Main function
async function fetchRichProfile(login) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        login
        bio
        followers { totalCount }
        repositories(first: 30, ownerAffiliations: OWNER, orderBy: {field: PUSHED_AT, direction: DESC}) {
          nodes {
            name
            createdAt
            pushedAt
            isFork
            isArchived
            primaryLanguage { name }
            defaultBranchRef {
              target { ... on Commit { history(first: 1) { totalCount } } }
            }
          }
        }
        pullRequests(first: 100, orderBy: {field: CREATED_AT, direction: DESC}) {
          nodes {
            createdAt
            mergedAt
            closed
            state
            repository { name owner { login } }
          }
        }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalPullRequestReviewContributions
          totalRepositoriesWithContributedCommits
          commitContributionsByRepository(maxRepositories: 10) {
            repository { name }
            contributions { totalCount }
          }
          contributionCalendar {
            totalContributions
            weeks { contributionDays { date contributionCount } }
          }
        }
      }
    }
  `;

  const result = await graphqlWithAuth(query, { login });
  const user = result.user;

  // --- REPOSITORIES & MAINTENANCE ---
  const repos = user.repositories.nodes
    .map((repo) => {
      const total_commits = repo.defaultBranchRef?.target?.history?.totalCount || 0;
      const created = new Date(repo.createdAt);
      const pushed = repo.pushedAt ? new Date(repo.pushedAt) : created;
      const age_months = Math.floor((new Date() - created) / (1000 * 60 * 60 * 24 * 30));
      const active_months = Math.floor((pushed - created) / (1000 * 60 * 60 * 24 * 30));

      return {
        repo_name: `${user.login}/${repo.name}`,
        repo_created_date: created.toISOString().split("T")[0],
        repo_age_months: age_months,
        first_commit_date: created.toISOString().split("T")[0],
        last_commit_date: pushed.toISOString().split("T")[0],
        months_active: active_months,
        maintenance_ratio: age_months > 0 ? Number((active_months / age_months).toFixed(2)) : 0,
        total_commits,
        is_fork: repo.isFork,
        is_archived: repo.isArchived,
        primary_language: repo.primaryLanguage?.name || "Unknown",
      };
    })
    .filter((r) => !r.is_fork)
    .sort((a, b) => b.total_commits - a.total_commits);

  // Extract Top 5 Skills
  const skills = [...new Set(repos.map((r) => r.primary_language).filter((l) => l !== "Unknown"))].slice(0, 5);

  // Predict Job Role
  const inferredRole = determineRole(user.bio, skills);

  // --- ACTIVITY METRICS ---
  const weeks = user.contributionsCollection.contributionCalendar.weeks;
  const days = [];
  weeks.forEach((w) => w.contributionDays.forEach((d) => days.push(d)));

  let longest_streak = 0,
    current_streak = 0,
    active_days_last_year = 0;
  let last_commit_date = null;

  days.forEach((d) => {
    if (d.contributionCount > 0) {
      current_streak++;
      longest_streak = Math.max(longest_streak, current_streak);
      active_days_last_year++;
      last_commit_date = d.date;
    } else {
      current_streak = 0;
    }
  });

  const days_since_last_commit = last_commit_date
    ? Math.floor((new Date() - new Date(last_commit_date)) / (1000 * 60 * 60 * 24))
    : 0;

  const weeklyTotals = weeks.map((w) => w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0));
  const last12Weeks = weeks.slice(-12).map((w) => ({
    week_start: w.contributionDays[0].date,
    commits: w.contributionDays.reduce((sum, d) => sum + d.contributionCount, 0),
  }));
  const last26Weeks = weeklyTotals.slice(-26);
  const total_commits_26 = last26Weeks.reduce((a, b) => a + b, 0);
  const total_commits_52 = weeklyTotals.reduce((a, b) => a + b, 0);

  // --- CONTRIBUTION PATTERN ---
  const repoContribs = user.contributionsCollection.commitContributionsByRepository;
  let entropy = 0;
  const topRepos = [];

  repoContribs.forEach((r, idx) => {
    const count = r.contributions.totalCount;
    const p = total_commits_52 > 0 ? count / total_commits_52 : 0;
    if (p > 0) entropy -= p * Math.log2(p);
    if (idx < 3)
      topRepos.push({
        repo_name: r.repository.name,
        commit_count: count,
        commit_percentage: Number((p * 100).toFixed(2)),
      });
  });

  // --- COLLABORATION ---
  const prs = user.pullRequests.nodes;
  let mergedCount = 0,
    closedUnmergedCount = 0;
  const mergeTimes = [];
  const externalRepos = new Set();
  const internalRepos = new Set();

  prs.forEach((pr) => {
    if (pr.state === "MERGED") {
      mergedCount++;
      if (pr.mergedAt && pr.createdAt)
        mergeTimes.push((new Date(pr.mergedAt) - new Date(pr.createdAt)) / (1000 * 60 * 60 * 24));
    } else if (pr.state === "CLOSED") closedUnmergedCount++;

    const repoOwner = pr.repository?.owner?.login;
    if (repoOwner) {
      if (repoOwner === user.login) internalRepos.add(`${repoOwner}/${pr.repository.name}`);
      else externalRepos.add(`${repoOwner}/${pr.repository.name}`);
    }
  });

  mergeTimes.sort((a, b) => a - b);
  const median_time = mergeTimes.length ? mergeTimes[Math.floor(mergeTimes.length / 2)] : 0;
  const avg_time = mergeTimes.length ? mergeTimes.reduce((a, b) => a + b, 0) / mergeTimes.length : 0;

  // --- ASSEMBLY ---
  const developer = {
    dev_id: user.login,
    role: inferredRole,
    skills,
    consistency: Number(Math.min(1.0, active_days_last_year / 200).toFixed(2)),
    velocity: Number(Math.min(1.0, total_commits_52 / 800).toFixed(2)),
    breadth: Number(Math.min(1.0, skills.length / 5).toFixed(2)),
    depth: Number(Math.min(1.0, ((topRepos[0]?.commit_percentage || 0) / 100) * 1.5).toFixed(2)),
    community: Number(Math.min(1.0, user.followers.totalCount / 1000 + externalRepos.size / 10).toFixed(2)),

    activity: {
      last_commit_date,
      days_since_last_commit,
      active_weeks_26: last26Weeks.filter((c) => c > 0).length,
      active_weeks_52: weeklyTotals.filter((c) => c > 0).length,
      total_commits_26_weeks: total_commits_26,
      total_commits_52_weeks: total_commits_52,
      weekly_commit_counts_12_weeks: last12Weeks,
      average_commits_per_week: Number((total_commits_52 / 52).toFixed(2)),
      commit_volatility_index: calcVolatility(weeklyTotals.slice(-12)),
      activity_trend: { period_weeks: 26, ...calcTrend(last26Weeks) },
      longest_streak_days: longest_streak,
      active_days_last_year,
      year_total_contributions: user.contributionsCollection.contributionCalendar.totalContributions,
    },

    maintenance: { top_repositories: repos.slice(0, 3) },

    contribution_pattern: {
      total_repositories_contributed: user.contributionsCollection.totalRepositoriesWithContributedCommits,
      total_commits_all_repos: user.contributionsCollection.totalCommitContributions,
      top_repository: topRepos[0] ? { ...topRepos[0], repo_name: `${user.login}/${topRepos[0].repo_name}` } : null,
      second_repository: topRepos[1] ? { ...topRepos[1], repo_name: `${user.login}/${topRepos[1].repo_name}` } : null,
      third_repository: topRepos[2] ? { ...topRepos[2], repo_name: `${user.login}/${topRepos[2].repo_name}` } : null,
      repository_entropy_score: Number(entropy.toFixed(2)),
      contribution_distribution: {
        very_high_focus_percentage: topRepos[0]?.commit_percentage || 0,
        medium_focus_percentage: topRepos[1]?.commit_percentage || 0,
        low_focus_percentage: topRepos[2]?.commit_percentage || 0,
      },
      code_reviews_completed: user.contributionsCollection.totalPullRequestReviewContributions,
    },

    collaboration: {
      total_pull_requests_opened: prs.length,
      total_pull_requests_merged: mergedCount,
      total_pull_requests_closed_unmerged: closedUnmergedCount,
      merge_ratio: prs.length > 0 ? Number((mergedCount / prs.length).toFixed(2)) : 0,
      median_time_to_merge_days: Number(median_time.toFixed(1)),
      average_time_to_merge_days: Number(avg_time.toFixed(1)),
      fastest_merge_days: mergeTimes.length ? Number(mergeTimes[0].toFixed(1)) : 0,
      slowest_merge_days: mergeTimes.length ? Number(mergeTimes[mergeTimes.length - 1].toFixed(1)) : 0,
      external_repositories_contributed_to: externalRepos.size,
      internal_repositories_contributed_to: internalRepos.size,
      followers: user.followers.totalCount,
    },
  };

  return { developers: [developer] };
}

const richProfile = await fetchRichProfile(username);
console.log(JSON.stringify(richProfile, null, 2));

