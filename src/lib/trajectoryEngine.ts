/**
 * Trajectory Engine: deterministic scoring, no ML.
 * Output: 1 primary trajectory label + 3 alternates + confidence scores.
 */

import type { VizSampleRow } from "@/lib/vizSamples";
import config from "@/data/probability-config.json";

const trajectories = config.trajectories as string[];
const rules = config.trajectoryRules as Record<
  string,
  {
    weights: Record<string, number>;
    skillHints?: string[];
  }
>;

export type TrajectoryResult = {
  primary: string;
  alternates: [string, string, string];
  confidence: number;
  scoresByTrajectory: Record<string, number>;
};

function norm100(v: number): number {
  return Math.max(0, Math.min(100, typeof v === "number" && !Number.isNaN(v) ? v : 0)) / 100;
}

function skillMatch(skills: string[], role: string | null, hints: string[]): number {
  const tokens = new Set([
    ...skills.map((s) => s.toLowerCase().trim()),
    ...(role ? [role.toLowerCase().trim()] : []),
  ]);
  if (tokens.size === 0 || !hints?.length) return 0;
  const hits = hints.filter((h) => {
    const hLower = h.toLowerCase();
    return Array.from(tokens).some((t) => t.includes(hLower) || hLower.includes(t));
  }).length;
  return Math.min(1, hits / Math.max(1, hints.length));
}

export function computeTrajectory(row: VizSampleRow): TrajectoryResult {
  const c = norm100(row.consistency);
  const v = norm100(row.velocity);
  const b = norm100(row.breadth);
  const d = norm100(row.depth);
  const co = norm100(row.community);
  const subs: Record<string, number> = { consistency: c, velocity: v, breadth: b, depth: d, community: co };

  const scoresByTrajectory: Record<string, number> = {};
  for (const label of trajectories) {
    const rule = rules[label];
    if (!rule?.weights) {
      scoresByTrajectory[label] = 0;
      continue;
    }
    let score = 0;
    for (const [dim, w] of Object.entries(rule.weights)) {
      const val = subs[dim as keyof typeof subs];
      if (typeof val === "number") score += w * val;
    }
    const hints = rule.skillHints ?? [];
    const match = skillMatch(row.skills ?? [], row.role ?? null, hints);
    score += 0.15 * match; // cap skill bonus at 0.15
    scoresByTrajectory[label] = Math.max(0, Math.min(1, score));
  }

  const ordered = [...trajectories].sort(
    (a, b) => (scoresByTrajectory[b] ?? 0) - (scoresByTrajectory[a] ?? 0),
  );
  const primary = ordered[0] ?? trajectories[0];
  const alternates: [string, string, string] = [
    ordered[1] ?? trajectories[1] ?? primary,
    ordered[2] ?? trajectories[2] ?? primary,
    ordered[3] ?? trajectories[3] ?? primary,
  ];
  const primaryScore = scoresByTrajectory[primary] ?? 0;
  const secondScore = scoresByTrajectory[alternates[0]] ?? 0;
  const gap = primaryScore - secondScore;
  const confidence = Math.max(0.2, Math.min(0.98, primaryScore * 0.7 + gap * 0.5 + 0.2));

  return {
    primary,
    alternates,
    confidence: Math.round(confidence * 100) / 100,
    scoresByTrajectory: Object.fromEntries(
      Object.entries(scoresByTrajectory).map(([k, v]) => [k, Math.round(v * 100) / 100]),
    ),
  };
}
