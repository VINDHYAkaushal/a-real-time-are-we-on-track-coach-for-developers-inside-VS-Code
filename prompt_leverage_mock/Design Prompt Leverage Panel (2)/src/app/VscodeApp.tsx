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
  pConverging?: number;
  validation?: { kind?: string; ageMs?: number | null };
  trajectory?: Array<{ step?: number; p?: number; mode?: string }>;
  backgroundTrackingEnabled?: boolean;
  churn?: number;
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
  const k = 1.6;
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
      }}
      onToggleBackground={() => vscodeApi?.postMessage({ type: "toggleBackground" })}
    />
  );
}

