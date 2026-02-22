import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { z } from "zod";

import { fetchGitHubTelemetry } from "@/lib/githubTelemetry";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";

export const dynamic = "force-dynamic";

const BodySchema = z.object({
  text: z.string().min(1).max(200_000),
  githubLogin: z.string().trim().min(1).max(100).optional(),
});

type Verdict = "valid" | "invalid" | "unknown";

type ClaimEvidence = {
  matchingRepos: number;
  mergedPRs: number;
  activeDays: number;
  lastActivityDays: number;
  totalCommits: number;
  hasOwnership: boolean;
  primaryTech: string;
};

type ClaimStatus = {
  verdict: Verdict;
  issues: string[];
  evidence: ClaimEvidence | null;
};

export type ResumeClaim = {
  id: string;
  anchorText: string;
  status: ClaimStatus;
  keywords: string[];
};

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "to",
  "of",
  "in",
  "for",
  "with",
  "on",
  "at",
  "by",
  "from",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "it",
  "this",
  "that",
  "these",
  "those",
]);

function toId(prefix: string, i: number) {
  return `${prefix}-${i}-${Math.random().toString(16).slice(2, 8)}`;
}

function normalizeLine(s: string) {
  return s
    .replace(/\s+/g, " ")
    .replace(/[•●▪]/g, "")
    .trim();
}

function tokens(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9+.%/#-]+/g, " ")
    .split(" ")
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => t.length >= 3)
    .filter((t) => !STOPWORDS.has(t));
}

function extractClaimsFromText(text: string): { anchorText: string; keywords: string[] }[] {
  // Many PDFs flatten bullets into one long line. Insert newlines before common bullet markers as a fallback.
  const normalized = text
    .replace(/([^\n])\s*([•●▪])\s+/g, "$1\n$2 ")
    .replace(/\s+\n/g, "\n");

  const rawLines = normalized
    .split(/\r?\n/g)
    .map((l) => l.trim())
    .filter(Boolean);

  const bulletish = rawLines.filter((l) => /^([•●▪-]|\d+\.)\s+/.test(l));
  const source = bulletish.length ? bulletish : rawLines;

  const interesting = source
    .map((l) => normalizeLine(l))
    .filter((l) => l.length >= 18 && l.length <= 200)
    .filter((l) => /(built|architect|implemented|designed|led|owned|scaled|optimized|reduced|increased|shipped|launched|migrated)/i.test(l))
    .sort((a, b) => {
      const score = (x: string) =>
        (/[0-9][0-9,]*\s*(k|m|b|%|\+)?/i.test(x) ? 2 : 0) + (/(go|python|react|kubernetes|docker|spark|aws|gcp|postgres)/i.test(x) ? 1 : 0);
      return score(b) - score(a);
    })
    .slice(0, 10);

  return interesting.map((anchorText) => ({
    anchorText,
    keywords: tokens(anchorText).slice(0, 10),
  }));
}

function diffDays(now: Date, thenIso: string | null | undefined) {
  if (!thenIso) return 9999;
  const then = new Date(thenIso);
  const ms = now.getTime() - then.getTime();
  return Math.max(0, Math.round(ms / (1000 * 60 * 60 * 24)));
}

function computeLanguageTotals(telemetry: Awaited<ReturnType<typeof fetchGitHubTelemetry>>) {
  const totals = new Map<string, number>();
  let sum = 0;
  for (const repo of telemetry.user.repositories.nodes ?? []) {
    for (const edge of repo.languages.edges ?? []) {
      const name = edge.node.name;
      const size = edge.size;
      totals.set(name, (totals.get(name) ?? 0) + size);
      sum += size;
    }
  }
  return { totals, sum };
}

function primaryTechFromTotals(totals: Map<string, number>) {
  const top = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n);
  return top.length ? top.join(" / ") : "Unknown";
}

function getLangTotalInsensitive(totals: Map<string, number>, lang: string) {
  const want = lang.toLowerCase();
  for (const [k, v] of totals.entries()) {
    if (k.toLowerCase() === want) return v;
  }
  return 0;
}

function activeDaysFromCalendar(cal: { weeks: { contributionDays: { contributionCount: number }[] }[] }) {
  let days = 0;
  for (const w of cal.weeks ?? []) {
    for (const d of w.contributionDays ?? []) {
      if (d.contributionCount > 0) days += 1;
    }
  }
  return days;
}

function repoMatchesKeyword(repo: { primaryLanguage: { name: string } | null; languages: { edges: { node: { name: string } }[] } }, keyword: string) {
  const k = keyword.toLowerCase();
  const langNames = new Set<string>();
  if (repo.primaryLanguage?.name) langNames.add(repo.primaryLanguage.name.toLowerCase());
  for (const e of repo.languages.edges ?? []) {
    langNames.add(e.node.name.toLowerCase());
  }

  if (k === "react" || k === "next" || k === "next.js") {
    return langNames.has("typescript") || langNames.has("javascript");
  }
  if (k === "postgres" || k === "postgresql") return true;
  return langNames.has(k);
}

function validateClaim(params: {
  anchorText: string;
  keywords: string[];
  now: Date;
  telemetry: Awaited<ReturnType<typeof fetchGitHubTelemetry>> | null;
}) {
  const { anchorText, keywords, now, telemetry } = params;

  if (!telemetry) {
    return {
      verdict: "unknown" as const,
      issues: [],
      evidence: null,
    };
  }

  const { totals, sum } = computeLanguageTotals(telemetry);
  const primaryTech = primaryTechFromTotals(totals);

  const repos = telemetry.user.repositories.nodes ?? [];
  const latestPushedAt = repos
    .map((r) => r.pushedAt)
    .filter(Boolean)
    .sort()
    .at(-1) as string | undefined;

  const lastActivityDays = diffDays(now, latestPushedAt ?? null);
  const activeDays = telemetry.user.recent?.contributionCalendar ? activeDaysFromCalendar(telemetry.user.recent.contributionCalendar) : 0;
  const totalCommits = telemetry.user.year?.totalCommitContributions ?? 0;
  const mergedPRs = telemetry.user.year?.totalPullRequestContributions ?? 0;
  const hasOwnership = repos.length > 0;

  const techKeywords = keywords.filter((k) =>
    ["react", "next.js", "next", "typescript", "javascript", "node", "python", "go", "rust", "java", "kubernetes", "docker", "aws", "gcp", "postgres", "spark"].includes(
      k.toLowerCase(),
    ),
  );

  const primaryKeyword = techKeywords[0]?.toLowerCase() ?? null;
  const matchingRepos = primaryKeyword
    ? repos.filter((r) => repoMatchesKeyword(r, primaryKeyword)).length
    : 0;

  const issues: string[] = [];

  if (primaryKeyword) {
    const langForPct =
      primaryKeyword === "react" || primaryKeyword.startsWith("next")
        ? "TypeScript"
        : primaryKeyword === "node"
          ? "JavaScript"
          : primaryKeyword;
    const langPct = sum ? getLangTotalInsensitive(totals, langForPct) / sum : 0;
    if (matchingRepos === 0) issues.push("No matching repos detected");
    if (lastActivityDays >= 540) issues.push(`No recent activity (${lastActivityDays} days)`);
    if (primaryKeyword === "go" && langPct < 0.04) issues.push("Primary work is not Go");
    if (primaryKeyword === "python" && langPct < 0.04) issues.push("Primary work is not Python");
  }

  // Conservative: only flag when we have 2+ strong mismatch signals.
  const verdict: Verdict = issues.length >= 2 ? "invalid" : "valid";

  return {
    verdict,
    issues: verdict === "invalid" ? issues : [],
    evidence: {
      matchingRepos,
      mergedPRs,
      activeDays,
      lastActivityDays,
      totalCommits,
      hasOwnership,
      primaryTech,
    },
  };
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req });
  const userId = token?.sub;
  const accessToken = (token as unknown as { accessToken?: string | null } | null)?.accessToken ?? null;
  if (!userId || !accessToken) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { text, githubLogin } = parsed.data;
  const github = githubLogin ? normalizeGitHubUsername(githubLogin) : null;
  const now = new Date();

  let telemetry: Awaited<ReturnType<typeof fetchGitHubTelemetry>> | null = null;
  if (github) {
    try {
      telemetry = await fetchGitHubTelemetry({ login: github, accessToken });
    } catch {
      telemetry = null;
    }
  }

  const extracted = extractClaimsFromText(text);
  const claims: ResumeClaim[] = extracted.map((c, i) => ({
    id: toId("claim", i),
    anchorText: c.anchorText,
    keywords: c.keywords,
    status: validateClaim({ anchorText: c.anchorText, keywords: c.keywords, now, telemetry }),
  }));

  return NextResponse.json({
    ok: true,
    githubLogin: github,
    claims,
  });
}

