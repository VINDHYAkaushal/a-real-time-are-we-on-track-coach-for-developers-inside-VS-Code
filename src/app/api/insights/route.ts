import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { fetchVizSamples } from "@/lib/vizSamples";
import { computeBuildScoreFromViz } from "@/lib/buildScoreFromViz";
import { computeTrajectory } from "@/lib/trajectoryEngine";
import {
  computeProbability,
  type ResumeFields,
} from "@/lib/probabilityEngine";

export const dynamic = "force-dynamic";

type InsightsQuery = {
  users: string;
  resumeFields?: string;
  actionIds?: string;
};

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const usersParam = searchParams.get("users");
  if (!usersParam?.trim()) {
    return NextResponse.json(
      { error: "Missing required query: users (comma-separated GitHub usernames)" },
      { status: 400 },
    );
  }

  const users = usersParam.split(",").map((u) => u.trim()).filter(Boolean);
  let resumeFields: ResumeFields = {};
  try {
    const rf = searchParams.get("resumeFields");
    if (rf) resumeFields = JSON.parse(rf) as ResumeFields;
  } catch {
    // ignore invalid JSON
  }
  const actionIds = searchParams.get("actionIds")
    ? searchParams.get("actionIds")!.split(",").map((id) => id.trim()).filter(Boolean)
    : [];

  let rows;
  try {
    rows = await fetchVizSamples(users);
  } catch (err) {
    const message = err instanceof Error ? err.message : "viz-samples fetch failed";
    return NextResponse.json(
      { error: "Failed to fetch viz-samples", detail: message },
      { status: 502 },
    );
  }

  const results = rows.map((row) => {
    const buildScoreResult = computeBuildScoreFromViz(row);
    const trajectoryResult = computeTrajectory(row);
    const probabilityResult = computeProbability({
      trajectoryLabel: trajectoryResult.primary,
      resumeFields,
      completedActionIds: actionIds,
    });

    return {
      dev_id: row.dev_id,
      role: row.role,
      skills: row.skills,
      buildScore: buildScoreResult.buildScore,
      subScores: buildScoreResult.subScores,
      trajectory: {
        primary: trajectoryResult.primary,
        alternates: trajectoryResult.alternates,
        confidence: trajectoryResult.confidence,
        scoresByTrajectory: trajectoryResult.scoresByTrajectory,
      },
      probability: {
        baselineProbability: probabilityResult.baselineProbability,
        probabilityAfterActions: probabilityResult.probabilityAfterActions,
        resumeContribution: probabilityResult.resumeContribution,
        deltas: probabilityResult.deltas,
        formula: probabilityResult.formula,
      },
    };
  });

  return NextResponse.json({
    users: users,
    resumeFields,
    actionIds,
    results,
  });
}
