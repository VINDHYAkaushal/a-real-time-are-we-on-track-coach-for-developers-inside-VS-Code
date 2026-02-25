/**
 * Convergence Engine — Public API.
 */

export {
  calculateNextState,
} from './stateReducer';

export type {
  IntentEvent,
  FileActivitySnapshotEvent,
  GitDiffSnapshotEvent,
  DiagnosticsSnapshotEvent,
  CommandRanEvent,
  AcceptanceEvent,
  BaseEvent,
  OptimizerState,
  OptimizerEvidence,
  OptimizerTrajectoryPoint,
  SessionMode,
  IntentPred,
} from './types';

export { INITIAL_OPTIMIZER_STATE } from './types';
