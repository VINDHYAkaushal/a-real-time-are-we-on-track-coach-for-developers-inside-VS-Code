/**
 * Backend State Reducer — Lightweight aggregator.
 * Trusts extension-provided OPTIMIZER_STATE_SNAPSHOT for convergence metrics.
 * Only adds lightweight extras that the client does not compute.
 */

import type {
  IntentEvent,
  OptimizerState,
  OptimizerEvidence,
  OptimizerTrajectoryPoint,
  SessionMode,
  IntentPred,
} from './types';
import { INITIAL_OPTIMIZER_STATE } from './types';

/**
 * Very simple intent guess — only used when we want backend-specific hints
 * (extension does not compute intent_pred at all).
 */
function guessIntent(events: IntentEvent[]): { intent_pred: IntentPred; confidence: number } {
  const hasGreenValidation = events.some(
    e =>
      e.type === 'COMMAND_RAN' &&
      e.exit_code === 0 &&
      ['test', 'build', 'lint', 'typecheck'].includes(e.kind)
  );

  const hasAcceptance = events.some(e => e.type === 'ACCEPTANCE');

  const hasErrors = events.some(
    e => e.type === 'DIAGNOSTICS' && (e.errors ?? 0) > 0
  );

  if (hasGreenValidation || hasAcceptance) {
    return { intent_pred: 'Validate', confidence: 0.88 };
  }

  if (hasErrors) {
    return { intent_pred: 'Debug', confidence: 0.80 };
  }

  return { intent_pred: 'Implement', confidence: 0.65 };
}

/**
 * Main reducer: prefers values from the latest client snapshot,
 * only enriches with backend-only extras.
 */
export function calculateNextState(
  events: IntentEvent[],
  previous: OptimizerState = INITIAL_OPTIMIZER_STATE
): OptimizerState {
  if (events.length === 0) {
    return INITIAL_OPTIMIZER_STATE;
  }

  // Find the most recent snapshot sent by the extension
  const snapshots = events
    .filter(e => e.type === 'OPTIMIZER_STATE_SNAPSHOT')
    .sort((a, b) => b.timestamp - a.timestamp);

  const latestSnapshot = snapshots[0]?.payload as Partial<OptimizerState> | undefined;

  // Base state = latest client snapshot (if any) + fallback to previous
  const base: OptimizerState = {
    ...previous,
    ...(latestSnapshot || {}),
  };

  // Only add fields that the extension does NOT provide
  const { intent_pred, confidence } = guessIntent(events);

  // Minimal trajectory update — just append timestamp if missing
  const latestTs = Math.max(...events.map(e => e.timestamp), Date.now());
  const lastPoint: OptimizerTrajectoryPoint = {
    ts: latestTs,
    leverage: base.leverage ?? 0.5,
    mode: base.mode ?? 'OnTrack',
    pivot: false, // extension already handles real pivots
  };

  return {
    ...base,
    // Trust extension for these (or use previous if no snapshot yet)
    mode: base.mode ?? 'OnTrack',
    explanationCodes: base.explanationCodes ?? [],
    leverage: base.leverage ?? 0.5,
    progress: base.progress ?? 0,
    cost: base.cost ?? 0,
    similarity: base.similarity ?? 0,
    drift: base.drift ?? 0,
    trajectory: [...(base.trajectory || []), lastPoint].slice(-50),

    // Backend-only or enriched fields
    intent_pred,
    intent_confidence: confidence,

    // Optional / future — keep empty unless dashboard really needs them
    evidence: [] as OptimizerEvidence[],
    nudge: null,
  };
}