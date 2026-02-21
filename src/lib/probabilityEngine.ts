/**
 * Probability Engine v0: hand-tuned heuristics.
 * Inputs: trajectory label, resume fields (manual), actions completed.
 * Outputs: baseline probability + "+Δ" per action.
 */

import config from "@/data/probability-config.json";

const baselineByTrajectory = config.probability.baselineByTrajectory as Record<string, number>;
const resumeFieldImpact = config.probability.resumeFieldImpact as Record<string, number>;
const actions = config.probability.actions as Array<{
  id: string;
  label: string;
  delta: number;
  description: string;
}>;

export type ResumeFields = {
  hasProjects?: boolean;
  hasRelevantExperience?: boolean;
  hasEducationMatch?: boolean;
  hasRecommendations?: boolean;
};

export type ProbabilityInput = {
  trajectoryLabel: string;
  resumeFields?: ResumeFields;
  completedActionIds?: string[];
};

export type ActionDelta = {
  actionId: string;
  label: string;
  delta: number;
  description: string;
  applied: boolean;
};

export type ProbabilityResult = {
  baselineProbability: number;
  probabilityAfterActions: number;
  deltas: ActionDelta[];
  resumeContribution: number;
  formula: string;
};

export function computeProbability(input: ProbabilityInput): ProbabilityResult {
  const { trajectoryLabel, resumeFields = {}, completedActionIds = [] } = input;
  const baseline = baselineByTrajectory[trajectoryLabel] ?? 0.1;

  let resumeContribution = 0;
  for (const [key, value] of Object.entries(resumeFields)) {
    const impact = resumeFieldImpact[key];
    if (impact != null && value) resumeContribution += impact;
  }
  resumeContribution = Math.min(0.25, resumeContribution);

  const completedSet = new Set(completedActionIds);
  const deltas: ActionDelta[] = actions.map((a) => ({
    actionId: a.id,
    label: a.label,
    delta: a.delta,
    description: a.description,
    applied: completedSet.has(a.id),
  }));

  const totalDelta = deltas.filter((d) => d.applied).reduce((sum, d) => sum + d.delta, 0);
  const probabilityAfterActions = Math.max(
    0,
    Math.min(1, baseline + resumeContribution + totalDelta),
  );

  return {
    baselineProbability: Math.round((baseline + resumeContribution) * 1000) / 1000,
    probabilityAfterActions: Math.round(probabilityAfterActions * 1000) / 1000,
    deltas,
    resumeContribution: Math.round(resumeContribution * 1000) / 1000,
    formula:
      "P = baseline(trajectory) + resume_fields_impact + sum(delta per completed action)",
  };
}
