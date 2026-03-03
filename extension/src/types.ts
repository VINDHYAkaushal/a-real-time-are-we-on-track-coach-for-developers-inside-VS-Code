export type SessionMode = "OnTrack" | "Looping" | "Drifting" | "Stalled" | "Plateauing";

export type CommandKind = "test" | "build" | "lint" | "typecheck" | "format" | "other";

export type IntentEventType =
  | "SESSION_STARTED"
  | "TOKEN_SET"
  | "INTENT_SET"
  | "DIAGNOSTICS_SNAPSHOT"
  | "EDITOR_CHURN_SNAPSHOT"
  | "FILE_CHURN_SNAPSHOT"
  | "EDIT_REGION_SNAPSHOT"
  | "OPTIMIZER_STATE_SNAPSHOT"
  | "GIT_DIFF_SNAPSHOT"
  | "FILE_ACTIVITY_SNAPSHOT"
  | "COMMAND_RAN"
  | "ACCEPTANCE_EVENT"
  | "NUDGE_SHOWN"
  | "NUDGE_DISMISSED";

export type TelemetryEvent = {
  ts: string; // ISO
  type: IntentEventType;
  payload: Record<string, unknown>;
};

export type OptimizerState = {
  mode: SessionMode;
  actionRecommendation: "keep_coding" | "checkpoint_now";
  workPhase: "executing" | "idle" | "checkpointing";
  evidenceLevel: "provisional" | "validated" | "tests_green";
  iteration: number;
  rollingLeverage: number;
  
  // Convergence: raw model score + display score.
  // `pConvergingRaw` is the underlying signal; `pConverging` may be smoothed for stability.
  pConvergingRaw: number; // 0..1, probability-like score
  pConverging: number; // 0..1 (may be smoothed)
  validation: {
    kind: "tests_green" | "validated" | "soft" | "none";
    ageMs: number | null;
  };
  globalIntent: string | null;
  localIntent: string | null;
  similarity: number;
  churn: number; // editor churn (chars inserted+deleted) since last step
  progress: number; // 0..1
  cost: number; // 0..1 (normalized churn)
  note: string;
  trajectory: Array<{ step: number; p: number; pRaw?: number; mode: SessionMode }>;
  backgroundTrackingEnabled: boolean;
  tuning?: {
    canonicalPresetId: string;
    presetId: string;
    signal: {
      momentum: {
        baseClean: number;
        baseDirty: number;
        cleanBonus: number;
        center: number;
        contrast: number;
        smoothingAlpha: number;
        roundingStepTenths: number;
      };
      convergence: {
        gain: number;
        knee: number;
        similarityWindowSteps: number;
        similarityWeight: number;
        stalenessWeightIdle: number;
        stalenessWeightExecuting: number;
        smoothingAlpha: number;
      };
    };
    detector: {
      sensitivity: number;
      blend: number;
      evidenceRequired: number; // 1..3
      cooldownSec: number;
      stickiness: number;
      intervention: "gentle" | "medium" | "hard";
    };
  };
  explanationCodes: string[];
};

