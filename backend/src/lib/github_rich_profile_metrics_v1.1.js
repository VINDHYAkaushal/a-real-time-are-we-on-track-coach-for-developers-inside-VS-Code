import { Octokit } from "@octokit/rest";
import { graphql } from "@octokit/graphql";
import fs from "fs/promises";

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
if (!GITHUB_TOKEN) {
  console.error("Error: Please set GITHUB_TOKEN environment variable.");
  process.exit(1);
}

const octokit = new Octokit({ auth: GITHUB_TOKEN });
const graphqlWithAuth = graphql.defaults({
  headers: { authorization: `token ${GITHUB_TOKEN}` }
});

const LIMITS = Object.freeze({
  maxRepos: Number(process.env.MAX_REPOS || 40),
  maxPrs: Number(process.env.MAX_PRS || 80),
  maxIssues: Number(process.env.MAX_ISSUES || 80),
  maxReposForCommitAnalysis: Number(process.env.MAX_REPOS_COMMIT || 12),
  maxCommitsPerRepo: Number(process.env.MAX_COMMITS_PER_REPO || 10),
  maxCommitDetailsTotal: Number(process.env.MAX_COMMIT_DETAILS || 80),
  maxReposForDeepSignals: Number(process.env.MAX_REPOS_DEEP || 8),
  maxCodeFilesPerRepo: Number(process.env.MAX_CODE_FILES_PER_REPO || 24),
  maxDependencyFilesPerRepo: Number(process.env.MAX_DEP_FILES_PER_REPO || 16),
  maxIssuesForCommentSampling: Number(process.env.MAX_ISSUES_COMMENT_SAMPLE || 25),
  concurrentRequests: Number(process.env.MAX_CONCURRENCY || 4)
});

const LARGE_COMMIT_DELTA_THRESHOLD = 300;
const SMALL_COMMIT_DELTA_THRESHOLD = 40;
const LARGE_EXTERNAL_REPO_STARS = 500;

const CODE_EXTENSIONS = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".py", ".go", ".java", ".rb", ".php",
  ".rs", ".c", ".cc", ".cpp", ".h", ".hpp", ".cs", ".swift", ".kt"
]);

const DEPENDENCY_FILE_NAMES = [
  "package.json", "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
  "requirements.txt", "pyproject.toml", "pipfile", "poetry.lock",
  "go.mod", "go.sum", "cargo.toml", "cargo.lock", "pom.xml",
  "build.gradle", "build.gradle.kts", "composer.json", "composer.lock",
  "gemfile", "gemfile.lock", "podfile", "podfile.lock"
];

const LINT_FILE_HINTS = [
  ".eslintrc", "eslint.config", ".prettierrc", "prettier.config",
  "ruff.toml", ".flake8", "pyproject.toml", ".pylintrc", "stylelint.config",
  ".editorconfig"
];

function round(value, digits = 2) {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(digits));
}

function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function safeDiv(numerator, denominator, fallback = 0) {
  if (!denominator) return fallback;
  return numerator / denominator;
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function stdDev(values) {
  if (!values.length) return 0;
  const mean = average(values);
  const variance = average(values.map(value => (value - mean) ** 2));
  return Math.sqrt(variance);
}

function calcTrend(values) {
  const n = values.length;
  if (n < 2) return { slope: 0, classification: "stable" };
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += i;
    sumY += values[i];
    sumXX += i * i;
    sumXY += i * values[i];
  }
  const denominator = n * sumXX - sumX * sumX;
  if (!denominator) return { slope: 0, classification: "stable" };
  const slope = (n * sumXY - sumX * sumY) / denominator;
  const classification = slope > 0.5 ? "increasing" : slope < -0.5 ? "decreasing" : "stable";
  return { slope: round(slope, 3), classification };
}

function calcVolatility(values) {
  if (!values.length) return 0;
  const mean = average(values);
  if (!mean) return 0;
  return round(stdDev(values) / mean, 3);
}

function normalizedEntropy(counts) {
  const positives = counts.filter(value => value > 0);
  if (!positives.length) return 0;
  const total = positives.reduce((sum, value) => sum + value, 0);
  let entropy = 0;
  for (const value of positives) {
    const probability = value / total;
    entropy -= probability * Math.log2(probability);
  }
  const maxEntropy = Math.log2(positives.length) || 1;
  return round(entropy / maxEntropy, 3);
}

function parseOwnerRepo(nameWithOwner) {
  const [owner, repo] = (nameWithOwner || "").split("/");
  return { owner, repo };
}

function extensionFromPath(filePath) {
  const segments = (filePath || "").toLowerCase().split("/");
  const fileName = segments[segments.length - 1] || "";
  const dot = fileName.lastIndexOf(".");
  if (dot < 0) return "no_extension";
  return fileName.slice(dot);
}

function classifyCommitSize(totalDelta) {
  if (totalDelta <= SMALL_COMMIT_DELTA_THRESHOLD) return "small";
  if (totalDelta <= LARGE_COMMIT_DELTA_THRESHOLD) return "medium";
  return "large";
}

function scoreRange(value, min, max) {
  if (max <= min) return 0;
  return clamp((value - min) / (max - min));
}

function inverseScoreRange(value, min, max) {
  return 1 - scoreRange(value, min, max);
}

function toTimeBucket(hour) {
  if (hour < 6) return "late_night";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function dominantKey(histogram) {
  const entries = Object.entries(histogram || {});
  if (!entries.length) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}

function hoursBetween(startIso, endIso) {
  if (!startIso || !endIso) return null;
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms)) return null;
  return round(ms / (1000 * 60 * 60), 2);
}

function daysBetween(startIso, endIso) {
  const hours = hoursBetween(startIso, endIso);
  return hours === null ? null : round(hours / 24, 2);
}

function classifyIssueType(labels, title = "", body = "") {
  const loweredLabels = (labels || []).map(label => label.toLowerCase());
  const joinedText = `${title} ${body}`.toLowerCase();
  const hasAny = (keywords) => keywords.some(word => loweredLabels.some(label => label.includes(word)) || joinedText.includes(word));

  if (hasAny(["bug", "defect", "fix"])) return "bug";
  if (hasAny(["feature", "enhancement", "proposal"])) return "feature";
  if (hasAny(["refactor", "tech debt", "cleanup"])) return "refactor";
  if (hasAny(["docs", "documentation"])) return "documentation";
  if (hasAny(["test", "qa"])) return "test";
  if (hasAny(["perf", "performance"])) return "performance";
  return "other";
}

function parseLastPageFromLink(linkHeader) {
  if (!linkHeader) return null;
  const match = linkHeader.match(/[?&]page=(\d+)>; rel="last"/);
  return match ? Number(match[1]) : null;
}

function addHistogramValue(histogram, key, value = 1) {
  if (!key) return;
  histogram[key] = (histogram[key] || 0) + value;
}

function normalizeLabel(label) {
  return label
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function isDependencyFile(path) {
  const lower = (path || "").toLowerCase();
  return DEPENDENCY_FILE_NAMES.some(name => lower.endsWith(name));
}

function isTestPath(path) {
  return /(^|\/)(__tests__|tests?|spec)(\/|$)/i.test(path || "");
}

function isCiPath(path) {
  const lower = (path || "").toLowerCase();
  return lower.startsWith(".github/workflows/") || lower === ".github/workflows" || lower === ".gitlab-ci.yml";
}

function isLintPath(path) {
  const lower = (path || "").toLowerCase();
  return LINT_FILE_HINTS.some(hint => lower.includes(hint.toLowerCase()));
}

function isCodePath(path) {
  return CODE_EXTENSIONS.has(extensionFromPath(path));
}

function decodeBase64ToText(encoded) {
  if (!encoded) return "";
  return Buffer.from(encoded, "base64").toString("utf8");
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  const workerCount = Math.max(1, Math.min(concurrency, items.length));
  let currentIndex = 0;
  async function worker() {
    while (currentIndex < items.length) {
      const index = currentIndex;
      currentIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: workerCount }, worker));
  return results;
}

function analyzeCodeText(text) {
  const lines = (text || "").split(/\r?\n/);
  let codeLines = 0;
  let commentLines = 0;
  let decisionTokens = 0;
  let functionStarts = 0;
  let inBlockComment = false;

  for (const rawLine of lines) {
    const line = rawLine || "";
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (inBlockComment) {
      commentLines += 1;
      if (trimmed.includes("*/")) inBlockComment = false;
      continue;
    }

    if (trimmed.startsWith("/*")) {
      commentLines += 1;
      if (!trimmed.includes("*/")) inBlockComment = true;
      continue;
    }

    if (
      trimmed.startsWith("//") ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("*") ||
      trimmed.startsWith("--")
    ) {
      commentLines += 1;
      continue;
    }

    codeLines += 1;

    const functionLike = /\b(function|def|func)\b|=>\s*\{|^[\w$]+\s*\([^)]*\)\s*\{/;
    if (functionLike.test(trimmed)) functionStarts += 1;

    const decisions = trimmed.match(/\b(if|for|while|case|catch|switch|elif|except)\b|&&|\|\|/g);
    if (decisions) decisionTokens += decisions.length;
  }

  return { codeLines, commentLines, decisionTokens, functionStarts };
}

function isPinnedVersion(version) {
  const raw = (version || "").trim();
  return /^(\d+\.){2}\d+(-[\w.-]+)?$/.test(raw) || /^==\s*(\d+\.){2}\d+/.test(raw);
}

function parseDependencyFile(path, text) {
  const lowerPath = (path || "").toLowerCase();
  let packageCount = 0;
  let pinnedCount = 0;

  if (lowerPath.endsWith("package.json")) {
    try {
      const parsed = JSON.parse(text);
      const buckets = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
      for (const bucket of buckets) {
        const entries = Object.entries(parsed[bucket] || {});
        packageCount += entries.length;
        for (const [, version] of entries) {
          if (isPinnedVersion(String(version))) pinnedCount += 1;
        }
      }
    } catch {
      return { packageCount: 0, pinnedCount: 0 };
    }
    return { packageCount, pinnedCount };
  }

  if (lowerPath.endsWith("requirements.txt")) {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith("#"));
    packageCount = lines.length;
    pinnedCount = lines.filter(line => line.includes("==")).length;
    return { packageCount, pinnedCount };
  }

  if (lowerPath.endsWith("go.mod")) {
    const matches = text.match(/^\s*require\s+[\w./-]+/gm) || [];
    packageCount = matches.length;
    return { packageCount, pinnedCount: packageCount };
  }

  if (lowerPath.endsWith("cargo.toml")) {
    const depBlock = text.match(/\[dependencies\][\s\S]*?(?:\n\[|$)/i)?.[0] || "";
    const lines = depBlock.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith("[") && !line.startsWith("#"));
    packageCount = lines.length;
    pinnedCount = lines.filter(line => /\d+\.\d+\.\d+/.test(line)).length;
    return { packageCount, pinnedCount };
  }

  if (lowerPath.endsWith("pom.xml")) {
    const matches = text.match(/<dependency>/g) || [];
    packageCount = matches.length;
    return { packageCount, pinnedCount: 0 };
  }

  if (lowerPath.endsWith("pyproject.toml")) {
    const depLines = text.match(/^\s*[A-Za-z0-9_.-]+\s*=\s*["'][^"']+["']/gm) || [];
    packageCount = depLines.length;
    pinnedCount = depLines.filter(line => /\d+\.\d+\.\d+/.test(line)).length;
    return { packageCount, pinnedCount };
  }

  return { packageCount: 0, pinnedCount: 0 };
}

async function fetchBlobText(owner, repo, sha, warnings) {
  try {
    const blob = await octokit.git.getBlob({ owner, repo, file_sha: sha });
    return decodeBase64ToText(blob.data.content || "");
  } catch (error) {
    warnings.push(`Blob fetch failed for ${owner}/${repo}:${sha.slice(0, 7)} (${error.status || "n/a"})`);
    return "";
  }
}

async function fetchContributorCount(owner, repo, warnings) {
  try {
    const response = await octokit.repos.listContributors({
      owner,
      repo,
      per_page: 1,
      anon: "true"
    });
    const lastPage = parseLastPageFromLink(response.headers.link);
    if (lastPage) return lastPage;
    return response.data.length;
  } catch (error) {
    warnings.push(`Contributors unavailable for ${owner}/${repo} (${error.status || "n/a"})`);
    return null;
  }
}

async function fetchRepositoryDeepSignals(repoNode, warnings) {
  const repoNameWithOwner = repoNode.nameWithOwner;
  const { owner, repo } = parseOwnerRepo(repoNameWithOwner);
  const defaultBranchSha = repoNode.defaultBranchRef?.target?.oid;
  if (!owner || !repo || !defaultBranchSha) {
    return {
      repo_name: repoNameWithOwner,
      contributor_count: null,
      dependency_files_present: [],
      test_directories_present: false,
      ci_config_presence: false,
      lint_config_presence: false,
      average_function_length_proxy: null,
      cyclomatic_complexity_proxy: null,
      test_coverage_proxy: null,
      comment_to_code_ratio: null,
      dependency_graph_depth_proxy: null,
      number_external_packages: 0,
      dependency_version_pin_ratio: null,
      tree_truncated: null
    };
  }

  const contributorCount = await fetchContributorCount(owner, repo, warnings);

  let treeEntries = [];
  let treeTruncated = null;
  try {
    const treeResponse = await octokit.git.getTree({
      owner,
      repo,
      tree_sha: defaultBranchSha,
      recursive: "1"
    });
    treeEntries = treeResponse.data.tree || [];
    treeTruncated = Boolean(treeResponse.data.truncated);
  } catch (error) {
    warnings.push(`Tree fetch failed for ${repoNameWithOwner} (${error.status || "n/a"})`);
    return {
      repo_name: repoNameWithOwner,
      contributor_count: contributorCount,
      dependency_files_present: [],
      test_directories_present: false,
      ci_config_presence: false,
      lint_config_presence: false,
      average_function_length_proxy: null,
      cyclomatic_complexity_proxy: null,
      test_coverage_proxy: null,
      comment_to_code_ratio: null,
      dependency_graph_depth_proxy: null,
      number_external_packages: 0,
      dependency_version_pin_ratio: null,
      tree_truncated: treeTruncated
    };
  }

  const paths = treeEntries.map(entry => entry.path || "");
  const dependencyEntries = treeEntries.filter(entry => entry.type === "blob" && isDependencyFile(entry.path));
  const codeEntries = treeEntries
    .filter(entry => entry.type === "blob" && isCodePath(entry.path) && (entry.size || 0) <= 250000)
    .sort((a, b) => (b.size || 0) - (a.size || 0));

  const dependencyFilesPresent = dependencyEntries.map(entry => entry.path).slice(0, 100);
  const testDirectoriesPresent = paths.some(path => isTestPath(path));
  const ciConfigPresence = paths.some(path => isCiPath(path));
  const lintConfigPresence = paths.some(path => isLintPath(path));
  const testFileCount = paths.filter(path => isTestPath(path) && isCodePath(path)).length;
  const sourceFileCount = paths.filter(path => isCodePath(path) && !isTestPath(path)).length;

  const dependencySample = dependencyEntries.slice(0, LIMITS.maxDependencyFilesPerRepo);
  const dependencyInfos = await mapWithConcurrency(
    dependencySample,
    LIMITS.concurrentRequests,
    async (entry) => {
      const text = await fetchBlobText(owner, repo, entry.sha, warnings);
      return parseDependencyFile(entry.path, text);
    }
  );

  const totalPackages = dependencyInfos.reduce((sum, info) => sum + (info?.packageCount || 0), 0);
  const totalPinnedPackages = dependencyInfos.reduce((sum, info) => sum + (info?.pinnedCount || 0), 0);
  const dependencyVersionPinRatio = totalPackages > 0 ? round(totalPinnedPackages / totalPackages, 3) : null;

  const codeSample = codeEntries.slice(0, LIMITS.maxCodeFilesPerRepo);
  const codeMetrics = await mapWithConcurrency(
    codeSample,
    LIMITS.concurrentRequests,
    async (entry) => {
      const text = await fetchBlobText(owner, repo, entry.sha, warnings);
      return analyzeCodeText(text);
    }
  );

  const totals = codeMetrics.reduce((acc, metric) => {
    acc.codeLines += metric?.codeLines || 0;
    acc.commentLines += metric?.commentLines || 0;
    acc.decisionTokens += metric?.decisionTokens || 0;
    acc.functionStarts += metric?.functionStarts || 0;
    return acc;
  }, { codeLines: 0, commentLines: 0, decisionTokens: 0, functionStarts: 0 });

  const averageFunctionLengthProxy = totals.functionStarts > 0
    ? round(totals.codeLines / totals.functionStarts, 2)
    : null;
  const cyclomaticComplexityProxy = totals.functionStarts > 0
    ? round(totals.decisionTokens / totals.functionStarts, 2)
    : null;
  const commentToCodeRatio = totals.codeLines > 0
    ? round(totals.commentLines / totals.codeLines, 3)
    : null;
  const testCoverageProxy = sourceFileCount > 0
    ? round(testFileCount / sourceFileCount, 3)
    : null;

  const dependencyGraphDepthProxy = dependencyEntries.length
    ? Math.max(...dependencyEntries.map(entry => (entry.path || "").split("/").length))
    : null;

  return {
    repo_name: repoNameWithOwner,
    contributor_count: contributorCount,
    dependency_files_present: dependencyFilesPresent,
    test_directories_present: testDirectoriesPresent,
    ci_config_presence: ciConfigPresence,
    lint_config_presence: lintConfigPresence,
    average_function_length_proxy: averageFunctionLengthProxy,
    cyclomatic_complexity_proxy: cyclomaticComplexityProxy,
    test_coverage_proxy: testCoverageProxy,
    comment_to_code_ratio: commentToCodeRatio,
    dependency_graph_depth_proxy: dependencyGraphDepthProxy,
    number_external_packages: totalPackages,
    dependency_version_pin_ratio: dependencyVersionPinRatio,
    tree_truncated: treeTruncated
  };
}

async function collectCommitSignals(nonForkRepos, username, warnings) {
  const commitRecords = [];
  const fileTypeHistogram = {};
  const branchHistogram = {};
  const seenShas = new Set();

  for (const repoNode of nonForkRepos.slice(0, LIMITS.maxReposForCommitAnalysis)) {
    if (commitRecords.length >= LIMITS.maxCommitDetailsTotal) break;
    const { owner, repo } = parseOwnerRepo(repoNode.nameWithOwner);
    if (!owner || !repo) continue;

    let commits = [];
    try {
      const listResp = await octokit.repos.listCommits({
        owner,
        repo,
        author: username,
        per_page: LIMITS.maxCommitsPerRepo
      });
      commits = listResp.data || [];
    } catch (error) {
      warnings.push(`Commit list unavailable for ${repoNode.nameWithOwner} (${error.status || "n/a"})`);
      continue;
    }

    for (const commitSummary of commits) {
      if (commitRecords.length >= LIMITS.maxCommitDetailsTotal) break;
      if (!commitSummary.sha || seenShas.has(commitSummary.sha)) continue;
      seenShas.add(commitSummary.sha);
      try {
        const commitResp = await octokit.repos.getCommit({
          owner,
          repo,
          ref: commitSummary.sha
        });
        const commit = commitResp.data;
        const additions = commit.stats?.additions || 0;
        const deletions = commit.stats?.deletions || 0;
        const totalDelta = commit.stats?.total || additions + deletions;
        const filesChanged = (commit.files || []).length;
        const fileTypesChanged = [...new Set((commit.files || []).map(file => extensionFromPath(file.filename)))];
        for (const fileType of fileTypesChanged) addHistogramValue(fileTypeHistogram, fileType);

        const message = commit.commit?.message || "";
        const authorName = commit.commit?.author?.name || "";
        const committerName = commit.commit?.committer?.name || "";
        const authorEmail = commit.commit?.author?.email || "";
        const committerEmail = commit.commit?.committer?.email || "";
        const authorVsCommitterDifferent = authorName !== committerName || authorEmail !== committerEmail;

        const isMergeCommit = (commit.parents || []).length > 1;
        const coAuthored = /co-authored-by:/i.test(message);
        const signedCommit = Boolean(commit.commit?.verification?.verified);
        const timestamp = commit.commit?.committer?.date || commit.commit?.author?.date || null;
        const branchName = repoNode.defaultBranchRef?.name || null;
        addHistogramValue(branchHistogram, branchName || "unknown");

        commitRecords.push({
          sha: commit.sha,
          repository: repoNode.nameWithOwner,
          commit_timestamp: timestamp,
          commit_message_text: message,
          lines_added: additions,
          lines_deleted: deletions,
          files_changed: filesChanged,
          file_types_changed: fileTypesChanged,
          branch_name: branchName,
          commit_size_class: classifyCommitSize(totalDelta),
          commit_total_delta: totalDelta,
          author_vs_committer_distinct: authorVsCommitterDifferent,
          merge_commit: isMergeCommit,
          co_authored_commit: coAuthored,
          signed_commit_gpg_verified: signedCommit,
          commit_destination: "default_branch_sample"
        });
      } catch (error) {
        warnings.push(`Commit details unavailable ${repoNode.nameWithOwner}@${commitSummary.sha.slice(0, 7)} (${error.status || "n/a"})`);
      }
    }
  }

  const timestamps = commitRecords.map(record => record.commit_timestamp).filter(Boolean).map(value => new Date(value).getTime()).sort((a, b) => a - b);
  const spanDays = timestamps.length >= 2 ? Math.max(1, (timestamps[timestamps.length - 1] - timestamps[0]) / (1000 * 60 * 60 * 24)) : 1;
  const spanWeeks = Math.max(1, spanDays / 7);
  const additions = commitRecords.reduce((sum, record) => sum + record.lines_added, 0);
  const deletions = commitRecords.reduce((sum, record) => sum + record.lines_deleted, 0);
  const filesChangedTotal = commitRecords.reduce((sum, record) => sum + record.files_changed, 0);
  const mergeCount = commitRecords.filter(record => record.merge_commit).length;
  const coAuthoredCount = commitRecords.filter(record => record.co_authored_commit).length;
  const signedCount = commitRecords.filter(record => record.signed_commit_gpg_verified).length;
  const distinctAuthorCommitterCount = commitRecords.filter(record => record.author_vs_committer_distinct).length;
  const largeCommitCount = commitRecords.filter(record => record.commit_size_class === "large").length;
  const smallCommitCount = commitRecords.filter(record => record.commit_size_class === "small").length;

  const dailyCounts = {};
  const hourHistogram = {};
  for (const record of commitRecords) {
    if (!record.commit_timestamp) continue;
    const date = new Date(record.commit_timestamp);
    const dayKey = date.toISOString().slice(0, 10);
    const hourBucket = toTimeBucket(date.getUTCHours());
    addHistogramValue(dailyCounts, dayKey);
    addHistogramValue(hourHistogram, hourBucket);
  }
  const dailySeries = Object.values(dailyCounts);

  return {
    commit_samples: commitRecords,
    aggregates: {
      commit_timestamp_first: timestamps.length ? new Date(timestamps[0]).toISOString() : null,
      commit_timestamp_last: timestamps.length ? new Date(timestamps[timestamps.length - 1]).toISOString() : null,
      commit_frequency_per_week: round(safeDiv(commitRecords.length, spanWeeks)),
      commit_frequency_per_day: round(safeDiv(commitRecords.length, spanDays)),
      lines_added_total: additions,
      lines_deleted_total: deletions,
      files_changed_total: filesChangedTotal,
      file_types_changed_histogram: fileTypeHistogram,
      branch_name_histogram: branchHistogram,
      commit_size_distribution: {
        small: smallCommitCount,
        medium: commitRecords.filter(record => record.commit_size_class === "medium").length,
        large: largeCommitCount
      },
      author_vs_committer_distinction_count: distinctAuthorCommitterCount,
      merge_commit_count: mergeCount,
      regular_commit_count: commitRecords.length - mergeCount,
      co_authored_commit_count: coAuthoredCount,
      signed_commit_count: signedCount,
      commit_to_default_branch_vs_feature_branch: {
        default_branch_sampled_commits: commitRecords.length,
        feature_branch_commits_observed: null
      },
      commit_message_text_samples: commitRecords.slice(0, 30).map(record => ({
        sha: record.sha,
        repository: record.repository,
        message: record.commit_message_text
      })),
      time_of_day_distribution_from_commit_timestamps: hourHistogram,
      commit_burstiness_coefficient: calcVolatility(dailySeries),
      sample_span_days: round(spanDays, 2)
    }
  };
}

function summarizeStatusChecks(statusCheckRollup) {
  if (!statusCheckRollup) {
    return {
      ci_overall_state: null,
      total_checks: 0,
      passed_checks: 0,
      failed_checks: 0,
      pending_checks: 0
    };
  }

  let passed = 0;
  let failed = 0;
  let pending = 0;
  for (const node of statusCheckRollup.contexts?.nodes || []) {
    if (!node) continue;
    if (node.__typename === "CheckRun") {
      const conclusion = node.conclusion || node.status || "PENDING";
      if (["FAILURE", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE", "STALE"].includes(conclusion)) failed += 1;
      else if (["SUCCESS", "NEUTRAL", "SKIPPED"].includes(conclusion)) passed += 1;
      else pending += 1;
    } else if (node.__typename === "StatusContext") {
      if (["FAILURE", "ERROR"].includes(node.state)) failed += 1;
      else if (node.state === "SUCCESS") passed += 1;
      else pending += 1;
    }
  }

  return {
    ci_overall_state: statusCheckRollup.state || null,
    total_checks: (statusCheckRollup.contexts?.totalCount || 0),
    passed_checks: passed,
    failed_checks: failed,
    pending_checks: pending
  };
}

async function collectIssueResponseSignals(issueNodes, username, warnings) {
  let sampledIssues = 0;
  let issuesWithExternalResponses = 0;
  let totalExternalComments = 0;

  for (const issue of issueNodes.slice(0, LIMITS.maxIssuesForCommentSampling)) {
    const nameWithOwner = issue.repository?.nameWithOwner;
    if (!nameWithOwner || (issue.comments?.totalCount || 0) === 0) continue;
    const { owner, repo } = parseOwnerRepo(nameWithOwner);
    if (!owner || !repo) continue;
    sampledIssues += 1;
    try {
      const response = await octokit.issues.listComments({
        owner,
        repo,
        issue_number: issue.number,
        per_page: 100
      });
      const externalCount = response.data.filter(comment => comment.user?.login && comment.user.login !== username).length;
      if (externalCount > 0) issuesWithExternalResponses += 1;
      totalExternalComments += externalCount;
    } catch (error) {
      warnings.push(`Issue comment sampling failed for ${nameWithOwner}#${issue.number} (${error.status || "n/a"})`);
    }
  }

  return {
    sampled_issues_for_response_signal: sampledIssues,
    issues_with_responses_from_others: issuesWithExternalResponses,
    issue_responses_from_others_comment_count: totalExternalComments,
    issue_external_response_rate: sampledIssues > 0 ? round(issuesWithExternalResponses / sampledIssues, 3) : null
  };
}

function computeCalendarSignals(calendarWeeks) {
  const days = [];
  for (const week of calendarWeeks || []) {
    for (const day of week.contributionDays || []) days.push(day);
  }

  const weeklyTotals = (calendarWeeks || []).map(week => (week.contributionDays || []).reduce((sum, day) => sum + (day.contributionCount || 0), 0));
  const dailyCounts = days.map(day => day.contributionCount || 0);
  const monthlyTotals = {};
  const dayOfWeekDistribution = { sunday: 0, monday: 0, tuesday: 0, wednesday: 0, thursday: 0, friday: 0, saturday: 0 };
  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

  let longestStreak = 0;
  let currentStreak = 0;
  let activeDaysLastYear = 0;
  let lastActiveDate = null;
  let currentDormancy = 0;
  const dormancyPeriods = [];

  for (const day of days) {
    const count = day.contributionCount || 0;
    const dayIndex = new Date(day.date).getUTCDay();
    addHistogramValue(dayOfWeekDistribution, dayNames[dayIndex], count);
    const monthKey = day.date.slice(0, 7);
    addHistogramValue(monthlyTotals, monthKey, count);

    if (count > 0) {
      activeDaysLastYear += 1;
      currentStreak += 1;
      longestStreak = Math.max(longestStreak, currentStreak);
      lastActiveDate = day.date;
      if (currentDormancy > 0) {
        dormancyPeriods.push(currentDormancy);
        currentDormancy = 0;
      }
    } else {
      currentStreak = 0;
      currentDormancy += 1;
    }
  }
  if (currentDormancy > 0) dormancyPeriods.push(currentDormancy);

  const weeklyMean = average(weeklyTotals);
  const weeklyStd = stdDev(weeklyTotals);
  const burstThreshold = weeklyMean + weeklyStd;
  let burstClusters = 0;
  let inBurst = false;
  for (const weeklyCount of weeklyTotals) {
    if (weeklyCount > burstThreshold) {
      if (!inBurst) burstClusters += 1;
      inBurst = true;
    } else {
      inBurst = false;
    }
  }

  const monthValues = Object.values(monthlyTotals);
  const seasonalSpikeFactor = monthValues.length ? safeDiv(Math.max(...monthValues), average(monthValues), 0) : 0;

  return {
    days,
    weekly_totals: weeklyTotals,
    daily_counts: dailyCounts,
    longest_streak_days: longestStreak,
    active_days_last_year: activeDaysLastYear,
    last_active_date: lastActiveDate,
    day_of_week_distribution: dayOfWeekDistribution,
    weekend_activity_ratio: round(
      safeDiv(
        dayOfWeekDistribution.saturday + dayOfWeekDistribution.sunday,
        Object.values(dayOfWeekDistribution).reduce((sum, value) => sum + value, 0),
        0
      ),
      3
    ),
    dormancy_periods: {
      count: dormancyPeriods.length,
      max_days: dormancyPeriods.length ? Math.max(...dormancyPeriods) : 0,
      average_days: round(average(dormancyPeriods), 2),
      periods_over_14_days: dormancyPeriods.filter(value => value >= 14).length
    },
    burst_activity_clusters: burstClusters,
    seasonal_spikes: {
      monthly_totals: monthlyTotals,
      seasonal_spike_factor: round(seasonalSpikeFactor, 3)
    },
    activity_variance_coefficient: calcVolatility(weeklyTotals),
    burstiness_coefficient: calcVolatility(dailyCounts),
    long_term_momentum_slope: calcTrend(weeklyTotals.slice(-26)).slope
  };
}

function deriveWorkRhythmSignature(timeHistogram, weekendRatio, seasonalSpikeFactor) {
  const dominant = dominantKey(timeHistogram) || "unknown";
  if (dominant === "late_night") return "Late-Night Operator";
  if (seasonalSpikeFactor > 1.8) return "Seasonal Coder";
  if (weekendRatio > 0.35) return "Burst Hacker";
  return "Steady Builder";
}

function deriveConsistencyAxis(activityPatternSignals) {
  const temporalStabilityIndex = round(clamp(1 - (activityPatternSignals.activity_variance_coefficient / 2)));
  const burstinessCoefficient = activityPatternSignals.burstiness_coefficient || 0;
  const momentumSlope = activityPatternSignals.long_term_momentum_slope || 0;
  const recoveryTimeDays = activityPatternSignals.dormancy_periods?.average_days || 0;
  const habitPersistenceScore = round(clamp((activityPatternSignals.active_days_last_year || 0) / 365));
  const workRhythmSignature = deriveWorkRhythmSignature(
    activityPatternSignals.time_of_day_distribution || {},
    activityPatternSignals.weekend_activity_ratio || 0,
    activityPatternSignals.seasonal_spikes?.seasonal_spike_factor || 0
  );

  let interpretation = "Steady Builder";
  if (workRhythmSignature === "Late-Night Operator") interpretation = "Late-Night Operator";
  else if (burstinessCoefficient > 1.1) interpretation = "Burst Hacker";
  else if ((activityPatternSignals.seasonal_spikes?.seasonal_spike_factor || 0) > 1.8) interpretation = "Seasonal Coder";

  const score = round(average([
    temporalStabilityIndex,
    clamp(1 - burstinessCoefficient / 2),
    scoreRange(momentumSlope, -1.5, 1.5),
    inverseScoreRange(recoveryTimeDays, 3, 35),
    habitPersistenceScore
  ]));

  return {
    score,
    behavioral_interpretation: interpretation,
    derived_metrics: {
      temporal_stability_index: temporalStabilityIndex,
      burstiness_coefficient: round(burstinessCoefficient, 3),
      long_term_momentum_slope: round(momentumSlope, 3),
      recovery_time_after_inactivity_days: round(recoveryTimeDays, 2),
      habit_persistence_score: habitPersistenceScore,
      work_rhythm_signature: workRhythmSignature
    }
  };
}

function deriveVelocityAxis(commitSignals, prSignals, issueSignals, activityPatternSignals, structuralSignals) {
  const commitsPerWeek = commitSignals.aggregates?.commit_frequency_per_week || 0;
  const locPerWeek = structuralSignals.code_churn_rate_loc_per_week || 0;
  const medianMergeDays = prSignals.aggregates?.median_time_to_merge_days || 0;
  const mergedPerMonth = prSignals.aggregates?.merged_prs_per_month || 0;
  const issueCloseDays = issueSignals.aggregates?.median_time_to_close_days || 0;
  const closedIssuesPerMonth = issueSignals.aggregates?.closed_issues_per_month || 0;

  const executionSpeedIndex = round(average([
    scoreRange(commitsPerWeek, 1, 25),
    scoreRange(locPerWeek, 100, 5000)
  ]));
  const mergeLatencyScore = round(inverseScoreRange(medianMergeDays, 1, 21));
  const deliveryThroughputScore = round(average([
    scoreRange(mergedPerMonth, 0.5, 16),
    scoreRange(closedIssuesPerMonth, 0.5, 16)
  ]));
  const responseVelocity = round(inverseScoreRange(issueCloseDays, 1, 45));
  const iterationCadenceScore = round(clamp(1 - (activityPatternSignals.activity_variance_coefficient || 0) / 2));

  let interpretation = "Deliberate Architect";
  if (executionSpeedIndex > 0.7 && deliveryThroughputScore > 0.6) interpretation = "High Throughput Builder";
  else if (responseVelocity > 0.6 && deliveryThroughputScore < 0.5) interpretation = "Reactive Operator";

  return {
    score: round(average([
      executionSpeedIndex,
      mergeLatencyScore,
      deliveryThroughputScore,
      responseVelocity,
      iterationCadenceScore
    ])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      execution_speed_index: executionSpeedIndex,
      merge_latency_score: mergeLatencyScore,
      delivery_throughput_score: deliveryThroughputScore,
      response_velocity: responseVelocity,
      iteration_cadence_score: iterationCadenceScore
    }
  };
}

function deriveDepthAxis(repositorySignals, structuralSignals, contributionPattern) {
  const avgRepoSizeKb = repositorySignals.aggregates?.average_repo_size_kb || 0;
  const ciRatio = repositorySignals.aggregates?.ci_config_presence_ratio || 0;
  const testRatio = repositorySignals.aggregates?.test_directories_presence_ratio || 0;
  const refactorDensity = structuralSignals.refactor_density || 0;
  const commentRatio = structuralSignals.comment_to_code_ratio_proxy || 0;
  const complexity = structuralSignals.cyclomatic_complexity_proxy || 0;
  const topRepoConcentration = contributionPattern.top_repository_commit_share || 0;

  const systemsDepthScore = round(average([
    scoreRange(avgRepoSizeKb, 100, 60000),
    scoreRange(topRepoConcentration, 0.15, 0.8)
  ]));
  const architectureInvestmentIndex = round(average([
    ciRatio,
    testRatio,
    scoreRange(refactorDensity, 0.2, 1.5)
  ]));
  const refactorIntensity = round(clamp(refactorDensity / 1.5));
  const structuralDisciplineScore = round(average([
    scoreRange(commentRatio, 0.03, 0.35),
    repositorySignals.aggregates?.dependency_file_presence_ratio || 0,
    repositorySignals.aggregates?.lint_config_presence_ratio || 0
  ]));
  const complexityHandlingIndex = round(scoreRange(complexity, 1.5, 8));

  let interpretation = "Surface Explorer";
  if (systemsDepthScore > 0.65) interpretation = "Systems Builder";
  else if (refactorIntensity > 0.55) interpretation = "Refactor-Oriented Developer";

  return {
    score: round(average([
      systemsDepthScore,
      architectureInvestmentIndex,
      refactorIntensity,
      structuralDisciplineScore,
      complexityHandlingIndex
    ])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      systems_depth_score: systemsDepthScore,
      architecture_investment_index: architectureInvestmentIndex,
      refactor_intensity: refactorIntensity,
      structural_discipline_score: structuralDisciplineScore,
      complexity_handling_index: complexityHandlingIndex
    }
  };
}

function deriveBreadthAxis(repositorySignals, collaborationSignals) {
  const languageEntropy = repositorySignals.aggregates?.language_entropy || 0;
  const languageCount = repositorySignals.aggregates?.languages_count || 0;
  const topicEntropy = repositorySignals.aggregates?.topic_entropy || 0;
  const topLanguageShare = repositorySignals.aggregates?.top_language_share || 0;
  const crossRepoContrib = collaborationSignals.cross_repo_contributions || 0;
  const infraTopicRatio = repositorySignals.aggregates?.infra_topic_ratio || 0;

  const skillEntropyIndex = round(languageEntropy);
  const multiStackExposureScore = round(average([
    scoreRange(languageCount, 2, 12),
    scoreRange(crossRepoContrib, 1, 40)
  ]));
  const domainDiversificationScore = round(average([
    topicEntropy,
    scoreRange(repositorySignals.aggregates?.unique_topics || 0, 2, 40)
  ]));
  const stackConcentrationRatio = round(topLanguageShare);

  let interpretation = "Full-Stack Generalist";
  if (stackConcentrationRatio > 0.7) interpretation = "Language Loyalist";
  else if (infraTopicRatio > 0.35) interpretation = "Infra Specialist";

  return {
    score: round(average([
      skillEntropyIndex,
      multiStackExposureScore,
      domainDiversificationScore,
      clamp(1 - stackConcentrationRatio)
    ])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      skill_entropy_index: skillEntropyIndex,
      multi_stack_exposure_score: multiStackExposureScore,
      domain_diversification_score: domainDiversificationScore,
      stack_concentration_ratio: stackConcentrationRatio
    }
  };
}

function deriveCollaborationAxis(prSignals, collaborationSignals, repositorySignals) {
  const feedbackReceptivity = prSignals.aggregates?.merge_rate_after_requested_changes ?? 0.5;
  const reviewLeadership = scoreRange(collaborationSignals.review_comments_given_to_others || 0, 1, 250);
  const teamIntegration = round(average([
    scoreRange(collaborationSignals.cross_repo_contributions || 0, 1, 50),
    scoreRange((collaborationSignals.org_membership || []).length, 0, 8),
    scoreRange(prSignals.aggregates?.external_repositories_contributed_to || 0, 1, 30)
  ]));
  const autonomyScore = round(average([
    repositorySignals.aggregates?.owned_repo_ratio || 0,
    clamp(1 - scoreRange(prSignals.aggregates?.external_repositories_contributed_to || 0, 2, 40))
  ]));
  const crossTeamInteractionDensity = round(scoreRange(
    prSignals.aggregates?.external_repositories_contributed_to || 0,
    1,
    30
  ));

  let interpretation = "Collaborative Integrator";
  if (autonomyScore > 0.7 && reviewLeadership < 0.4) interpretation = "Independent Builder";
  else if (reviewLeadership > 0.6 && teamIntegration > 0.4) interpretation = "Review-Heavy Engineer";

  return {
    score: round(average([
      feedbackReceptivity,
      reviewLeadership,
      teamIntegration,
      crossTeamInteractionDensity
    ])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      feedback_receptivity_index: round(feedbackReceptivity),
      review_leadership_score: round(reviewLeadership),
      team_integration_index: teamIntegration,
      autonomy_score: autonomyScore,
      cross_team_interaction_density: crossTeamInteractionDensity
    }
  };
}

function deriveQualityAxis(repositorySignals, structuralSignals, commitSignals, prSignals) {
  const qualityInvestmentIndex = round(average([
    repositorySignals.aggregates?.ci_config_presence_ratio || 0,
    repositorySignals.aggregates?.test_directories_presence_ratio || 0,
    repositorySignals.aggregates?.dependency_file_presence_ratio || 0
  ]));

  const maintainabilityScore = round(average([
    scoreRange(structuralSignals.comment_to_code_ratio_proxy || 0, 0.03, 0.35),
    inverseScoreRange(structuralSignals.cyclomatic_complexity_proxy || 0, 2, 12),
    scoreRange(structuralSignals.refactor_density || 0, 0.2, 1.5)
  ]));

  const codeHygieneDiscipline = round(average([
    repositorySignals.aggregates?.lint_config_presence_ratio || 0,
    repositorySignals.aggregates?.dependency_version_pin_ratio || 0,
    safeDiv(commitSignals.aggregates?.commit_size_distribution?.small || 0, commitSignals.commit_samples?.length || 1, 0)
  ]));

  const ciPassRate = safeDiv(
    prSignals.aggregates?.ci_passed_checks || 0,
    (prSignals.aggregates?.ci_passed_checks || 0) + (prSignals.aggregates?.ci_failed_checks || 0),
    0
  );
  const stabilityEmphasisScore = round(average([
    inverseScoreRange(
      safeDiv(commitSignals.aggregates?.commit_size_distribution?.large || 0, commitSignals.commit_samples?.length || 1, 0),
      0.05,
      0.6
    ),
    ciPassRate
  ]));

  let interpretation = "Production-Minded";
  if (qualityInvestmentIndex < 0.35) interpretation = "Prototype Hacker";
  else if (maintainabilityScore > 0.7 && codeHygieneDiscipline > 0.6) interpretation = "Polish-Oriented Builder";

  return {
    score: round(average([
      qualityInvestmentIndex,
      maintainabilityScore,
      codeHygieneDiscipline,
      stabilityEmphasisScore
    ])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      quality_investment_index: qualityInvestmentIndex,
      maintainability_score: maintainabilityScore,
      code_hygiene_discipline: codeHygieneDiscipline,
      stability_emphasis_score: stabilityEmphasisScore
    }
  };
}

function deriveImpactAxis(socialSignals, prSignals, collaborationSignals) {
  const ecosystemImpactIndex = round(average([
    scoreRange(socialSignals.total_stars_on_repos || 0, 5, 5000),
    scoreRange(socialSignals.total_forks_on_repos || 0, 2, 2500),
    scoreRange(socialSignals.followers || 0, 5, 5000)
  ]));

  const externalInfluenceScore = round(average([
    scoreRange(socialSignals.prs_merged_into_large_external_repos || 0, 1, 20),
    scoreRange(prSignals.aggregates?.external_repositories_contributed_to || 0, 1, 40)
  ]));

  const communityTractionIndex = round(average([
    scoreRange(socialSignals.issue_responses_from_others_comment_count || 0, 1, 200),
    scoreRange(socialSignals.fork_growth_rate_per_month_estimate || 0, 0.1, 30)
  ]));

  let interpretation = "Personal Project Builder";
  if (externalInfluenceScore > 0.6) interpretation = "Ecosystem Operator";
  else if (ecosystemImpactIndex > 0.55) interpretation = "Open-Source Contributor";

  return {
    score: round(average([ecosystemImpactIndex, externalInfluenceScore, communityTractionIndex])),
    behavioral_interpretation: interpretation,
    derived_metrics: {
      ecosystem_impact_index: ecosystemImpactIndex,
      external_influence_score: externalInfluenceScore,
      community_traction_index: communityTractionIndex
    }
  };
}

function deriveRiskAxis(riskSignals, commitSignals, activityPatternSignals) {
  const largeCommitRatio = riskSignals.large_commit_ratio || 0;
  const directToMainRatio = riskSignals.direct_to_main_push_ratio_estimate || 0;
  const experimentalFrequency = riskSignals.experimental_branch_frequency || 0;
  const breakingFrequency = riskSignals.breaking_change_frequency || 0;
  const abandonmentRate = riskSignals.repo_abandonment_rate || 0;

  const riskToleranceIndex = round(average([
    scoreRange(largeCommitRatio, 0.05, 0.6),
    scoreRange(directToMainRatio, 0.05, 0.95),
    scoreRange(experimentalFrequency, 0.05, 0.8),
    scoreRange(breakingFrequency, 0.01, 0.3)
  ]));

  const stabilityBiasScore = round(average([
    inverseScoreRange(largeCommitRatio, 0.05, 0.6),
    inverseScoreRange(directToMainRatio, 0.05, 0.95),
    inverseScoreRange(abandonmentRate, 0.05, 0.8)
  ]));

  const iterationAggressivenessScore = round(average([
    scoreRange(commitSignals.aggregates?.commit_frequency_per_week || 0, 1, 25),
    scoreRange(activityPatternSignals.burstiness_coefficient || 0, 0.4, 2.4)
  ]));

  let interpretation = "Stability-First Engineer";
  if (riskToleranceIndex > 0.6) interpretation = "Experimental Builder";

  return {
    score: riskToleranceIndex,
    behavioral_interpretation: interpretation,
    derived_metrics: {
      risk_tolerance_index: riskToleranceIndex,
      stability_bias_score: stabilityBiasScore,
      iteration_aggressiveness_score: iterationAggressivenessScore
    }
  };
}

function buildPublicAxesSummary(behavioralFingerprint) {
  return {
    consistency: behavioralFingerprint.public_axes.consistency.score,
    velocity: behavioralFingerprint.public_axes.velocity.score,
    depth: behavioralFingerprint.public_axes.depth.score,
    breadth: behavioralFingerprint.public_axes.breadth.score,
    collaboration: behavioralFingerprint.public_axes.collaboration.score
  };
}

const USER_SNAPSHOT_QUERY = `
query($login: String!, $reposFirst: Int!, $prsFirst: Int!, $issuesFirst: Int!) {
  user(login: $login) {
    login
    bio
    company
    followers { totalCount }
    following { totalCount }
    organizations(first: 50) {
      nodes { login }
    }
    repositories(
      first: $reposFirst
      ownerAffiliations: [OWNER, COLLABORATOR]
      orderBy: { field: PUSHED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        nameWithOwner
        isFork
        isPrivate
        isArchived
        createdAt
        pushedAt
        diskUsage
        stargazerCount
        forkCount
        watchers { totalCount }
        owner { login }
        primaryLanguage { name }
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name }
          }
        }
        repositoryTopics(first: 20) {
          nodes {
            topic { name }
          }
        }
        defaultBranchRef {
          name
          target {
            ... on Commit {
              oid
              history(first: 1) { totalCount }
            }
          }
        }
      }
    }
    pullRequests(first: $prsFirst, orderBy: { field: CREATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number
        title
        createdAt
        mergedAt
        closedAt
        state
        isDraft
        bodyText
        additions
        deletions
        changedFiles
        baseRefName
        headRefName
        repository {
          nameWithOwner
          owner { login }
          stargazerCount
        }
        comments { totalCount }
        reviewThreads(first: 1) { totalCount }
        reviewRequests(first: 50) {
          nodes {
            requestedReviewer {
              __typename
              ... on User { login }
              ... on Team { slug }
            }
          }
        }
        closingIssuesReferences(first: 20) {
          totalCount
          nodes { number }
        }
        reviews(first: 100) {
          totalCount
          nodes {
            state
            submittedAt
            author { login }
            comments(first: 1) { totalCount }
          }
        }
        commits(last: 1) {
          nodes {
            commit {
              oid
              statusCheckRollup {
                state
                contexts(first: 50) {
                  totalCount
                  nodes {
                    __typename
                    ... on CheckRun {
                      name
                      status
                      conclusion
                    }
                    ... on StatusContext {
                      context
                      state
                    }
                  }
                }
              }
            }
          }
        }
        timelineItems(first: 100, itemTypes: [READY_FOR_REVIEW_EVENT, CONVERT_TO_DRAFT_EVENT]) {
          nodes {
            __typename
            ... on ReadyForReviewEvent { createdAt }
            ... on ConvertToDraftEvent { createdAt }
          }
        }
      }
    }
    issues(first: $issuesFirst, orderBy: { field: CREATED_AT, direction: DESC }) {
      totalCount
      nodes {
        number
        title
        bodyText
        createdAt
        closedAt
        state
        repository { nameWithOwner }
        labels(first: 20) { nodes { name } }
        comments { totalCount }
        assignees(first: 20) { nodes { login } }
        closedByPullRequestsReferences(first: 20) {
          totalCount
          nodes { number }
        }
        timelineItems(first: 100, itemTypes: [REOPENED_EVENT]) {
          totalCount
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      totalRepositoriesWithContributedCommits
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          nameWithOwner
          primaryLanguage { name }
        }
        contributions { totalCount }
      }
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}
`;

async function fetchUserSnapshot(username, warnings) {
  const attempts = [
    { reposFirst: LIMITS.maxRepos, prsFirst: LIMITS.maxPrs, issuesFirst: LIMITS.maxIssues },
    { reposFirst: Math.max(20, Math.floor(LIMITS.maxRepos * 0.7)), prsFirst: Math.max(40, Math.floor(LIMITS.maxPrs * 0.7)), issuesFirst: Math.max(40, Math.floor(LIMITS.maxIssues * 0.7)) },
    { reposFirst: 20, prsFirst: 40, issuesFirst: 40 }
  ];

  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await graphqlWithAuth(USER_SNAPSHOT_QUERY, {
        login: username,
        reposFirst: attempt.reposFirst,
        prsFirst: attempt.prsFirst,
        issuesFirst: attempt.issuesFirst
      });
      return { user: response.user, appliedLimits: attempt };
    } catch (error) {
      lastError = error;
      warnings.push(`GraphQL snapshot attempt failed (repos=${attempt.reposFirst}, prs=${attempt.prsFirst}, issues=${attempt.issuesFirst}): ${error.message}`);
    }
  }
  throw lastError;
}

async function fetchRichProfile(username) {
  const warnings = [];
  const unavailableSignals = [];

  const snapshot = await fetchUserSnapshot(username, warnings);
  const user = snapshot.user;
  const repos = user.repositories?.nodes || [];
  const nonForkRepos = repos.filter(repo => !repo.isFork);

  const languageLocHistogram = {};
  const topicHistogram = {};
  const skillsSet = new Set();
  let starsTotal = 0;
  let forksTotal = 0;
  let watchersTotal = 0;

  const now = new Date();

  for (const repo of nonForkRepos) {
    starsTotal += repo.stargazerCount || 0;
    forksTotal += repo.forkCount || 0;
    watchersTotal += repo.watchers?.totalCount || 0;
    if (repo.primaryLanguage?.name) skillsSet.add(normalizeLabel(repo.primaryLanguage.name));
    for (const edge of repo.languages?.edges || []) {
      const lang = edge.node?.name;
      const size = edge.size || 0;
      if (!lang) continue;
      addHistogramValue(languageLocHistogram, lang, size);
      skillsSet.add(normalizeLabel(lang));
    }
    for (const topicNode of repo.repositoryTopics?.nodes || []) {
      const topic = topicNode.topic?.name;
      if (!topic) continue;
      addHistogramValue(topicHistogram, topic, 1);
      skillsSet.add(normalizeLabel(topic));
    }
  }

  const deepSignalsByRepo = {};
  const deepTargets = nonForkRepos.slice(0, LIMITS.maxReposForDeepSignals);
  const deepResults = await mapWithConcurrency(
    deepTargets,
    Math.min(LIMITS.concurrentRequests, 3),
    async (repo) => fetchRepositoryDeepSignals(repo, warnings)
  );
  for (const result of deepResults) deepSignalsByRepo[result.repo_name] = result;

  const commitSignals = await collectCommitSignals(nonForkRepos, user.login, warnings);

  const prNodes = user.pullRequests?.nodes || [];
  const prSamples = [];
  const prMergeDays = [];
  const prOpenHours = [];
  const prRequestedChangeMerged = [];
  const ciStats = { passed: 0, failed: 0, pending: 0 };
  const externalPrRepos = new Set();
  const internalPrRepos = new Set();
  const reviewerGlobalSet = new Set();
  let totalReviewCommentsReceived = 0;
  let mergedPrCount = 0;
  let closedUnmergedPrCount = 0;

  for (const pr of prNodes) {
    const reviews = pr.reviews?.nodes || [];
    const reviewers = new Set();
    let requestedChanges = 0;
    let reviewCommentCount = 0;
    for (const review of reviews) {
      if (review.author?.login && review.author.login !== user.login) {
        reviewers.add(review.author.login);
        reviewerGlobalSet.add(review.author.login);
      }
      if (review.state === "CHANGES_REQUESTED") requestedChanges += 1;
      reviewCommentCount += review.comments?.totalCount || 0;
    }

    const ci = summarizeStatusChecks(pr.commits?.nodes?.[0]?.commit?.statusCheckRollup);
    ciStats.passed += ci.passed_checks;
    ciStats.failed += ci.failed_checks;
    ciStats.pending += ci.pending_checks;

    const timeToMergeHours = pr.mergedAt ? hoursBetween(pr.createdAt, pr.mergedAt) : null;
    const closedOrNow = pr.closedAt || pr.mergedAt || now.toISOString();
    const timeOpenHours = hoursBetween(pr.createdAt, closedOrNow);
    if (timeToMergeHours !== null) prMergeDays.push(timeToMergeHours / 24);
    if (timeOpenHours !== null) prOpenHours.push(timeOpenHours);

    if (pr.state === "MERGED") {
      mergedPrCount += 1;
      if (requestedChanges > 0) prRequestedChangeMerged.push(1);
    } else if (requestedChanges > 0) {
      prRequestedChangeMerged.push(0);
    }

    if (pr.state === "CLOSED") closedUnmergedPrCount += 1;
    const repoOwner = pr.repository?.owner?.login;
    if (repoOwner === user.login) internalPrRepos.add(pr.repository?.nameWithOwner);
    else externalPrRepos.add(pr.repository?.nameWithOwner);

    totalReviewCommentsReceived += reviewCommentCount;

    const linkedIssueNumbers = (pr.closingIssuesReferences?.nodes || []).map(node => node.number);
    const requestedReviewers = (pr.reviewRequests?.nodes || []).map(node => {
      if (node.requestedReviewer?.__typename === "User") return node.requestedReviewer.login;
      if (node.requestedReviewer?.__typename === "Team") return `team:${node.requestedReviewer.slug}`;
      return "unknown";
    });
    const readyEvents = (pr.timelineItems?.nodes || []).filter(node => node.__typename === "ReadyForReviewEvent").length;

    prSamples.push({
      repository: pr.repository?.nameWithOwner || null,
      pr_number: pr.number,
      pr_open_timestamp: pr.createdAt,
      pr_merge_timestamp: pr.mergedAt,
      pr_close_timestamp: pr.closedAt,
      time_to_merge_hours: timeToMergeHours,
      time_open_hours: timeOpenHours,
      number_of_review_comments: pr.reviewThreads?.totalCount || 0,
      number_of_review_rounds: pr.reviews?.totalCount || reviews.length,
      number_of_requested_changes: requestedChanges,
      pr_size_loc_delta: (pr.additions || 0) + (pr.deletions || 0),
      additions: pr.additions || 0,
      deletions: pr.deletions || 0,
      files_changed: pr.changedFiles || 0,
      pr_description_length: (pr.bodyText || "").length,
      draft_vs_ready: pr.isDraft ? "draft" : "ready",
      ready_for_review_transitions: readyEvents,
      linked_issues: linkedIssueNumbers,
      ci_status_checks: ci,
      failed_builds_before_merge: null,
      reviewer_diversity_count: reviewers.size,
      requested_reviewers: requestedReviewers
    });
  }

  const issueNodes = user.issues?.nodes || [];
  const issueSamples = [];
  const issueCloseDays = [];
  const labelFrequency = {};
  const assigneeFrequency = {};
  const issueTypeDistribution = {};
  let reopenedTotal = 0;
  let closedIssues = 0;

  for (const issue of issueNodes) {
    const labels = (issue.labels?.nodes || []).map(node => node.name).filter(Boolean);
    for (const label of labels) addHistogramValue(labelFrequency, label);
    for (const assignee of issue.assignees?.nodes || []) addHistogramValue(assigneeFrequency, assignee.login);

    const issueType = classifyIssueType(labels, issue.title, issue.bodyText || "");
    addHistogramValue(issueTypeDistribution, issueType);

    const closeDays = issue.closedAt ? daysBetween(issue.createdAt, issue.closedAt) : null;
    if (closeDays !== null) {
      issueCloseDays.push(closeDays);
      closedIssues += 1;
    }

    const reopenCount = issue.timelineItems?.totalCount || 0;
    reopenedTotal += reopenCount;

    issueSamples.push({
      repository: issue.repository?.nameWithOwner || null,
      issue_number: issue.number,
      issue_creation_time: issue.createdAt,
      issue_close_time: issue.closedAt,
      reopen_count: reopenCount,
      labels_used: labels,
      linked_prs: (issue.closedByPullRequestsReferences?.nodes || []).map(node => node.number),
      comment_count: issue.comments?.totalCount || 0,
      assignees: (issue.assignees?.nodes || []).map(node => node.login),
      issue_type: issueType
    });
  }

  const issueResponseSignals = await collectIssueResponseSignals(issueNodes, user.login, warnings);

  const calendarSignals = computeCalendarSignals(user.contributionsCollection?.contributionCalendar?.weeks || []);

  const commitHourDistribution = commitSignals.aggregates.time_of_day_distribution_from_commit_timestamps || {};
  calendarSignals.time_of_day_distribution = commitHourDistribution;

  const repoSamples = nonForkRepos.map(repo => {
    const deep = deepSignalsByRepo[repo.nameWithOwner] || {};
    const created = new Date(repo.createdAt);
    const ageMonths = Math.max(1, Math.round((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24 * 30)));
    return {
      repo_name: repo.nameWithOwner,
      repo_creation_date: repo.createdAt,
      repo_size_kb: repo.diskUsage || 0,
      languages_used: (repo.languages?.edges || []).map(edge => edge.node?.name).filter(Boolean),
      language_distribution_by_loc: Object.fromEntries((repo.languages?.edges || []).map(edge => [edge.node?.name, edge.size || 0]).filter(([name]) => Boolean(name))),
      stars: repo.stargazerCount || 0,
      forks: repo.forkCount || 0,
      watchers: repo.watchers?.totalCount || 0,
      default_branch_name: repo.defaultBranchRef?.name || null,
      repo_topics: (repo.repositoryTopics?.nodes || []).map(node => node.topic?.name).filter(Boolean),
      visibility: repo.isPrivate ? "private" : "public",
      number_of_contributors: deep.contributor_count ?? null,
      dependency_files: deep.dependency_files_present || [],
      test_directories_present: deep.test_directories_present || false,
      ci_config_presence: deep.ci_config_presence || false,
      lint_config_presence: deep.lint_config_presence || false,
      average_function_length_proxy: deep.average_function_length_proxy ?? null,
      cyclomatic_complexity_proxy: deep.cyclomatic_complexity_proxy ?? null,
      test_coverage_proxy: deep.test_coverage_proxy ?? null,
      comment_to_code_ratio: deep.comment_to_code_ratio ?? null,
      dependency_graph_depth_proxy: deep.dependency_graph_depth_proxy ?? null,
      number_external_packages: deep.number_external_packages || 0,
      dependency_version_pin_ratio: deep.dependency_version_pin_ratio ?? null,
      stars_growth_rate_per_month_estimate: round(safeDiv(repo.stargazerCount || 0, ageMonths)),
      forks_growth_rate_per_month_estimate: round(safeDiv(repo.forkCount || 0, ageMonths))
    };
  });

  const contributorCounts = repoSamples.map(sample => sample.number_of_contributors).filter(value => value !== null);
  const ciPresenceRatio = round(safeDiv(repoSamples.filter(sample => sample.ci_config_presence).length, repoSamples.length, 0));
  const testDirPresenceRatio = round(safeDiv(repoSamples.filter(sample => sample.test_directories_present).length, repoSamples.length, 0));
  const depFilePresenceRatio = round(safeDiv(repoSamples.filter(sample => sample.dependency_files.length > 0).length, repoSamples.length, 0));
  const lintPresenceRatio = round(safeDiv(repoSamples.filter(sample => sample.lint_config_presence).length, repoSamples.length, 0));

  const languageCounts = Object.values(languageLocHistogram);
  const languageTotal = languageCounts.reduce((sum, value) => sum + value, 0);
  const topLanguageShare = languageTotal ? Math.max(...languageCounts) / languageTotal : 0;

  const infraTopicKeywords = ["infra", "devops", "kubernetes", "terraform", "cloud", "platform", "sre"];
  const infraTopicHits = Object.entries(topicHistogram).reduce((sum, [topic, count]) => {
    const hit = infraTopicKeywords.some(keyword => topic.toLowerCase().includes(keyword));
    return sum + (hit ? count : 0);
  }, 0);
  const infraTopicRatio = round(safeDiv(infraTopicHits, Object.values(topicHistogram).reduce((sum, value) => sum + value, 0), 0));

  const contributionByRepo = user.contributionsCollection?.commitContributionsByRepository || [];
  const contributionCounts = contributionByRepo.map(entry => entry.contributions?.totalCount || 0);
  const totalContribCommits = contributionCounts.reduce((sum, value) => sum + value, 0);
  const topRepoConcentration = totalContribCommits > 0 ? Math.max(...contributionCounts) / totalContribCommits : 0;

  const contributionPattern = {
    total_repositories_contributed: user.contributionsCollection?.totalRepositoriesWithContributedCommits || 0,
    commit_distribution_entropy: normalizedEntropy(contributionCounts),
    top_repository_commit_share: round(topRepoConcentration, 3),
    top_repositories: contributionByRepo
      .slice(0, 5)
      .map(entry => ({
        repo_name: entry.repository?.nameWithOwner,
        commit_count: entry.contributions?.totalCount || 0
      }))
  };

  const activityPatternSignals = {
    day_of_week_distribution: calendarSignals.day_of_week_distribution,
    time_of_day_distribution: commitHourDistribution,
    weekend_activity_ratio: calendarSignals.weekend_activity_ratio,
    streak_length_days: calendarSignals.longest_streak_days,
    dormancy_periods: calendarSignals.dormancy_periods,
    burst_activity_clusters: calendarSignals.burst_activity_clusters,
    seasonal_spikes: calendarSignals.seasonal_spikes,
    active_days_last_year: calendarSignals.active_days_last_year,
    activity_variance_coefficient: calendarSignals.activity_variance_coefficient,
    burstiness_coefficient: calendarSignals.burstiness_coefficient,
    long_term_momentum_slope: calendarSignals.long_term_momentum_slope
  };

  const featureBranchPrCount = prNodes.filter(pr =>
    Boolean(pr.headRefName) &&
    Boolean(pr.baseRefName) &&
    pr.headRefName !== pr.baseRefName
  ).length;
  commitSignals.aggregates.commit_to_default_branch_vs_feature_branch.feature_branch_commits_observed =
    featureBranchPrCount;

  const mergedExternalLargePrs = prNodes.filter(pr =>
    pr.state === "MERGED" &&
    pr.repository?.owner?.login !== user.login &&
    (pr.repository?.stargazerCount || 0) >= LARGE_EXTERNAL_REPO_STARS
  ).length;

  const socialImpactSignals = {
    total_stars_on_repos: starsTotal,
    total_forks_on_repos: forksTotal,
    total_watchers_on_repos: watchersTotal,
    stars_growth_rate_per_month_estimate: round(average(repoSamples.map(sample => sample.stars_growth_rate_per_month_estimate || 0))),
    fork_growth_rate_per_month_estimate: round(average(repoSamples.map(sample => sample.forks_growth_rate_per_month_estimate || 0))),
    issue_responses_from_others_comment_count: issueResponseSignals.issue_responses_from_others_comment_count,
    issue_external_response_rate: issueResponseSignals.issue_external_response_rate,
    prs_merged_into_large_external_repos: mergedExternalLargePrs,
    followers: user.followers?.totalCount || 0,
    following_ratio: round(safeDiv(user.followers?.totalCount || 0, Math.max(1, user.following?.totalCount || 0), 0)),
    trending_spikes: null
  };

  const largeCommitRatio = safeDiv(
    commitSignals.aggregates.commit_size_distribution.large,
    commitSignals.commit_samples.length || 1,
    0
  );
  const directToMainRatioEstimate = safeDiv(
    commitSignals.commit_samples.filter(sample => !sample.merge_commit).length,
    commitSignals.commit_samples.length || 1,
    0
  );
  const experimentalPrCount = prNodes.filter(pr => /(experiment|spike|wip|prototype|test)/i.test(pr.headRefName || "")).length;
  const breakingCommitCount = commitSignals.commit_samples.filter(sample =>
    /\bbreaking\b|!:/i.test(sample.commit_message_text || "")
  ).length;
  const abandonedRepos = nonForkRepos.filter(repo => {
    const pushed = repo.pushedAt ? new Date(repo.pushedAt) : null;
    if (!pushed) return true;
    return (now.getTime() - pushed.getTime()) > 1000 * 60 * 60 * 24 * 180;
  }).length;

  const riskProfileRawSignals = {
    large_commits_vs_small_commits: commitSignals.aggregates.commit_size_distribution,
    large_commit_ratio: round(largeCommitRatio, 3),
    direct_to_main_push_ratio_estimate: round(directToMainRatioEstimate, 3),
    experimental_branch_frequency: round(safeDiv(experimentalPrCount, prNodes.length || 1, 0), 3),
    breaking_change_frequency: round(safeDiv(breakingCommitCount, commitSignals.commit_samples.length || 1, 0), 3),
    repo_abandonment_rate: round(safeDiv(abandonedRepos, nonForkRepos.length || 1, 0), 3)
  };

  const dependencyPinRatios = repoSamples
    .map(sample => sample.dependency_version_pin_ratio)
    .filter(value => value !== null);

  const repositorySignals = {
    repository_samples: repoSamples,
    aggregates: {
      repo_creation_dates: repoSamples.map(sample => ({
        repo_name: sample.repo_name,
        created_at: sample.repo_creation_date
      })),
      average_repo_size_kb: round(average(repoSamples.map(sample => sample.repo_size_kb || 0))),
      total_repo_size_kb: repoSamples.reduce((sum, sample) => sum + (sample.repo_size_kb || 0), 0),
      language_distribution_by_loc: languageLocHistogram,
      languages_count: Object.keys(languageLocHistogram).length,
      language_entropy: normalizedEntropy(languageCounts),
      top_language_share: round(topLanguageShare, 3),
      stars_total: starsTotal,
      forks_total: forksTotal,
      watchers_total: watchersTotal,
      default_branch_names: [...new Set(repoSamples.map(sample => sample.default_branch_name).filter(Boolean))],
      topics_histogram: topicHistogram,
      topic_entropy: normalizedEntropy(Object.values(topicHistogram)),
      unique_topics: Object.keys(topicHistogram).length,
      infra_topic_ratio: infraTopicRatio,
      private_repo_count: repoSamples.filter(sample => sample.visibility === "private").length,
      public_repo_count: repoSamples.filter(sample => sample.visibility === "public").length,
      contributors_count_average: contributorCounts.length ? round(average(contributorCounts), 2) : null,
      dependency_file_presence_ratio: depFilePresenceRatio,
      test_directories_presence_ratio: testDirPresenceRatio,
      ci_config_presence_ratio: ciPresenceRatio,
      lint_config_presence_ratio: lintPresenceRatio,
      dependency_version_pin_ratio: dependencyPinRatios.length ? round(average(dependencyPinRatios), 3) : null,
      owned_repo_ratio: round(safeDiv(nonForkRepos.filter(repo => repo.owner?.login === user.login).length, nonForkRepos.length || 1, 0), 3)
    }
  };

  const structuralSamples = Object.values(deepSignalsByRepo);
  const commentRatios = structuralSamples.map(sample => sample.comment_to_code_ratio).filter(value => value !== null);
  const complexityValues = structuralSamples.map(sample => sample.cyclomatic_complexity_proxy).filter(value => value !== null);
  const functionLengthValues = structuralSamples.map(sample => sample.average_function_length_proxy).filter(value => value !== null);
  const depDepthValues = structuralSamples.map(sample => sample.dependency_graph_depth_proxy).filter(value => value !== null);
  const testCoverageValues = structuralSamples.map(sample => sample.test_coverage_proxy).filter(value => value !== null);
  const externalPackageTotal = structuralSamples.reduce((sum, sample) => sum + (sample.number_external_packages || 0), 0);
  const commitSpanWeeks = Math.max(1, safeDiv(commitSignals.aggregates.sample_span_days || 1, 7, 1));
  const churnPerWeek = safeDiv(
    (commitSignals.aggregates.lines_added_total || 0) + (commitSignals.aggregates.lines_deleted_total || 0),
    commitSpanWeeks,
    0
  );
  const refactorDensity = safeDiv(
    commitSignals.aggregates.lines_deleted_total || 0,
    (commitSignals.aggregates.lines_added_total || 0) + 1,
    0
  );

  const codebaseStructuralSignals = {
    average_function_length_proxy: functionLengthValues.length ? round(average(functionLengthValues), 2) : null,
    cyclomatic_complexity_proxy: complexityValues.length ? round(average(complexityValues), 2) : null,
    test_coverage_proxy: testCoverageValues.length ? round(average(testCoverageValues), 3) : null,
    comment_to_code_ratio_proxy: commentRatios.length ? round(average(commentRatios), 3) : null,
    dependency_graph_depth_proxy: depDepthValues.length ? round(average(depDepthValues), 2) : null,
    number_external_packages: externalPackageTotal,
    dependency_freshness: null,
    code_churn_rate_loc_per_week: round(churnPerWeek, 2),
    refactor_density: round(refactorDensity, 3)
  };

  const collaborationSignals = {
    number_of_collaborators_estimate: contributorCounts.length ? round(average(contributorCounts), 2) : null,
    review_comments_given_to_others: user.contributionsCollection?.totalPullRequestReviewContributions || 0,
    review_comments_received: totalReviewCommentsReceived,
    cross_repo_contributions: user.contributionsCollection?.totalRepositoriesWithContributedCommits || 0,
    org_membership: (user.organizations?.nodes || []).map(org => org.login),
    contribution_graph_density: round(safeDiv(calendarSignals.active_days_last_year, 365, 0), 3),
    cross_language_contributions: [...new Set(
      (user.contributionsCollection?.commitContributionsByRepository || [])
        .map(entry => entry.repository?.primaryLanguage?.name)
        .filter(Boolean)
    )].length,
    fork_vs_original_repo_ratio: round(safeDiv(
      repos.filter(repo => repo.isFork).length,
      Math.max(1, repos.filter(repo => !repo.isFork).length),
      0
    ), 3)
  };

  const pullRequestSignals = {
    pr_samples: prSamples,
    aggregates: {
      total_pull_requests_opened: prSamples.length,
      total_pull_requests_merged: mergedPrCount,
      total_pull_requests_closed_unmerged: closedUnmergedPrCount,
      merge_ratio: round(safeDiv(mergedPrCount, prSamples.length || 1, 0)),
      median_time_to_merge_days: round(median(prMergeDays), 2),
      average_time_to_merge_days: round(average(prMergeDays), 2),
      median_time_open_hours: round(median(prOpenHours), 2),
      average_time_open_hours: round(average(prOpenHours), 2),
      average_pr_size_loc_delta: round(average(prSamples.map(sample => sample.pr_size_loc_delta || 0)), 2),
      average_pr_description_length: round(average(prSamples.map(sample => sample.pr_description_length || 0)), 2),
      total_review_comments: prSamples.reduce((sum, sample) => sum + (sample.number_of_review_comments || 0), 0),
      average_review_rounds: round(average(prSamples.map(sample => sample.number_of_review_rounds || 0)), 2),
      total_requested_changes: prSamples.reduce((sum, sample) => sum + (sample.number_of_requested_changes || 0), 0),
      reviewer_diversity_global: reviewerGlobalSet.size,
      linked_issues_total: prSamples.reduce((sum, sample) => sum + (sample.linked_issues?.length || 0), 0),
      draft_pr_count: prSamples.filter(sample => sample.draft_vs_ready === "draft").length,
      external_repositories_contributed_to: externalPrRepos.size,
      internal_repositories_contributed_to: internalPrRepos.size,
      ci_passed_checks: ciStats.passed,
      ci_failed_checks: ciStats.failed,
      ci_pending_checks: ciStats.pending,
      failed_builds_before_merge: null,
      merged_prs_per_month: round(safeDiv(mergedPrCount, 12, 0)),
      merge_rate_after_requested_changes: prRequestedChangeMerged.length
        ? round(average(prRequestedChangeMerged), 3)
        : null
    }
  };

  const issueSignals = {
    issue_samples: issueSamples,
    aggregates: {
      total_issues_created: issueSamples.length,
      total_issues_closed: closedIssues,
      median_time_to_close_days: round(median(issueCloseDays), 2),
      average_time_to_close_days: round(average(issueCloseDays), 2),
      total_reopen_count: reopenedTotal,
      labels_used_frequency: labelFrequency,
      linked_prs_total: issueSamples.reduce((sum, sample) => sum + (sample.linked_prs?.length || 0), 0),
      total_comment_count: issueSamples.reduce((sum, sample) => sum + (sample.comment_count || 0), 0),
      assignee_frequency: assigneeFrequency,
      issue_type_distribution: issueTypeDistribution,
      closed_issues_per_month: round(safeDiv(closedIssues, 12, 0))
    }
  };

  const rawSignals = {
    collection_scope: {
      source: "GitHub GraphQL + REST",
      applied_limits: snapshot.appliedLimits,
      deep_repo_analysis_count: deepTargets.length,
      commit_sample_count: commitSignals.commit_samples.length,
      generated_at: new Date().toISOString()
    },
    commit_level_signals: commitSignals,
    pull_request_signals: pullRequestSignals,
    issue_signals: issueSignals,
    repository_signals: repositorySignals,
    collaboration_signals: collaborationSignals,
    codebase_structural_signals: codebaseStructuralSignals,
    activity_pattern_signals: activityPatternSignals,
    social_impact_signals: socialImpactSignals,
    contribution_pattern_signals: contributionPattern,
    risk_profile_raw_signals: riskProfileRawSignals
  };

  unavailableSignals.push(
    {
      signal: "commit_level.branch_name_exact_for_all_historical_commits",
      reason: "Commit APIs do not reliably expose full branch membership history for every commit without exhaustive graph traversal."
    },
    {
      signal: "pull_request.failed_builds_before_merge_precise_count",
      reason: "Historical pre-merge check transitions are not consistently available from a single API snapshot."
    },
    {
      signal: "codebase_structural_signals.dependency_freshness",
      reason: "Dependency freshness requires external registry/version resolution beyond raw GitHub data."
    },
    {
      signal: "social_impact_signals.trending_spikes",
      reason: "Trending spikes require historical time series snapshots not available in a point-in-time profile pull."
    }
  );

  const behavioralFingerprint = {
    public_axes: {
      consistency: deriveConsistencyAxis(rawSignals.activity_pattern_signals),
      velocity: deriveVelocityAxis(
        rawSignals.commit_level_signals,
        rawSignals.pull_request_signals,
        rawSignals.issue_signals,
        rawSignals.activity_pattern_signals,
        rawSignals.codebase_structural_signals
      ),
      depth: deriveDepthAxis(
        rawSignals.repository_signals,
        rawSignals.codebase_structural_signals,
        rawSignals.contribution_pattern_signals
      ),
      breadth: deriveBreadthAxis(rawSignals.repository_signals, rawSignals.collaboration_signals),
      collaboration: deriveCollaborationAxis(
        rawSignals.pull_request_signals,
        rawSignals.collaboration_signals,
        rawSignals.repository_signals
      )
    },
    internal_axes: {
      code_quality: deriveQualityAxis(
        rawSignals.repository_signals,
        rawSignals.codebase_structural_signals,
        rawSignals.commit_level_signals,
        rawSignals.pull_request_signals
      ),
      impact: deriveImpactAxis(
        rawSignals.social_impact_signals,
        rawSignals.pull_request_signals,
        rawSignals.collaboration_signals
      ),
      risk_profile: deriveRiskAxis(
        rawSignals.risk_profile_raw_signals,
        rawSignals.commit_level_signals,
        rawSignals.activity_pattern_signals
      )
    }
  };

  const publicAxesSummary = buildPublicAxesSummary(behavioralFingerprint);

  const role = user.bio && user.bio.length > 3
    ? user.bio.split("\n")[0].slice(0, 80)
    : `${dominantKey(Object.fromEntries(Object.entries(languageLocHistogram).map(([name, size]) => [name, size]))) || "Software"} Developer`;

  const developer = {
    dev_id: user.login,
    role,
    skills: [...skillsSet].sort(),
    consistency: publicAxesSummary.consistency,
    velocity: publicAxesSummary.velocity,
    depth: publicAxesSummary.depth,
    breadth: publicAxesSummary.breadth,
    community: behavioralFingerprint.internal_axes.impact.score,
    public_axes_summary: publicAxesSummary,
    raw_signals: rawSignals,
    behavioral_fingerprint: behavioralFingerprint,
    data_quality: {
      warnings,
      unavailable_or_estimated_signals: unavailableSignals
    }
  };

  return { developers: [developer] };
}

(async () => {
  try {
    const targetUser = process.argv[2] || "karpathy";
    console.log(`Fetching rich profile behavioral signals for ${targetUser}...`);
    const data = await fetchRichProfile(targetUser);
    const fileName = `${targetUser}_profile.json`;
    await fs.writeFile(fileName, JSON.stringify(data, null, 2), "utf8");
    console.log(`Success! Behavioral profile saved to ${fileName}`);
  } catch (error) {
    console.error("Execution failed:", error);
    process.exit(1);
  }
})();