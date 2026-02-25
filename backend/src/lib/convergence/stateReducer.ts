/**
 * Convergence Engine — State reduction: map IntentEvent[] → OptimizerState.
 * Deterministic heuristics; all metrics and mode on 0.0–1.0 scale.
 */

import type {
  IntentEvent,
  OptimizerState,
  OptimizerEvidence,
  OptimizerTrajectoryPoint,
  SessionMode,
  IntentPred,
  DiagnosticsSnapshotEvent,
  GitDiffSnapshotEvent,
  CommandRanEvent,
  AcceptanceEvent,
} from './types';
import { INITIAL_OPTIMIZER_STATE } from './types';

// --- Constants for heuristics -------------------------------------------------

const MAX_CHURN_FOR_COST = 500;
const MAX_CHURN_FOR_DRIFT = 300;
const LEVERAGE_SMA_WINDOW = 3;
const STALLED_TIME_WINDOW_MS = 90_000;
const SIMILARITY_CONSECUTIVE_SNAPSHOTS = 3;

// --- Helpers -------------------------------------------------------------------

function getDiagnosticsEvents(events: IntentEvent[]): DiagnosticsSnapshotEvent[] {
  return events.filter((e): e is DiagnosticsSnapshotEvent => e.type === 'DIAGNOSTICS');
}

function getGitDiffEvents(events: IntentEvent[]): GitDiffSnapshotEvent[] {
  return events.filter((e): e is GitDiffSnapshotEvent => e.type === 'GIT_DIFF');
}

function getCommandRanEvents(events: IntentEvent[]): CommandRanEvent[] {
  return events.filter((e): e is CommandRanEvent => e.type === 'COMMAND_RAN');
}

function getAcceptanceEvents(events: IntentEvent[]): AcceptanceEvent[] {
  return events.filter((e): e is AcceptanceEvent => e.type === 'ACCEPTANCE');
}

function fingerprint(top: Array<{ file: string; message: string }>): string {
  return top.map((t) => `${t.file}:${t.message}`).sort().join('|');
}

// --- Task 1: Base metrics ------------------------------------------------------

function calculateProgress(
  events: IntentEvent[],
  prevState: OptimizerState
): number {
  const acceptance = getAcceptanceEvents(events);
  if (acceptance.length > 0) return 1.0;

  const commands = getCommandRanEvents(events);
  const lastSuccess = commands.find((c) => c.exit_code === 0);
  if (lastSuccess) {
    const earlierFail = commands.find((c) => c.timestamp < lastSuccess.timestamp && c.exit_code !== 0);
    if (earlierFail) return 1.0;
  }

  const diag = getDiagnosticsEvents(events);
  if (diag.length < 2) return prevState.progress ?? 0;

  const sorted = [...diag].sort((a, b) => a.timestamp - b.timestamp);
  const prev = sorted[sorted.length - 2];
  const curr = sorted[sorted.length - 1];
  const prevErrors = prev.errors;
  const currentErrors = curr.errors;
  const errorDelta = prevErrors - currentErrors;

  if (errorDelta <= 0) return 0.0;
  const divisor = Math.max(prevErrors, 1);
  return Math.min(errorDelta / divisor, 1.0);
}

function calculateCost(events: IntentEvent[]): number {
  const diffs = getGitDiffEvents(events);
  const totalChurn = diffs.reduce((sum, d) => sum + d.insertions + d.deletions, 0);
  return Math.min(totalChurn / MAX_CHURN_FOR_COST, 1.0);
}

function calculateSimilarity(events: IntentEvent[]): number {
  const diag = getDiagnosticsEvents(events);
  const sorted = [...diag].sort((a, b) => a.timestamp - b.timestamp);
  if (sorted.length < SIMILARITY_CONSECUTIVE_SNAPSHOTS) return 0.0;

  const diffs = getGitDiffEvents(events);
  const diffTimestamps = new Set(diffs.map((d) => d.timestamp));

  for (let i = 0; i <= sorted.length - SIMILARITY_CONSECUTIVE_SNAPSHOTS; i++) {
    const slice = sorted.slice(i, i + SIMILARITY_CONSECUTIVE_SNAPSHOTS);
    const fp = fingerprint(slice[0].top);
    if (fp === '' || slice.some((s) => fingerprint(s.top) !== fp)) continue;

    const rangeStart = slice[0].timestamp;
    const rangeEnd = slice[slice.length - 1].timestamp;
    const hasDiffInRange = [...diffTimestamps].some((ts) => ts >= rangeStart && ts <= rangeEnd);
    if (hasDiffInRange) return 1.0;
  }
  return 0.0;
}

function calculateDrift(events: IntentEvent[]): number {
  if (events.length === 0) return 0.0;

  const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp);
  const lastCheckIndex = sorted.findLastIndex(
    (e) => e.type === 'COMMAND_RAN' || e.type === 'DIAGNOSTICS'
  );
  const fromIndex = lastCheckIndex < 0 ? 0 : lastCheckIndex + 1;
  const after = sorted.slice(fromIndex);
  const churnSince = after
    .filter((e): e is GitDiffSnapshotEvent => e.type === 'GIT_DIFF')
    .reduce((sum, d) => sum + d.insertions + d.deletions, 0);
  return Math.min(churnSince / MAX_CHURN_FOR_DRIFT, 1.0);
}

// --- Task 2: Leverage with SMA -------------------------------------------------

function calculateLeverageRaw(progress: number, cost: number, drift: number, similarity: number): number {
  const raw = progress - cost * 0.4 - drift * 0.4 - similarity * 0.2;
  return Math.max(0, Math.min(raw, 1.0));
}

function smoothLeverage(
  rawLeverage: number,
  prevState: OptimizerState
): number {
  const trail = prevState.trajectory.slice(-(LEVERAGE_SMA_WINDOW - 1));
  const values = [...trail.map((t) => t.leverage), rawLeverage].slice(-LEVERAGE_SMA_WINDOW);
  const sum = values.reduce((a, b) => a + b, 0);
  return sum / values.length;
}

// --- Task 3: SessionMode -------------------------------------------------------

function isStalled(
  events: IntentEvent[],
  progress: number,
  cost: number
): boolean {
  if (cost >= 0.1 || progress > 0) return false;
  const now = events.length > 0 ? Math.max(...events.map((e) => e.timestamp)) : 0;
  const cutoff = now - STALLED_TIME_WINDOW_MS;
  const recent = events.filter((e) => e.timestamp >= cutoff);
  const recentAccept = recent.some((e) => e.type === 'ACCEPTANCE');
  const recentSuccess = recent.some(
    (e) => e.type === 'COMMAND_RAN' && (e as CommandRanEvent).exit_code === 0
  );
  const recentDiag = getDiagnosticsEvents(recent);
  const errorReduced =
    recentDiag.length >= 2 &&
    recentDiag[recentDiag.length - 1].errors < recentDiag[recentDiag.length - 2].errors;
  if (recentAccept || recentSuccess || errorReduced) return false;
  return true;
}

function getSessionMode(
  leverage: number,
  progress: number,
  similarity: number,
  drift: number,
  cost: number,
  events: IntentEvent[]
): SessionMode {
  if (similarity >= 0.8 && progress < 0.2) return 'Looping';
  if (drift >= 0.8 && progress < 0.2) return 'Drifting';
  if (isStalled(events, progress, cost)) return 'Stalled';
  if (leverage >= 0.5) return 'OnTrack';
  return 'Stalled';
}

function buildEvidence(
  cost: number,
  similarity: number,
  drift: number,
  diagnostics: DiagnosticsSnapshotEvent[]
): OptimizerEvidence[] {
  const evidence: OptimizerEvidence[] = [];
  if (drift > 0.8) {
    evidence.push({
      label: '200+ lines changed without running tests',
      metric: 'high_drift',
      value: Math.min(drift, 1.0),
    });
  }
  if (similarity > 0.8) {
    evidence.push({
      label: 'Same errors persisting across edits',
      metric: 'high_similarity',
      value: Math.min(similarity, 1.0),
    });
  }
  if (cost > 0.8) {
    evidence.push({
      label: 'High code churn in window',
      metric: 'high_churn',
      value: Math.min(cost, 1.0),
    });
  }
  const recentDiag = diagnostics.slice(-2);
  if (
    recentDiag.length === 2 &&
    recentDiag[1].errors > recentDiag[0].errors &&
    recentDiag[1].errors >= 3
  ) {
    evidence.push({
      label: 'Error count increased sharply',
      metric: 'error_spike',
      value: Math.min((recentDiag[1].errors - recentDiag[0].errors) / 10, 1.0),
    });
  }
  return evidence;
}

function inferIntent(
  events: IntentEvent[],
  mode: SessionMode
): { intent_pred: IntentPred; intent_confidence: number } {
  const acceptance = getAcceptanceEvents(events);
  const commands = getCommandRanEvents(events);
  const diag = getDiagnosticsEvents(events);
  const diffs = getGitDiffEvents(events);

  if (acceptance.length > 0 || commands.some((c) => c.kind === 'test' && c.exit_code === 0)) {
    return { intent_pred: 'Validate', intent_confidence: 0.9 };
  }
  if (diag.length > 0 && diag[diag.length - 1].errors > 0 && mode === 'Looping') {
    return { intent_pred: 'Debug', intent_confidence: 0.85 };
  }
  if (diffs.length > 0 && commands.length === 0 && diag.length === 0) {
    return { intent_pred: 'Implement', intent_confidence: 0.7 };
  }
  if (diffs.length === 0 && diag.length === 0 && commands.length === 0) {
    return { intent_pred: 'Explore', intent_confidence: 0.5 };
  }
  if (diag.length > 0 && diag[diag.length - 1].errors > 0) {
    return { intent_pred: 'Debug', intent_confidence: 0.75 };
  }
  return { intent_pred: 'Implement', intent_confidence: 0.5 };
}

function getNudge(
  mode: SessionMode,
  drift: number,
  similarity: number,
  progress: number
): { kind: string; message: string } | null {
  if (mode === 'Looping') {
    return {
      kind: 'loop',
      message: 'Same errors persisting—try a different fix or run the linter for details.',
    };
  }
  if (mode === 'Drifting') {
    return {
      kind: 'drift',
      message: 'Run tests or build to see if your changes work before adding more.',
    };
  }
  if (mode === 'Stalled' && progress === 0) {
    return {
      kind: 'stalled',
      message: 'No progress lately—run tests or make a small change to get feedback.',
    };
  }
  if (drift >= 0.6 && drift < 0.8) {
    return {
      kind: 'drift_risk',
      message: 'You’ve made a lot of edits without running checks. Consider running tests.',
    };
  }
  if (similarity >= 0.6 && similarity < 0.8) {
    return {
      kind: 'similarity_risk',
      message: 'Errors look similar to earlier. Try a different approach or refresh diagnostics.',
    };
  }
  return null;
}

// --- Public API ----------------------------------------------------------------

/**
 * Maps the current window of IntentEvents and previous OptimizerState
 * to a single normalized OptimizerState (all metrics 0.0–1.0).
 */
export function calculateNextState(
  events: IntentEvent[],
  prevState: OptimizerState = INITIAL_OPTIMIZER_STATE
): OptimizerState {
  const progress = calculateProgress(events, prevState);
  const cost = calculateCost(events);
  const similarity = calculateSimilarity(events);
  const drift = calculateDrift(events);

  const rawLeverage = calculateLeverageRaw(progress, cost, drift, similarity);
  const leverage = smoothLeverage(rawLeverage, prevState);

  const mode = getSessionMode(leverage, progress, similarity, drift, cost, events);
  const prevMode = prevState.trajectory.length > 0
    ? prevState.trajectory[prevState.trajectory.length - 1].mode
    : prevState.mode;
  const pivot = prevMode === 'Looping' && mode === 'OnTrack';

  const diagnostics = getDiagnosticsEvents(events);
  const evidence = buildEvidence(cost, similarity, drift, diagnostics);
  const { intent_pred, intent_confidence } = inferIntent(events, mode);
  const nudge = getNudge(mode, drift, similarity, progress);

  const point: OptimizerTrajectoryPoint = {
    ts: events.length > 0 ? Math.max(...events.map((e) => e.timestamp)) : Date.now(),
    leverage,
    mode,
    pivot,
  };
  const trajectory = [...prevState.trajectory, point].slice(-50);

  return {
    leverage,
    progress,
    cost,
    similarity,
    drift,
    mode,
    intent_pred,
    intent_confidence,
    evidence,
    nudge,
    trajectory,
  };
}
