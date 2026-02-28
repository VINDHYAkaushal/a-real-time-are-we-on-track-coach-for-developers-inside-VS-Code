import { useEffect, useMemo, useState } from "react";
import { Activity, Clock, FolderOpen } from "lucide-react";
import { PromptLeveragePanel } from "./components/PromptLeveragePanel";

declare global {
  // VS Code webview global
  // eslint-disable-next-line no-var
  var acquireVsCodeApi: undefined | (() => { postMessage: (msg: any) => void });
}

type OptimizerState = {
  mode?: string;
  actionRecommendation?: "keep_coding" | "checkpoint_now";
  workPhase?: "executing" | "idle" | "checkpointing";
  pConvergingRaw?: number;
  pConverging?: number;
  validation?: { kind?: string; ageMs?: number | null };
  trajectory?: Array<{ step?: number; p?: number; mode?: string }>;
  backgroundTrackingEnabled?: boolean;
  churn?: number;
  tuning?: {
    canonicalPresetId?: string;
    presetId?: string;
    signal?: {
      momentum?: {
        baseClean?: number;
        baseDirty?: number;
        cleanBonus?: number;
        center?: number;
        contrast?: number;
        smoothingAlpha?: number;
        roundingStepTenths?: number;
      };
      convergence?: {
        gain?: number;
        knee?: number;
        similarityWindowSteps?: number;
        similarityWeight?: number;
        stalenessWeightIdle?: number;
        stalenessWeightExecuting?: number;
        smoothingAlpha?: number;
      };
    };
    detector?: {
      sensitivity?: number;
      blend?: number;
      evidenceRequired?: number;
      cooldownSec?: number;
      stickiness?: number;
      intervention?: "gentle" | "medium" | "hard";
    };
  };
};

type PanelGoal = {
  name: string;
  progress: number;
  timeSpent: string;
  filesModified: number;
  leverageTrend: number[];
};

type PanelData = {
  globalProgress: number;
  goals: PanelGoal[];
  currentGoalIndex: number;
};

type Driver = { icon: React.ReactNode; text: string; intensity: "high" | "medium" | "low"; direction: "up" | "down" | "neutral" };

function clamp01(x: unknown) {
  const n = typeof x === "number" ? x : 0;
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
}

function contrastMidband01(pRaw: number) {
  // Display-only curve: stretch mid-band so the convergence trend has visible variance.
  // Keeps Direction based on raw p via pRaw field.
  const center = 0.58;
  const k = 1.2; // canonical v2: reduce visual jitter; tuning can override later
  const contrasted = clamp01(center + (pRaw - center) * k);
  // Never make lows look worse than the underlying score.
  return Math.max(clamp01(pRaw), contrasted);
}

function fmtAge(ms: number | null | undefined) {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "—";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h`;
}

export function VscodeApp() {
  const vscodeApi = useMemo(() => {
    try {
      return typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : null;
    } catch {
      return null;
    }
  }, []);

  const [state, setState] = useState<OptimizerState | null>(null);
  const [data, setData] = useState<PanelData | null>(null);

  useEffect(() => {
    if (!vscodeApi) return;
    const onMsg = (event: MessageEvent) => {
      const msg = event?.data;
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "state") setState(msg.state ?? null);
      if (msg.type === "data") setData(msg.data ?? null);
    };
    window.addEventListener("message", onMsg);
    vscodeApi.postMessage({ type: "ready" });
    return () => window.removeEventListener("message", onMsg);
  }, [vscodeApi]);

  const curGoal = (() => {
    const goals = Array.isArray(data?.goals) ? data!.goals : [];
    const idx = typeof data?.currentGoalIndex === "number" ? data.currentGoalIndex : 0;
    return goals.length ? goals[Math.max(0, Math.min(goals.length - 1, idx))] : null;
  })();

  const mode = state?.mode === "Looping" ? "thrashing" : state?.mode === "Drifting" ? "drifting" : "on-track";
  const status = state?.workPhase === "checkpointing" ? "CHECKPOINTING" : state?.workPhase === "idle" ? "IDLE" : "EXECUTING";

  const trend = Array.isArray(curGoal?.leverageTrend) ? curGoal!.leverageTrend : [];
  const momentum = trend.length ? Math.round(Number(trend[trend.length - 1]) || 0) : 0;
  const convergence = Math.round(clamp01(state?.pConverging) * 100);
  const tuning = state?.tuning ?? null;

  const validationKind = state?.validation?.kind ?? "none";
  const validationAge = state?.validation?.ageMs ?? null;
  const validationLabel = validationKind === "tests_green" ? "Tests green" : validationKind === "validated" ? "Validated" : validationKind === "soft" ? "Soft" : "No validation";

  const drivers: Driver[] = [
    {
      icon: <Activity className="w-3.5 h-3.5" />,
      text: (state?.churn ?? 0) > 1200 ? "Diffuse rewrite" : "Focused edits",
      intensity: (state?.churn ?? 0) > 1200 ? "medium" : "low",
      direction: (state?.churn ?? 0) > 1200 ? "down" : "up",
    },
    {
      icon: <Clock className="w-3.5 h-3.5" />,
      text: `${validationLabel} ${validationKind === "none" ? fmtAge(validationAge) : fmtAge(validationAge)}`,
      intensity: validationKind === "none" ? "high" : "low",
      direction: validationKind === "none" ? "down" : "up",
    },
    {
      icon: <FolderOpen className="w-3.5 h-3.5" />,
      text: `${curGoal?.filesModified ?? 0} files modified`,
      intensity: (curGoal?.filesModified ?? 0) >= 4 ? "medium" : "low",
      direction: "neutral",
    },
  ];

  const trajectoryData =
    Array.isArray(state?.trajectory) && state!.trajectory.length
      ? state!.trajectory.slice(-12).map((t) => ({
          pRaw: clamp01(t.p),
          p: contrastMidband01(clamp01(t.p)),
          mode: t.mode === "Looping" ? "thrashing" : t.mode === "Drifting" ? "drifting" : "on-track",
        }))
      : [];

  const actionRecommendation =
    state?.actionRecommendation === "checkpoint_now" ? "checkpoint_now" : null;

  const bgEnabled = !!state?.backgroundTrackingEnabled;

  return (
    <PromptLeveragePanel
      model={{
        status,
        mode,
        momentum,
        convergence,
        actionRecommendation,
        momentumMicro: trend.slice(-12),
        trajectoryData,
        drivers,
        stats: {
          filesTouchedRecent: null,
          filesTouchedSession: curGoal?.filesModified ?? 0,
          churnLastStep: typeof state?.churn === "number" ? state!.churn : null,
          churnLast2Min: null,
          validationAge: validationKind === "none" ? fmtAge(validationAge) : fmtAge(validationAge),
          modeStreak: null,
        },
        backgroundTrackingEnabled: bgEnabled,
        tuning: {
          canonicalPresetId: typeof tuning?.canonicalPresetId === "string" ? tuning.canonicalPresetId : "balanced_v2",
          presetId: typeof tuning?.presetId === "string" ? tuning.presetId : "balanced_v2",
          signal: {
            momentum: {
              baseClean: typeof tuning?.signal?.momentum?.baseClean === "number" ? tuning.signal.momentum.baseClean : 42,
              baseDirty: typeof tuning?.signal?.momentum?.baseDirty === "number" ? tuning.signal.momentum.baseDirty : 20,
              cleanBonus: typeof tuning?.signal?.momentum?.cleanBonus === "number" ? tuning.signal.momentum.cleanBonus : 3,
              center: typeof tuning?.signal?.momentum?.center === "number" ? tuning.signal.momentum.center : 58,
              contrast: typeof tuning?.signal?.momentum?.contrast === "number" ? tuning.signal.momentum.contrast : 205,
              smoothingAlpha: typeof tuning?.signal?.momentum?.smoothingAlpha === "number" ? tuning.signal.momentum.smoothingAlpha : 30,
              roundingStepTenths:
                typeof tuning?.signal?.momentum?.roundingStepTenths === "number" ? tuning.signal.momentum.roundingStepTenths : 1,
            },
            convergence: {
              gain: typeof tuning?.signal?.convergence?.gain === "number" ? tuning.signal.convergence.gain : 220,
              knee: typeof tuning?.signal?.convergence?.knee === "number" ? tuning.signal.convergence.knee : 55,
              similarityWindowSteps:
                typeof tuning?.signal?.convergence?.similarityWindowSteps === "number" ? tuning.signal.convergence.similarityWindowSteps : 6,
              similarityWeight:
                typeof tuning?.signal?.convergence?.similarityWeight === "number" ? tuning.signal.convergence.similarityWeight : 160,
              stalenessWeightIdle:
                typeof tuning?.signal?.convergence?.stalenessWeightIdle === "number" ? tuning.signal.convergence.stalenessWeightIdle : 90,
              stalenessWeightExecuting:
                typeof tuning?.signal?.convergence?.stalenessWeightExecuting === "number"
                  ? tuning.signal.convergence.stalenessWeightExecuting
                  : 35,
              smoothingAlpha:
                typeof tuning?.signal?.convergence?.smoothingAlpha === "number" ? tuning.signal.convergence.smoothingAlpha : 25,
            },
          },
          detector: {
            sensitivity: typeof tuning?.detector?.sensitivity === "number" ? tuning.detector.sensitivity : 55,
            blend: typeof tuning?.detector?.blend === "number" ? tuning.detector.blend : 45,
            evidenceRequired: typeof tuning?.detector?.evidenceRequired === "number" ? tuning.detector.evidenceRequired : 2,
            cooldownSec: typeof tuning?.detector?.cooldownSec === "number" ? tuning.detector.cooldownSec : 20,
            stickiness: typeof tuning?.detector?.stickiness === "number" ? tuning.detector.stickiness : 55,
            intervention:
              tuning?.detector?.intervention === "gentle" ||
              tuning?.detector?.intervention === "medium" ||
              tuning?.detector?.intervention === "hard"
                ? tuning.detector.intervention
                : "medium",
          },
        },
      }}
      onToggleBackground={() => vscodeApi?.postMessage({ type: "toggleBackground" })}
      onSetTuning={(key, value) => vscodeApi?.postMessage({ type: "setTuning", key, value })}
      onSetPreset={(presetId) => vscodeApi?.postMessage({ type: "setTuningPreset", presetId })}
    />
  );
}

