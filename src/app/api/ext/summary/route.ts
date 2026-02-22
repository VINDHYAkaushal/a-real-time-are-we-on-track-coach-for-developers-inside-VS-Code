import { NextRequest, NextResponse } from "next/server";

import { fetchGitHubTelemetry } from "@/lib/githubTelemetry";
import { normalizeGitHubUsername } from "@/lib/normalizeUsername";
import { verifyExtToken } from "@/lib/extToken";
import { buildDeveloperBehavior } from "@/lib/githubBehavior";
import { fetchAuthoredPullRequests } from "@/lib/githubPullRequests";

export const dynamic = "force-dynamic";

function bearerTokenFromReq(req: NextRequest) {
  const h = req.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(.+)\s*$/i.exec(h);
  return m?.[1] ?? null;
}

function computeLanguageMix(params: { telemetry: Awaited<ReturnType<typeof fetchGitHubTelemetry>> }) {
  const totals = new Map<string, number>();
  let sum = 0;
  for (const r of params.telemetry.user.repositories.nodes ?? []) {
    if (r.isArchived || r.isFork) continue;
    for (const e of r.languages.edges ?? []) {
      const name = e.node.name;
      const size = e.size;
      totals.set(name, (totals.get(name) ?? 0) + size);
      sum += size;
    }
  }
  const top = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, size]) => ({
      name,
      pct: sum > 0 ? Math.round((size / sum) * 1000) / 10 : 0,
    }));
  return { top, totalSize: sum };
}

function computeFlags(behavior: ReturnType<typeof buildDeveloperBehavior>) {
  const flags: string[] = [];
  const days = behavior.activity.days_since_last_commit ?? null;
  if (days !== null && days >= 30) flags.push("No recent activity");
  if (behavior.activity.active_weeks_26 < 8) flags.push("Low consistency (6mo)");
  if (behavior.collaboration.merge_ratio < 0.6) flags.push("Low PR merge ratio");
  return flags.slice(0, 3);
}

export async function GET(req: NextRequest) {
  const ext = bearerTokenFromReq(req);
  if (!ext) return NextResponse.json({ error: "Missing Authorization bearer token" }, { status: 401 });

  let githubAccessToken: string;
  try {
    ({ githubAccessToken } = await verifyExtToken(ext));
  } catch {
    return NextResponse.json({ error: "Invalid extension token" }, { status: 401 });
  }

  const loginRaw = (req.nextUrl.searchParams.get("login") ?? "").trim();
  const login = normalizeGitHubUsername(loginRaw);
  if (!login) return NextResponse.json({ error: "Missing required query: login" }, { status: 400 });

  const now = new Date();
  const prSince = new Date(now);
  prSince.setDate(prSince.getDate() - 365);

  try {
    const telemetry = await fetchGitHubTelemetry({ login, accessToken: githubAccessToken });
    const authoredPRs = await fetchAuthoredPullRequests({
      login,
      accessToken: githubAccessToken,
      createdSinceISO: prSince.toISOString(),
      maxItems: 250,
    });

    const behavior = buildDeveloperBehavior({
      devId: login,
      now,
      halfYear: telemetry.user.halfYear,
      year: telemetry.user.year,
      authoredPRs,
    });

    const languageMix = computeLanguageMix({ telemetry });
    const flags = computeFlags(behavior);

    // Privacy-safe response: no repository names/URLs returned.
    return NextResponse.json({
      login,
      generatedAt: now.toISOString(),
      summary: {
        activity: behavior.activity,
        contribution_pattern: {
          total_repositories_contributed: behavior.contribution_pattern.total_repositories_contributed,
          total_commits_all_repos: behavior.contribution_pattern.total_commits_all_repos,
          repository_entropy_score: behavior.contribution_pattern.repository_entropy_score,
          contribution_distribution: behavior.contribution_pattern.contribution_distribution,
        },
        collaboration: behavior.collaboration,
        languageMix,
        flags,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to compute summary";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

