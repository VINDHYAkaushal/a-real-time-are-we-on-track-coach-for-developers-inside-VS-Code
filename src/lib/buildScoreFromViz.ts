/**
 * Compute BuildScore from a single viz-samples row using the same formula as buildScore.ts.
 * BuildScore = (Consistency×0.30 + Velocity×0.25 + Breadth×0.20 + Depth×0.15 + Community×0.10) × 10
 */

import type { VizSampleRow } from "@/lib/vizSamples";
import config from "@/data/probability-config.json";

const weights = config.buildScore.weights as {
  consistency: number;
  velocity: number;
  breadth: number;
  depth: number;
  community: number;
};
const scale = (config.buildScore as { scale?: number }).scale ?? 10;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round(n: number): number {
  return Math.round(n);
}

/** Normalize a 0–100 subscore to 0–100 (viz-samples may already be in that range). */
function norm100(v: number): number {
  return clamp(typeof v === "number" && !Number.isNaN(v) ? v : 0, 0, 100);
}

export type BuildScoreFromVizResult = {
  buildScore: number;
  subScores: {
    consistency: number;
    velocity: number;
    breadth: number;
    depth: number;
    community: number;
  };
  formula: string;
};

export function computeBuildScoreFromViz(row: VizSampleRow): BuildScoreFromVizResult {
  const consistency = norm100(row.consistency);
  const velocity = norm100(row.velocity);
  const breadth = norm100(row.breadth);
  const depth = norm100(row.depth);
  const community = norm100(row.community);

  const buildScore =
    (consistency * weights.consistency +
      velocity * weights.velocity +
      breadth * weights.breadth +
      depth * weights.depth +
      community * weights.community) *
    scale;

  return {
    buildScore: round(buildScore),
    subScores: {
      consistency: round(consistency),
      velocity: round(velocity),
      breadth: round(breadth),
      depth: round(depth),
      community: round(community),
    },
    formula: config.buildScore.formula as string,
  };
}
