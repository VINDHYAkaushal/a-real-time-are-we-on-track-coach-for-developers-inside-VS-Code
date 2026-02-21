import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { graphql } from "@octokit/graphql";
import type { NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";
import { fetchGitHubTelemetry } from "@/lib/githubTelemetry";
import { computeBuildScore } from "@/lib/buildScore";

export async function POST(req: NextRequest) {
  const token = await getToken({ req });
  const accessToken = token?.accessToken;
  const userId = token?.sub;

  if (!userId || !accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const viewer = await graphql<{ viewer: { login: string } }>(
    `query ViewerLogin { viewer { login } }`,
    { headers: { authorization: `token ${accessToken}` } },
  );

  const login = viewer.viewer.login;

  const telemetry = await fetchGitHubTelemetry({ login, accessToken });
  const scored = computeBuildScore(telemetry);
  const profile = {
    login: telemetry.user.login,
    name: telemetry.user.name,
    avatarUrl: telemetry.user.avatarUrl,
    url: telemetry.user.url,
  };

  await prisma.snapshot.create({
    data: {
      userId,
      username: login,
      buildScore: scored.buildScore,
      subScores: scored.subScores,
      metrics: { ...scored.metrics, profile },
      languageMix: scored.languageMix,
      topArtifacts: scored.topArtifacts,
      calendar: scored.calendar,
      version: 1,
    },
  });

  return NextResponse.json({
    ok: true,
    username: login,
    buildScore: scored.buildScore,
    computedAt: new Date().toISOString(),
  });
}

