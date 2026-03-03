/**
 * Convergence Engine — Data contracts for IntentEvent stream and OptimizerState output.
 */

export interface BaseEvent {
  id: string;
  timestamp: number;
}

export interface FileActivitySnapshotEvent extends BaseEvent {
  type: 'FILE_ACTIVITY';
  file_path: string;
  ms_active: number;
}

export interface GitDiffSnapshotEvent extends BaseEvent {
  type: 'GIT_DIFF';
  insertions: number;
  deletions: number;
  files_changed: number;
}

export interface DiagnosticsSnapshotEvent extends BaseEvent {
  type: 'DIAGNOSTICS';
  errors: number;
  warnings: number;
  top: Array<{ file: string; message: string }>;
}

export interface CommandRanEvent extends BaseEvent {
  type: 'COMMAND_RAN';
  command: string;
  kind: 'test' | 'build' | 'lint' | 'other';
  exit_code: number;
}

export interface AcceptanceEvent extends BaseEvent {
  type: 'ACCEPTANCE';
  trigger: 'tests_green' | 'manual_accept' | 'pr_opened';
}

export interface OptimizerStateSnapshotEvent {
  type: 'OPTIMIZER_STATE_SNAPSHOT';
  ts: string;                    // or number, match what extension sends
  payload: {
    mode: SessionMode;
    iteration: number;
    rollingLeverage: number;
    pConverging: number;
    similarity: number;
    churn: number;
    progress: number;
    cost: number;
    validation: string;          // or { kind: string; ageMs: number | null }
    // Add any other fields you actually push in extension.ts
  };
}

export type IntentEvent =
  | FileActivitySnapshotEvent
  | GitDiffSnapshotEvent
  | DiagnosticsSnapshotEvent
  | CommandRanEvent
  | AcceptanceEvent
  | OptimizerStateSnapshotEvent;;

export type SessionMode = 'OnTrack' | 'Looping' | 'Drifting' | 'Stalled' | 'Plateauing';
export type IntentPred = 'Explore' | 'Implement' | 'Debug' | 'Validate';

export interface OptimizerEvidence {
  label: string;
  metric: 'high_churn' | 'high_similarity' | 'high_drift' | 'error_spike';
  value: number;
}

export interface OptimizerTrajectoryPoint {
  ts: number;
  leverage: number;
  mode: SessionMode;
  pivot: boolean;
}

export interface OptimizerState {
  leverage: number;
  progress: number;
  cost: number;
  similarity: number;
  drift: number;
  mode: SessionMode;
  intent_pred: IntentPred;
  intent_confidence: number;
  evidence: OptimizerEvidence[];
  nudge: { kind: string; message: string } | null;
  trajectory: OptimizerTrajectoryPoint[];
  explanationCodes: string[];
}

/** Default initial state for the first frame. */
export const INITIAL_OPTIMIZER_STATE: OptimizerState = {
  leverage: 0.5,
  progress: 0,
  cost: 0,
  similarity: 0,
  drift: 0,
  mode: 'OnTrack',
  intent_pred: 'Explore',
  intent_confidence: 0,
  evidence: [],
  nudge: null,
  trajectory: [],
  explanationCodes: [],
};
