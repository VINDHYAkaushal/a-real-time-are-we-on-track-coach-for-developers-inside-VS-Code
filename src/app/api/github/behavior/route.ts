import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

import { fetchGitHubTelemetry } from "@/lib/githubTelemetry";
import { buildDeveloperBehavior } from "@/lib/githubBehavior";
import { fetchAuthoredPullRequests } from "@/lib/githubPullRequests";

export const dynamic = "force-dynamic";

function parseUsers(searchParams: URLSearchParams): string[] {
  const usersParam = (searchParams.get("users") ?? "").trim();
  if (!usersParam) return [];
  return usersParam
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const chunkResults = await Promise.all(chunk.map(fn));
    results.push(...chunkResults);
  }
  return results;
}

export async function GET(req: NextRequest) {
  const token = await getToken({ req });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const users = parseUsers(req.nextUrl.searchParams);
  if (users.length === 0) {
    return NextResponse.json(
      { error: "Missing required query: users (comma-separated GitHub usernames)" },
      { status: 400 },
    );
  }

  const now = new Date();
  const prSince = new Date(now);
  prSince.setDate(prSince.getDate() - 365);

  const developers = await mapLimit(users, 3, async (login) => {
    const telemetry = await fetchGitHubTelemetry({ login, accessToken });

    // PR search: cap to protect rate limits; still enough for meaningful stats.
    const authoredPRs = await fetchAuthoredPullRequests({
      login,
      accessToken,
      createdSinceISO: prSince.toISOString(),
      maxItems: 250,
    });

    return buildDeveloperBehavior({
      devId: login,
      now,
      halfYear: telemetry.user.halfYear,
      year: telemetry.user.year,
      authoredPRs,
    });
  });

  return NextResponse.json({ developers });
}

