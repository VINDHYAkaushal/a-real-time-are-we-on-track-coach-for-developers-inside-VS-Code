import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Activity, Clock, FolderOpen, TrendingUp, TrendingDown, Minus, HelpCircle, Wrench, Settings2 } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Input } from "./ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

type StatusType = 'EXECUTING' | 'IDLE' | 'CHECKPOINTING';
type ModeType = 'on-track' | 'drifting' | 'thrashing';
type TabType = 'metrics' | 'tuning' | 'questions';

interface DriverTile {
  icon: React.ReactNode;
  text: string;
  intensity: 'high' | 'medium' | 'low';
  direction: 'up' | 'down' | 'neutral';
}

export type PromptLeveragePanelModel = {
  status: StatusType;
  mode: ModeType;
  momentum: number; // 0..100
  convergence: number; // 0..100
  actionRecommendation: 'checkpoint_now' | null;
  momentumMicro: number[]; // last N values, 0..100
  trajectoryData: Array<{ p: number; pRaw?: number; mode: ModeType }>;
  drivers: DriverTile[];
  stats: {
    filesTouchedRecent: number | null;
    filesTouchedSession: number | null;
    churnLastStep: number | null;
    churnLast2Min: number | null;
    validationAge: string | null;
    modeStreak: number | null;
  };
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
      evidenceRequired: number;
      cooldownSec: number;
      stickiness: number;
      intervention: "gentle" | "medium" | "hard";
    };
  };
};

interface PromptLeveragePanelProps {
  model?: PromptLeveragePanelModel;
  onToggleBackground?: () => void;
  onSetTuning?: (key: string, value: unknown) => void;
  onSetPreset?: (presetId: string) => void;
}

export function PromptLeveragePanel(props: PromptLeveragePanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('metrics');
  const [viewOpen, setViewOpen] = useState(false);
  const viewRef = useRef<HTMLDivElement | null>(null);
  const model: PromptLeveragePanelModel = useMemo(
    () =>
      props.model ?? {
        status: 'EXECUTING',
        mode: 'thrashing',
        momentum: 62,
        convergence: 55,
        actionRecommendation: 'checkpoint_now',
        momentumMicro: [45, 52, 58, 61, 65, 67, 65, 63, 62, 60, 58, 62],
        trajectoryData: [
          { p: 0.48, mode: 'drifting' },
          { p: 0.55, mode: 'drifting' },
          { p: 0.62, mode: 'on-track' },
          { p: 0.68, mode: 'on-track' },
          { p: 0.70, mode: 'on-track' },
          { p: 0.72, mode: 'on-track' },
          { p: 0.68, mode: 'on-track' },
          { p: 0.65, mode: 'drifting' },
          { p: 0.62, mode: 'drifting' },
          { p: 0.60, mode: 'drifting' },
          { p: 0.58, mode: 'thrashing' },
          { p: 0.55, mode: 'thrashing' },
        ],
        drivers: [
          {
            icon: <Activity className="w-3.5 h-3.5" />,
            text: 'Diffuse rewrite',
            intensity: 'medium',
            direction: 'down',
          },
          {
            icon: <Clock className="w-3.5 h-3.5" />,
            text: 'No validation 18m',
            intensity: 'high',
            direction: 'down',
          },
          {
            icon: <FolderOpen className="w-3.5 h-3.5" />,
            text: '4 files touched',
            intensity: 'low',
            direction: 'neutral',
          },
        ],
        stats: {
          filesTouchedRecent: 4,
          filesTouchedSession: 12,
          churnLastStep: 245,
          churnLast2Min: 847,
          validationAge: '18m ago',
          modeStreak: 4,
        },
        backgroundTrackingEnabled: false,
        tuning: {
          canonicalPresetId: "balanced_v2",
          presetId: "balanced_v2",
          signal: {
            momentum: {
              baseClean: 42,
              baseDirty: 20,
              cleanBonus: 3,
              center: 58,
              contrast: 205,
              smoothingAlpha: 30,
              roundingStepTenths: 1,
            },
            convergence: {
              gain: 220,
              knee: 55,
              similarityWindowSteps: 6,
              similarityWeight: 160,
              stalenessWeightIdle: 90,
              stalenessWeightExecuting: 35,
              smoothingAlpha: 25,
            },
          },
          detector: {
            sensitivity: 55,
            blend: 45,
            evidenceRequired: 2,
            cooldownSec: 20,
            stickiness: 55,
            intervention: "medium",
          },
        },
      },
    [props.model],
  );

  const status = model.status;
  const mode = model.mode;
  const momentum = model.momentum;
  const convergence = model.convergence;
  const actionRecommendation = model.actionRecommendation;
  const momentumMicro = model.momentumMicro;
  const trajectoryData = model.trajectoryData;
  const drivers = model.drivers;
  const tuning = model.tuning ?? {
    canonicalPresetId: "balanced_v2",
    presetId: "balanced_v2",
    signal: {
      momentum: { baseClean: 42, baseDirty: 20, cleanBonus: 3, center: 58, contrast: 205, smoothingAlpha: 30, roundingStepTenths: 1 },
      convergence: { gain: 220, knee: 55, similarityWindowSteps: 6, similarityWeight: 160, stalenessWeightIdle: 90, stalenessWeightExecuting: 35, smoothingAlpha: 25 },
    },
    detector: { sensitivity: 55, blend: 45, evidenceRequired: 2, cooldownSec: 20, stickiness: 55, intervention: "medium" as const },
  };

  const HelpTip = ({ text }: { text: string }) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full border border-zinc-700 text-zinc-400 hover:text-emerald-200 hover:border-emerald-500/40 transition-colors"
          aria-label="Help"
        >
          ?
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8} className="bg-zinc-950/95 text-zinc-100 border border-zinc-800">
        {text}
      </TooltipContent>
    </Tooltip>
  );

  const Num = (props2: { k: string; v: number; min: number; max: number; step?: number }) => (
    <Input
      type="number"
      className="h-8 text-[11px] bg-zinc-950/30 border-zinc-700 text-zinc-200"
      value={props2.v}
      min={props2.min}
      max={props2.max}
      step={props2.step ?? 1}
      onChange={(e) => {
        const n = Number(e.target.value);
        if (!Number.isFinite(n)) return;
        props.onSetTuning?.(props2.k, n);
      }}
    />
  );

  const filesTouchedRecent = model.stats.filesTouchedRecent;
  const filesTouchedSession = model.stats.filesTouchedSession;
  const churnLastStep = model.stats.churnLastStep;
  const churnLast2Min = model.stats.churnLast2Min;
  const validationAge = model.stats.validationAge;
  const modeStreak = model.stats.modeStreak;
  const modeStreakLabel = mode === 'drifting' ? 'Drifting' : mode === 'thrashing' ? 'Looping' : 'On Track';

  const getModeColor = () => {
    switch (mode) {
      case 'on-track':
        return 'bg-emerald-500/15 text-emerald-200';
      case 'drifting':
        return 'bg-amber-500/15 text-amber-200';
      case 'thrashing':
        return 'bg-red-500/15 text-red-200';
    }
  };

  const getModeBorderColor = () => {
    switch (mode) {
      case 'on-track':
        return 'border-emerald-500/30';
      case 'drifting':
        return 'border-amber-500/30';
      case 'thrashing':
        return 'border-red-500/30';
    }
  };

  const direction = useMemo(() => {
    const pts = Array.isArray(trajectoryData) ? trajectoryData : [];
    if (pts.length < 2) return { kind: 'plateau' as const, label: 'Plateauing', delta: 0 };
    const n = Math.min(6, pts.length);
    const start = pts[pts.length - n].pRaw ?? pts[pts.length - n].p ?? 0;
    const end = pts[pts.length - 1].pRaw ?? pts[pts.length - 1].p ?? 0;
    const delta = end - start;
    if (delta >= 0.04) return { kind: 'up' as const, label: 'Converging', delta };
    if (delta <= -0.04) return { kind: 'down' as const, label: 'Diverging', delta };
    return { kind: 'plateau' as const, label: 'Plateauing', delta };
  }, [trajectoryData]);

  const directionPill = () => {
    switch (direction.kind) {
      case 'up':
        return { cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200', icon: <TrendingUp className="w-3 h-3 text-emerald-400" /> };
      case 'down':
        return { cls: 'border-red-500/30 bg-red-500/10 text-red-200', icon: <TrendingDown className="w-3 h-3 text-red-400" /> };
      default:
        return { cls: 'border-zinc-700 bg-zinc-900/40 text-zinc-300', icon: <Minus className="w-3 h-3 text-zinc-500" /> };
    }
  };

  const getModeLabel = () => {
    switch (mode) {
      case 'on-track':
        return 'On Track';
      case 'drifting':
        return 'Drifting';
      case 'thrashing':
        return 'Thrashing';
    }
  };

  const getMomentumBarColor = () => {
    switch (mode) {
      case 'on-track':
        return 'bg-emerald-500';
      case 'drifting':
        return 'bg-emerald-500';
      case 'thrashing':
        return 'bg-emerald-500';
    }
  };

  const getMomentumGlow = () => {
    switch (mode) {
      case 'on-track':
        return 'shadow-[0_0_20px_rgba(16,185,129,0.3)]';
      case 'drifting':
        return 'shadow-[0_0_20px_rgba(16,185,129,0.3)]';
      case 'thrashing':
        return 'shadow-[0_0_20px_rgba(16,185,129,0.3)]';
    }
  };

  const getDriverGlow = (intensity: 'high' | 'medium' | 'low') => {
    switch (intensity) {
      case 'high':
        return 'shadow-[0_0_16px_rgba(16,185,129,0.4)] border-emerald-500/40';
      case 'medium':
        return 'shadow-[0_0_12px_rgba(16,185,129,0.25)] border-emerald-500/30';
      case 'low':
        return 'shadow-[0_0_8px_rgba(16,185,129,0.15)] border-emerald-500/20';
    }
  };

  useEffect(() => {
    if (!viewOpen) return;
    const onDown = (e: MouseEvent) => {
      const el = viewRef.current;
      if (!el) return;
      if (e.target instanceof Node && el.contains(e.target)) return;
      setViewOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [viewOpen]);

  const viewLabel = activeTab === "tuning" ? "Tuning" : activeTab === "questions" ? "Questions" : "Metrics";

  if (isCollapsed) {
    return (
      <div className="w-8 h-full bg-zinc-950 border-l border-zinc-800 flex items-start justify-center pt-4">
        <button
          onClick={() => setIsCollapsed(false)}
          className="text-zinc-600 hover:text-emerald-400 rotate-90 text-xs"
        >
          ▼
        </button>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 h-full bg-zinc-950 border-l border-zinc-800 flex flex-col font-mono text-[11px] leading-tight">
      {/* 1️⃣ State Strip (Top 12-15%) */}
      <div className="px-2 py-2 border-b border-zinc-800">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="text-xs font-medium text-emerald-400 tracking-wide">sploink</h2>
          <button
            onClick={() => setIsCollapsed(true)}
            className="text-zinc-600 hover:text-zinc-400 text-xs"
          >
            ▼
          </button>
        </div>
        
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[9px] text-zinc-600 uppercase tracking-wider">Status:</span>
            <span className="text-[9px] text-zinc-300 uppercase tracking-wider whitespace-nowrap">{status}</span>
          </div>
          
          <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
            {/* Thrashing Indicator - Orange Exclamation Icon */}
            {mode === 'thrashing' && (
              <div 
                className="cursor-help"
                title="Thrashing = high churn + low progress. Validate or narrow scope."
              >
                <AlertTriangle className="w-4 h-4 text-amber-500" />
              </div>
            )}
            
            <div className={`px-1.5 py-0.5 border rounded text-[8px] uppercase tracking-wider whitespace-nowrap ${getModeColor()} ${getModeBorderColor()}`}>
              {getModeLabel()}
            </div>
          </div>
        </div>

        {/* Background tracking toggle (real in extension) */}
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[9px] text-zinc-600 uppercase tracking-wider">Background</span>
          <button
            type="button"
            onClick={() => props.onToggleBackground?.()}
            className={`px-2 py-0.5 border rounded text-[9px] uppercase tracking-wider transition-all ${
              model.backgroundTrackingEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-zinc-800 bg-zinc-900/50 text-zinc-500 hover:text-zinc-400'
            }`}
            title={model.backgroundTrackingEnabled ? "Disable background tracking" : "Enable background tracking"}
          >
            {model.backgroundTrackingEnabled ? 'Disable' : 'Enable'}
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-[9px] text-zinc-600 uppercase tracking-wider">View</div>
          <div ref={viewRef} className="flex-1 relative">
            <button
              type="button"
              onClick={() => setViewOpen((v) => !v)}
              className="h-8 w-full px-2 py-1 text-[11px] font-mono rounded-md border border-zinc-800 bg-zinc-900/50 text-zinc-200 flex items-center justify-between"
              aria-haspopup="menu"
              aria-expanded={viewOpen ? "true" : "false"}
            >
              <span>{viewLabel}</span>
              <span className="text-zinc-500">▾</span>
            </button>
            {viewOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1 w-full rounded-md border border-zinc-800 bg-zinc-950/95 shadow-xl overflow-hidden"
              >
                {([
                  ["metrics", "Metrics"],
                  ["tuning", "Tuning"],
                  ["questions", "Questions"],
                ] as Array<[TabType, string]>).map(([k, lbl]) => {
                  const active = activeTab === k;
                  return (
                    <button
                      key={k}
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setActiveTab(k);
                        setViewOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-[11px] font-mono flex items-center justify-between ${
                        active
                          ? "bg-emerald-500/10 text-emerald-100"
                          : "text-zinc-200 hover:bg-zinc-900/60"
                      }`}
                    >
                      <span>{lbl}</span>
                      <span className={active ? "text-emerald-400" : "text-zinc-600"}>{active ? "✓" : ""}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">{activeTab === 'metrics' ? (
          <div className="flex min-h-full flex-col">
            {/* Momentum (hero) */}
            <div className="px-2 py-2 border-b border-zinc-800/50">
              {/* Large horizontal meter with glow */}
              <div className="mb-1.5">
                <div className="flex items-center justify-between mb-1.5">
                  <div 
                    className="flex items-center gap-1 cursor-help group"
                    title="Short‑term traction (last few minutes). High = focused edits are paying off; low = churn without progress."
                  >
                    <span className="text-[9px] text-zinc-500 uppercase tracking-wider">Momentum</span>
                    <HelpCircle className="w-3 h-3 text-zinc-600 group-hover:text-emerald-500 transition-colors" />
                  </div>
                  <div className="flex items-baseline">
                    <span className="text-xl font-light text-zinc-100">{momentum}</span>
                    <span className="text-xs text-zinc-500 ml-0.5">%</span>
                  </div>
                </div>
                
                <div className="relative h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${getMomentumBarColor()} ${getMomentumGlow()}`}
                    style={{ width: `${momentum}%` }}
                  />
                </div>
              </div>

              {/* Momentum Graph - last 2 minutes (kept, compact) */}
              <div>
                <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1">Momentum (last 2 min)</div>
                <div className="flex items-end gap-0.5 h-10 bg-zinc-900/30 rounded p-1">
                  {momentumMicro.map((value, idx) => (
                    <div key={idx} className="flex-1 relative" style={{ height: '100%' }}>
                      <div
                        className="absolute bottom-0 left-0 right-0 rounded-t transition-all bg-emerald-500/40"
                        style={{ height: `${value}%` }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Signal Drivers */}
            <div className="px-2 py-2 border-b border-zinc-800/50">
              <div className="text-[8px] text-zinc-600 uppercase tracking-wider mb-1.5">
                Signal Drivers
              </div>
              
              <div className="space-y-1">
                {drivers.map((driver, idx) => (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 px-2 py-1 rounded border bg-zinc-900/50 ${getDriverGlow(driver.intensity)} transition-all`}
                  >
                    <div className="text-emerald-500">
                      {driver.icon}
                    </div>
                    <span className="text-[10px] text-zinc-300 flex-1">{driver.text}</span>
                    <div className="ml-1">
                      {driver.direction === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />}
                      {driver.direction === 'down' && <TrendingDown className="w-3.5 h-3.5 text-red-500" />}
                      {driver.direction === 'neutral' && <Minus className="w-3.5 h-3.5 text-zinc-500" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Convergence Trend (kept, compact) */}
            <div className="px-2 py-2 border-b border-zinc-800/50">
              <div
                className="flex items-center gap-1 cursor-help group mb-1.5"
                title="Long‑term likelihood you'll land a working, validated outcome. High = strong evidence; low = you need feedback or a new approach."
              >
                <span className="text-[8px] text-zinc-600 uppercase tracking-wider">Convergence Trend</span>
                <HelpCircle className="w-3 h-3 text-zinc-600 group-hover:text-emerald-500 transition-colors" />
              </div>

              <div className="flex items-end gap-0.5 h-12 bg-zinc-900/30 rounded p-1">
                {trajectoryData.map((point, idx) => {
                  const isRecent = idx >= trajectoryData.length - 2;
                  const p = typeof point.p === 'number' ? point.p : 0;
                  return (
                    <div key={idx} className="flex-1 relative group" style={{ height: '100%' }}>
                      <div
                        className={`absolute bottom-0 left-0 right-0 rounded-t transition-all ${
                          p >= 0.75
                            ? 'bg-emerald-500/45'
                            : p >= 0.6
                              ? 'bg-teal-500/45'
                              : p >= 0.45
                                ? 'bg-amber-500/45'
                                : 'bg-red-500/45'
                        } ${isRecent ? 'animate-pulse' : ''}`}
                        style={{ height: `${p * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between text-[8px] text-zinc-600 mt-1">
                <span>10m</span>
                <span>now</span>
              </div>
            </div>

            {/* Direction + checkpoint hint (always visible, compact) */}
            <div className="px-2 py-1.5 border-b border-zinc-800/50 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[9px] text-zinc-500">
                <span className="uppercase tracking-wider">Direction</span>
                {(() => {
                  const pill = directionPill();
                  return (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 border rounded ${pill.cls}`}>
                      {pill.icon}
                      <span className="uppercase tracking-wider text-[9px]">{direction.label}</span>
                    </span>
                  );
                })()}
              </div>

              {actionRecommendation === 'checkpoint_now' ? (
                <div className="text-[9px] text-emerald-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="uppercase tracking-wider">Checkpoint suggested</span>
                </div>
              ) : (
                <div className="text-[9px] text-zinc-600 uppercase tracking-wider">—</div>
              )}
            </div>

            {/* Tuning shortcut (no scrolling needed) */}
            <div className="px-2 py-1.5 border-b border-zinc-800/50 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[9px]">
                <span className="uppercase tracking-wider text-zinc-500">Tuning</span>
                <span className="text-zinc-600">Preset</span>
                <span className="px-2 py-0.5 rounded border border-zinc-800 bg-zinc-900/40 text-zinc-200">
                  {tuning.presetId}
                </span>
                <span className="text-zinc-700">·</span>
                <span className="text-zinc-600">canonical</span>
                <span className="px-2 py-0.5 rounded border border-zinc-800 bg-zinc-900/40 text-zinc-300">
                  {tuning.canonicalPresetId}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("tuning")}
                className="px-2 py-0.5 border rounded text-[9px] uppercase tracking-wider transition-all border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:text-emerald-200 hover:border-emerald-500/40"
                title="Open tuning controls"
              >
                Open
              </button>
            </div>

            {/* Privacy Footer */}
            <div className="px-2 pt-1 pb-1 mt-auto">
              <div className="text-[8px] text-zinc-700">
                <span className="text-emerald-500/60">tracking: local</span> <span>(diffs only – no code uploaded)</span>
              </div>
            </div>
          </div>
        ) : activeTab === 'tuning' ? (
          <div className="px-2 py-2">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs text-emerald-300 uppercase tracking-wider">Tuning</h3>
              </div>
              <div className="flex items-center gap-2 text-[9px]">
                <span className="text-zinc-500 uppercase tracking-wider">Preset</span>
                <span className="px-2 py-0.5 rounded border border-zinc-800 bg-zinc-900/40 text-zinc-200">
                  {tuning.presetId}
                </span>
              </div>
            </div>

            {/* Presets */}
            <div className="mb-4 p-2 rounded border border-zinc-800 bg-zinc-900/30">
              <div className="text-[9px] text-zinc-200 uppercase tracking-wider mb-1">
                Preset
                <HelpTip text={"What: Sets defaults for signal + detector knobs.\nHigher/lower: n/a (preset).\nTradeoff: You can override any field below."} />
              </div>
              <Select value={tuning.presetId} onValueChange={(v) => props.onSetPreset?.(v)}>
                <SelectTrigger size="sm" className="h-8 px-2 py-1 text-[11px] font-mono bg-zinc-950/30 border-zinc-700 text-zinc-200 focus-visible:ring-emerald-500/20">
                  <SelectValue placeholder="Select preset" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-950/95 text-zinc-200 border-zinc-800 shadow-xl font-mono text-[11px]">
                  <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="stable">Stable</SelectItem>
                  <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="balanced_v2">Balanced (canonical)</SelectItem>
                  <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="reactive">Reactive</SelectItem>
                  <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="legacy">Legacy</SelectItem>
                </SelectContent>
              </Select>
              <div className="text-[10px] text-zinc-400 mt-1">
                Canonical default is <span className="text-zinc-200">{tuning.canonicalPresetId}</span>.
              </div>
            </div>

            {/* Direct signal tuning (Momentum / Convergence) */}
            <div className="mb-4 p-2 rounded border border-zinc-800 bg-zinc-900/20">
              <div className="text-[9px] text-zinc-200 uppercase tracking-wider mb-2">
                Momentum (signal)
                <HelpTip text={"What: Changes Momentum math (not warnings).\nHigher/lower: depends per knob.\nTradeoff: More variance can feel jittery."} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Base clean
                  <HelpTip text={"What: Baseline Momentum when diagnostics are clean.\nHigher: steadier high bars.\nLower: more variance, can look 'stalled' if too low."} />
                  <Num k="signal.momentum.baseClean" v={tuning.signal.momentum.baseClean} min={0} max={100} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Clean bonus
                  <HelpTip text={"What: Extra Momentum when clean.\nHigher: stays high during clean build.\nLower: avoids 'pinned' momentum."} />
                  <Num k="signal.momentum.cleanBonus" v={tuning.signal.momentum.cleanBonus} min={0} max={30} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Contrast
                  <HelpTip text={"What: Midband contrast multiplier.\nHigher: more visible variance.\nTradeoff: too high can flicker."} />
                  <Num k="signal.momentum.contrast" v={tuning.signal.momentum.contrast} min={50} max={300} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Smoothing α
                  <HelpTip text={"What: EMA smoothing alpha.\nHigher: reacts faster.\nLower: smoother but laggier."} />
                  <Num k="signal.momentum.smoothingAlpha" v={tuning.signal.momentum.smoothingAlpha} min={5} max={80} />
                </label>
              </div>
            </div>

            <div className="mb-4 p-2 rounded border border-zinc-800 bg-zinc-900/20">
              <div className="text-[9px] text-zinc-200 uppercase tracking-wider mb-2">
                Convergence (signal)
                <HelpTip text={"What: Changes Convergence math (not warnings).\nHigher/lower: depends per knob.\nTradeoff: too reactive can look noisy."} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Gain
                  <HelpTip text={"What: Sigmoid gain (220 = 2.2).\nHigher: more sensitive (more variance).\nLower: steadier, slower to move."} />
                  <Num k="signal.convergence.gain" v={tuning.signal.convergence.gain} min={50} max={400} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Similarity wt
                  <HelpTip text={"What: Penalty for repeating the same failure signature.\nHigher: drops Convergence faster when stuck.\nLower: more forgiving of repeats."} />
                  <Num k="signal.convergence.similarityWeight" v={tuning.signal.convergence.similarityWeight} min={0} max={300} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Sim window
                  <HelpTip text={"What: Recent steps used for similarity.\nHigher: steadier signal.\nLower: more responsive (and noisier)."} />
                  <Num k="signal.convergence.similarityWindowSteps" v={tuning.signal.convergence.similarityWindowSteps} min={3} max={12} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Smoothing α
                  <HelpTip text={"What: EMA smoothing alpha.\nHigher: reacts faster.\nLower: smoother but laggier."} />
                  <Num k="signal.convergence.smoothingAlpha" v={tuning.signal.convergence.smoothingAlpha} min={5} max={80} />
                </label>
              </div>
            </div>

            {/* Detector + UX knobs */}
            <div className="p-2 rounded border border-zinc-800 bg-zinc-900/20">
              <div className="text-[9px] text-zinc-200 uppercase tracking-wider mb-2">
                Detector + UX
                <HelpTip text={"What: Changes warning policy + UX.\nDoes NOT change Momentum/Convergence math.\nTradeoff: aggressive settings can spam warnings."} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Sensitivity
                  <HelpTip text={"What: How jumpy warnings are.\nHigher: warns earlier.\nLower: fewer false positives."} />
                  <Num k="detector.sensitivity" v={tuning.detector.sensitivity} min={0} max={100} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Evidence
                  <HelpTip text={"What: Independent drivers required before warning.\nHigher: more reliable.\nLower: faster but more false positives."} />
                  <Num k="detector.evidenceRequired" v={tuning.detector.evidenceRequired} min={1} max={3} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Cooldown (s)
                  <HelpTip text={"What: Minimum seconds between interruptions.\nHigher: calmer UX.\nLower: more frequent nudges."} />
                  <Num k="detector.cooldownSec" v={tuning.detector.cooldownSec} min={5} max={180} />
                </label>
                <label className="text-[9px] text-zinc-300 uppercase tracking-wider">
                  Stickiness
                  <HelpTip text={"What: How long warnings stick once flagged.\nHigher: harder to clear.\nLower: clears quickly (can oscillate)."} />
                  <Num k="detector.stickiness" v={tuning.detector.stickiness} min={0} max={100} />
                </label>
              </div>
              <div className="mt-2">
                <div className="text-[9px] text-zinc-300 uppercase tracking-wider mb-1">
                  Intervention
                  <HelpTip text={"What: How assertive guidance is.\nHard: more directive.\nGentle: light nudge."} />
                </div>
                <Select value={tuning.detector.intervention} onValueChange={(v) => props.onSetTuning?.("detector.intervention", v)}>
                  <SelectTrigger size="sm" className="h-8 px-2 py-1 text-[11px] font-mono bg-zinc-950/30 border-zinc-700 text-zinc-200 focus-visible:ring-emerald-500/20">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-950/95 text-zinc-200 border-zinc-800 shadow-xl font-mono text-[11px]">
                    <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="gentle">Gentle</SelectItem>
                    <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="medium">Medium</SelectItem>
                    <SelectItem className="text-[11px] focus:bg-emerald-500/10 focus:text-emerald-100" value="hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        ) : (
          /* Questions Tab - Quick Interpretation Guide */
          <div className="px-2 py-2">
            <div className="mb-3">
              <h3 className="text-xs text-emerald-400 uppercase tracking-wider mb-2">Quick Interpretation</h3>
              <div className="text-[9px] text-zinc-500 mb-1.5">
                <span className="text-emerald-500">Momentum (short-term)</span>: Last few minutes. High = focused edits paying off; low = churn without progress.
              </div>
              <div className="text-[9px] text-zinc-500 mb-3">
                <span className="text-emerald-500">Convergence (long-term)</span>: Likelihood you'll land a working outcome. High = strong evidence; low = need feedback.
              </div>
            </div>

            {/* Interpretation Matrix */}
            <div className="space-y-2">
              {/* High Momentum + High Convergence */}
              <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                  <span className="text-[9px] text-emerald-400 uppercase tracking-wider">High M + High C</span>
                </div>
                <div className="text-[10px] text-zinc-300 mb-1">Productive and likely to land.</div>
                <div className="text-[9px] text-zinc-500">
                  <span className="text-emerald-500">Do:</span> Keep going. Validate/commit soon to lock it in.
                </div>
              </div>

              {/* High Momentum + Low Convergence */}
              <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div>
                  <span className="text-[9px] text-amber-400 uppercase tracking-wider">High M + Low C</span>
                </div>
                <div className="text-[10px] text-zinc-300 mb-1">Moving fast, low evidence you're landing.</div>
                <div className="text-[9px] text-zinc-500">
                  <span className="text-amber-500">Do:</span> Validate now (tests/typecheck/build). If failing, narrow scope.
                </div>
              </div>

              {/* Low Momentum + High Convergence */}
              <div className="p-2 bg-blue-500/10 border border-blue-500/30 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                  <span className="text-[9px] text-blue-400 uppercase tracking-wider">Low M + High C</span>
                </div>
                <div className="text-[10px] text-zinc-300 mb-1">You'll probably land, but your loop is inefficient.</div>
                <div className="text-[9px] text-zinc-500">
                  <span className="text-blue-500">Do:</span> Make smaller, more localized changes. Add constraints to prompts. Validate once to finish.
                </div>
              </div>

              {/* Low Momentum + Low Convergence */}
              <div className="p-2 bg-red-500/10 border border-red-500/30 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                  <span className="text-[9px] text-red-400 uppercase tracking-wider">Low M + Low C</span>
                </div>
                <div className="text-[10px] text-zinc-300 mb-1">High risk of thrash/looping.</div>
                <div className="text-[9px] text-zinc-500">
                  <span className="text-red-500">Do:</span> Stop rewriting. Get a failing signal (tests/bug repro). Change approach or reduce scope to one file/one error.
                </div>
              </div>

              {/* Plateau Rule */}
              <div className="p-2 bg-zinc-800/50 border border-zinc-700 rounded">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-500"></div>
                  <span className="text-[9px] text-zinc-400 uppercase tracking-wider">Plateau Rule</span>
                </div>
                <div className="text-[10px] text-zinc-300 mb-1">Flat for several bars: not converting work into evidence.</div>
                <div className="text-[9px] text-zinc-500">
                  <span className="text-zinc-400">Do:</span> Run a check, or shrink scope until the meter moves.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}