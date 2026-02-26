import * as vscode from "vscode";
import crypto from "node:crypto";

import { PromptLeverageViewProvider } from "./panelViewReact";
import type { OptimizerState, SessionMode, TelemetryEvent } from "./types";
import { flushEvents } from "./telemetryClient";
import { PromptLeverageHudPanel } from "./hudPanel";
import { PromptLeveragePanelTab } from "./panelTab";

function nowIso() {
  return new Date().toISOString();
}

function newId() {
  return crypto.randomUUID();
}

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

function sigmoid(x: number) {
  // Numerically stable-ish for our small range.
  if (x >= 0) {
    const z = Math.exp(-x);
    return 1 / (1 + z);
  }
  const z = Math.exp(x);
  return z / (1 + z);
}

function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}

type Step = {
  ts: string;
  reason: string;
  errors: number;
  warnings: number;
  churn: number;
  filesTouched: number;
  bgLocality01: number;
  signature: string; // stable-ish signature for similarity
};

export function activate(context: vscode.ExtensionContext) {
  const cfg = () => vscode.workspace.getConfiguration("promptLeverage");
  let latestState: OptimizerState | null = null;
  let globalIntent: string | null = (context.globalState.get("promptLeverage.globalIntent") as string | undefined) ?? null;
  let localIntent: string | null = (context.globalState.get("promptLeverage.localIntent") as string | undefined) ?? null;
  // Emit convergence graph points only on stable "feedback" moments (stable sampling).
  let emitOptimizerSnapshot = false;
  let lastSnapshotSmoothedP: number | null = null;
  let lastOptimizerSnapshotAtMs = 0;
  let lastOptimizerSnapshotMode: SessionMode | null = null;
  let lastOptimizerSnapshotValidation: OptimizerState["validation"]["kind"] | null = null;

  type LocalGoal = {
    name: string;
    startedAtMs: number;
    filesModified: number;
    leverageTrend: number[]; // 0..100
    progress: number; // 0..100
    touchedFiles: Set<string>;
  };

  const localGoals: LocalGoal[] = [];
  let currentGoalIndex = 0;

  const newLocalGoal = (name: string): LocalGoal => ({
    name,
    startedAtMs: Date.now(),
    filesModified: 0,
    leverageTrend: [],
    progress: 0,
    touchedFiles: new Set<string>(),
  });

  const isEmptyPlaceholderGoal = (g: LocalGoal) =>
    g.name === "" &&
    g.filesModified === 0 &&
    g.leverageTrend.length === 0 &&
    g.progress === 0 &&
    g.touchedFiles.size === 0;

  const ensureLocalGoal = () => {
    if (localGoals.length) return;
    localGoals.push(newLocalGoal(localIntent ?? ""));
    currentGoalIndex = 0;
  };

  if (localIntent) {
    localGoals.push(newLocalGoal(localIntent));
    currentGoalIndex = 0;
  }
  // Always keep at least one goal object so the panel "Statistics" tab can render.
  ensureLocalGoal();

  const buildPanelData = () => {
    ensureLocalGoal();
    const goals = localGoals;

    const avgP =
      latestState?.trajectory?.length
        ? latestState.trajectory.reduce((a, b) => a + (typeof b.p === "number" ? b.p : 0), 0) /
          latestState.trajectory.length
        : 0;
    const globalProgress = Math.round(Math.max(0, Math.min(100, avgP * 100)));

    const fmtMins = (ms: number) => {
      const mins = Math.max(0, Math.round(ms / 60000));
      if (mins < 60) return `${mins}m`;
      const hrs = Math.floor(mins / 60);
      const rem = mins % 60;
      return `${hrs}h${rem ? ` ${rem}m` : ""}`;
    };

    return {
      globalProgress,
      goals: goals.map((g) => ({
        name: g.name,
        progress: g.progress,
        timeSpent: fmtMins(Date.now() - g.startedAtMs),
        filesModified: g.filesModified,
        leverageTrend: g.leverageTrend.slice(-14),
      })),
      currentGoalIndex,
    };
  };

  const onIntent = (scope: "global" | "local", text: string) => {
    const clean = text.trim().slice(0, 800);
    if (scope === "global") globalIntent = clean || null;
    if (scope === "local") {
      localIntent = clean || null;
      if (localIntent) {
        ensureLocalGoal();
        const placeholder = localGoals.length === 1 && isEmptyPlaceholderGoal(localGoals[0]!);
        if (placeholder) {
          const g = localGoals[0]!;
          g.name = localIntent;
          g.startedAtMs = Date.now();
          g.filesModified = 0;
          g.leverageTrend = [];
          g.progress = 0;
          g.touchedFiles.clear();
          currentGoalIndex = 0;
        } else {
          localGoals.push(newLocalGoal(localIntent));
          currentGoalIndex = localGoals.length - 1;
        }
      }
    }
    void context.globalState.update("promptLeverage.globalIntent", globalIntent ?? undefined);
    void context.globalState.update("promptLeverage.localIntent", localIntent ?? undefined);
    push({
      ts: nowIso(),
      type: "INTENT_SET",
      payload: { scope, text: clean || null },
    });
    publish();
  };

  const provider = new PromptLeverageViewProvider(
    context,
    () => latestState,
    () => buildPanelData(),
    onIntent,
  );
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(PromptLeverageViewProvider.viewType, provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  );

  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  status.command = "promptLeverage.openPanel";
  status.text = "$(pulse) Prompt: OnTrack";
  status.tooltip = "Prompt Leverage";
  status.show();
  context.subscriptions.push(status);

  // Connection indicator (telemetry flush health).
  const connStatus = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 101);
  connStatus.text = "$(radio-tower) Ext: …";
  connStatus.tooltip = "Prompt Leverage connection status";
  connStatus.show();
  context.subscriptions.push(connStatus);

  const repoRoot = vscode.workspace.workspaceFolders?.[0]?.uri?.fsPath ?? null;

  function sessionKeyForRepo(root: string | null) {
    if (!root) return "promptLeverage.session.no_repo";
    // Keep key length short + stable.
    const h = sha256Hex(root).slice(0, 12);
    return `promptLeverage.session.${h}`;
  }

  const sessionKey = sessionKeyForRepo(repoRoot);
  const saved = context.globalState.get(sessionKey) as
    | { sessionId?: unknown; startedAt?: unknown; repoRoot?: unknown }
    | undefined;

  const savedSessionId = typeof saved?.sessionId === "string" ? saved.sessionId : null;
  const savedStartedAt = typeof saved?.startedAt === "string" ? saved.startedAt : null;

  const sessionId = savedSessionId ?? newId();
  const startedAt = savedStartedAt ?? nowIso();

  if (!savedSessionId || !savedStartedAt) {
    // Persist session id per repoRoot so history survives reloads.
    void context.globalState.update(sessionKey, { sessionId, startedAt, repoRoot });
  }

  let buffered: TelemetryEvent[] = [{ ts: startedAt, type: "SESSION_STARTED", payload: { sessionId, repoRoot } }];
  let steps: Step[] = [];
  let iterationSinceAcceptance = 0;
  let lastMode: SessionMode = "OnTrack";
  let trajectory: OptimizerState["trajectory"] = [];
  let ignoredUntilTs: number | null = null;
  let hud: PromptLeverageHudPanel | null = null;
  let panelTab: PromptLeveragePanelTab | null = null;

  let lastFlushOkAtMs: number | null = null;
  let lastFlushError: string | null = null;
  let lastHeartbeatAtMs = 0;
  const HEARTBEAT_MIN_PERIOD_MS = 30_000;
  let flushing = false;

  function refreshConnIndicator() {
    const cfg = vscode.workspace.getConfiguration("promptLeverage");
    const token = cfg.get<string>("token") ?? "";

    if (!token) {
      connStatus.text = "$(key) Ext: token missing";
      connStatus.tooltip = "Set token: Prompt Leverage: Set Telemetry Token";
      return;
    }

    const now = Date.now();
    const okFresh = lastFlushOkAtMs !== null && now - lastFlushOkAtMs <= 90_000;
    const okStale = lastFlushOkAtMs !== null && !okFresh;

    if (lastFlushError && /401|unauthorized/i.test(lastFlushError)) {
      connStatus.text = "$(error) Ext: token invalid";
      connStatus.tooltip = "Telemetry rejected (401). Rotate token and paste into the extension.";
      return;
    }

    if (okFresh) {
      connStatus.text = "$(check) Ext: connected";
      connStatus.tooltip = `Last telemetry flush: ${new Date(lastFlushOkAtMs!).toLocaleString()}`;
      return;
    }

    if (okStale) {
      connStatus.text = "$(circle-slash) Ext: disconnected";
      connStatus.tooltip = `Last telemetry flush: ${new Date(lastFlushOkAtMs!).toLocaleString()}`;
      return;
    }

    if (lastFlushError) {
      connStatus.text = "$(alert) Ext: error";
      connStatus.tooltip = `Last flush error: ${lastFlushError}`;
      return;
    }

    connStatus.text = "$(sync~spin) Ext: waiting";
    connStatus.tooltip = "Waiting for first telemetry flush…";
  }

  // Keep indicator fresh even if no events are emitted.
  const connTimer = setInterval(refreshConnIndicator, 5000);
  context.subscriptions.push({ dispose: () => clearInterval(connTimer) });
  refreshConnIndicator();

  // Editor churn (git-free "cost"): chars inserted/deleted since last step.
  let editorInsertedChars = 0;
  let editorDeletedChars = 0;
  // Fallback churn computed from saved file contents (for editors that don't emit rangeLength reliably).
  let saveFallbackInsertedChars = 0;
  let saveFallbackDeletedChars = 0;
  // Background diff churn (opt-in): tracked separately so we can model diff shape.
  let bgInsertedChars = 0;
  let bgDeletedChars = 0;
  // Locality estimate from background diffs: 1 = localized change, 0 = diffuse rewrite.
  let bgLocalityWeightedSum = 0;
  let bgLocalityWeight = 0;
  // Paths touched since the last step (editor/save/background). Used as a "diff breadth" proxy.
  const touchedPathsSinceStep = new Set<string>();
  // Per-file churn (content-free): enables hotspot/volatility and loop recurrence.
  const churnByPath = new Map<string, { inserted: number; deleted: number }>();
  // Region fingerprints (content-free): hash(path + line range). Enables loop recurrence.
  const regionCounts = new Map<string, number>();
  let regionTotal = 0;
  const lastSavedTextByUri = new Map<string, string>();
  // Background file diffing (opt-in): last-seen text by fsPath.
  const lastBgTextByPath = new Map<string, string>();
  // Anti-double-count: suppress fs watcher churn immediately after editor events on the same file.
  const lastEditorChangeAtMsByPath = new Map<string, number>();
  const BG_TEXT_CAP_CHARS = 200_000;
  const BG_DEBOUNCE_MS = 1600;
  const BG_EDITOR_SUPPRESS_MS = 2000;
  const BG_IGNORE_DIRS = [
    "/node_modules/",
    "/.git/",
    "/.next/",
    "/dist/",
    "/build/",
    "/out/",
    "/coverage/",
    "/.turbo/",
    "/.vercel/",
  ];
  const BG_IGNORE_BASENAMES = new Set(["package-lock.json", "pnpm-lock.yaml", "yarn.lock"]);
  let bgWatcher: vscode.FileSystemWatcher | null = null;
  let bgDebounceTimer: NodeJS.Timeout | null = null;
  let bgEnabled = (cfg().get<boolean>("backgroundTrackingEnabled") ?? false) === true;

  // Step gating to avoid diagnostics noise spamming iteration and resetting churn.
  const MIN_STEP_INTERVAL_MS = 1200;
  let lastStepAtMs = 0;
  const PHASE_EXECUTING_WINDOW_MS = 7000;
  const PHASE_CHECKPOINT_WINDOW_MS = 4500;
  // "Live but not noisy" stepping: when an agent streams lots of edits, trigger an occasional
  // forced step so the panel moves, but cap it with a cooldown.
  const TEXT_BURST_CHURN_THRESHOLD = 450; // chars inserted+deleted since last step
  const TEXT_BURST_COOLDOWN_MS = 4500; // at most one burst step every ~4.5s
  const TEXT_MAX_LIVE_INTERVAL_MS = 6000; // ensure at least one step during continuous edits
  let lastTextBurstAtMs = 0;
  // Validation makes "greenfield building" high-confidence.
  const VALIDATION_WINDOW_MS = 3 * 60 * 1000;
  const CLEAN_VALIDATED_P_FLOOR = 0.6;
  const CLEAN_TESTS_GREEN_P_FLOOR = 0.75;
  let lastValidationOkAtMs: number | null = null;
  let lastTestsGreenAtMs: number | null = null;
  // "Soft" validation is an editor-only checkpoint: you made substantial changes while staying clean.
  const SOFT_VALIDATION_WINDOW_MS = 90 * 1000;
  const CLEAN_SOFT_VALIDATED_P_FLOOR = 0.55;
  const SOFT_VALIDATION_CHURN_THRESHOLD = 900;
  const SOFT_VALIDATION_MIN_GAP_MS = 30 * 1000;
  let lastSoftValidationOkAtMs: number | null = null;
  // Website snapshot cadence: rate-limit live snapshots during active editing.
  const LIVE_SNAPSHOT_MIN_INTERVAL_MS = 8000;
  let pendingReason: string | null = null;
  let stepTimer: NodeJS.Timeout | null = null;
  let stepTimerForce: NodeJS.Timeout | null = null;
  let pendingForceReason: string | null = null;
  let lastDiagSignature: string | null = null;
  let lastDiagErrors: number | null = null;
  let lastDiagWarnings: number | null = null;

  function normalizePath(p: string) {
    return String(p ?? "").replace(/\\/g, "/");
  }

  function recordChurnForPath(fsPath: string | null, inserted: number, deleted: number) {
    const p = fsPath ? normalizePath(fsPath) : "";
    if (!p) return;
    const ins = Number.isFinite(inserted) ? Math.max(0, Math.round(inserted)) : 0;
    const del = Number.isFinite(deleted) ? Math.max(0, Math.round(deleted)) : 0;
    if (ins === 0 && del === 0) return;
    const cur = churnByPath.get(p) ?? { inserted: 0, deleted: 0 };
    cur.inserted += ins;
    cur.deleted += del;
    churnByPath.set(p, cur);
    touchedPathsSinceStep.add(p);
  }

  function recordRegionFingerprint(fsPath: string | null, startLine: number, endLine: number) {
    const p = fsPath ? normalizePath(fsPath) : "";
    if (!p) return;
    const a = Number.isFinite(startLine) ? Math.max(0, Math.floor(startLine)) : 0;
    const b = Number.isFinite(endLine) ? Math.max(0, Math.floor(endLine)) : a;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    // Content-free: hash of (path + line span). Stable across runs; short enough for payload.
    const h = sha256Hex(`${p}:${lo}-${hi}`).slice(0, 16);
    regionCounts.set(h, (regionCounts.get(h) ?? 0) + 1);
    regionTotal += 1;
  }

  function isBgIgnoredPath(p: string) {
    const s = normalizePath(p);
    const lower = s.toLowerCase();
    for (const dir of BG_IGNORE_DIRS) {
      if (lower.includes(dir)) return true;
    }
    const base = lower.split("/").pop() ?? "";
    if (BG_IGNORE_BASENAMES.has(base)) return true;
    return false;
  }

  function isOpenInEditor(fsPath: string) {
    try {
      const p = normalizePath(fsPath);
      return vscode.workspace.textDocuments.some((d) => normalizePath(d.uri.fsPath) === p);
    } catch {
      return false;
    }
  }

  function wasRecentlyEditedInEditor(fsPath: string, nowMs: number) {
    const p = normalizePath(fsPath);
    const t = lastEditorChangeAtMsByPath.get(p) ?? null;
    return typeof t === "number" && nowMs - t < BG_EDITOR_SUPPRESS_MS;
  }

  function stopBgWatcher() {
    try {
      bgWatcher?.dispose();
    } catch {
      // ignore
    }
    bgWatcher = null;
    if (bgDebounceTimer) clearTimeout(bgDebounceTimer);
    bgDebounceTimer = null;
  }

  function startBgWatcher() {
    if (!bgEnabled) return;
    if (!vscode.workspace.workspaceFolders?.length) return;
    if (bgWatcher) return;

    bgWatcher = vscode.workspace.createFileSystemWatcher("**/*", false, false, false);
    context.subscriptions.push(bgWatcher);

    const scheduleBgStep = () => {
      if (bgDebounceTimer) clearTimeout(bgDebounceTimer);
      bgDebounceTimer = setTimeout(() => {
        bgDebounceTimer = null;
        scheduleStep("fs_changed", { force: true });
      }, BG_DEBOUNCE_MS);
    };

    const decoder = new TextDecoder("utf-8");
    const readTextCapped = async (uri: vscode.Uri) => {
      const bytes = await vscode.workspace.fs.readFile(uri);
      // Skip binary-ish files.
      for (let i = 0; i < Math.min(bytes.length, 8192); i++) {
        if (bytes[i] === 0) return null;
      }
      const text = decoder.decode(bytes);
      return text.length > BG_TEXT_CAP_CHARS ? text.slice(0, BG_TEXT_CAP_CHARS) : text;
    };

    const recordBgDiff = (prevText: string, nextText: string) => {
      const { inserted, removed, prefixLen, suffixLen } = approxChurn(prevText, nextText);
      bgInsertedChars += inserted;
      bgDeletedChars += removed;
      const denom = Math.max(1, Math.max(prevText.length, nextText.length));
      const locality01 = clamp01((prefixLen + suffixLen) / denom);
      const w = Math.max(1, inserted + removed);
      bgLocalityWeightedSum += locality01 * w;
      bgLocalityWeight += w;
    };

    const onChanged = async (uri: vscode.Uri, kind: "create" | "change") => {
      const pRaw = uri?.fsPath ?? "";
      const p = normalizePath(pRaw);
      if (!p) return;
      if (isBgIgnoredPath(p)) return;
      const nowMs = Date.now();
      // If VS Code just told us about a real editor change, suppress background churn for a bit
      // to avoid double-counting (formatters/save hooks can also touch disk).
      if (wasRecentlyEditedInEditor(p, nowMs)) return;

      let next: string | null = null;
      try {
        next = await readTextCapped(uri);
      } catch {
        return;
      }
      if (next === null) return;
      const prev = lastBgTextByPath.get(p) ?? null;
      // Important: only treat "missing baseline" as real churn on CREATE.
      // For CHANGE, if we don't have a baseline yet (watcher enabled mid-session),
      // initialize baseline without inventing churn.
      if (prev !== null) recordBgDiff(prev, next);
      else if (kind === "create") recordBgDiff("", next);
      lastBgTextByPath.set(p, next);
      touchedPathsSinceStep.add(p);
      scheduleBgStep();
    };

    const onDeleted = (uri: vscode.Uri) => {
      const pRaw = uri?.fsPath ?? "";
      const p = normalizePath(pRaw);
      if (!p) return;
      if (isBgIgnoredPath(p)) return;
      const nowMs = Date.now();
      if (wasRecentlyEditedInEditor(p, nowMs)) return;
      const prev = lastBgTextByPath.get(p) ?? null;
      if (prev !== null) {
        // Deletions should count as churn and look "diffuse" (locality ~ 0).
        recordBgDiff(prev, "");
        lastBgTextByPath.delete(p);
        touchedPathsSinceStep.add(p);
        scheduleBgStep();
      }
    };

    bgWatcher.onDidCreate((u) => void onChanged(u, "create"));
    bgWatcher.onDidChange((u) => void onChanged(u, "change"));
    bgWatcher.onDidDelete((u) => onDeleted(u));
  }

  function refreshBgWatcher() {
    bgEnabled = (cfg().get<boolean>("backgroundTrackingEnabled") ?? false) === true;
    stopBgWatcher();
    startBgWatcher();
  }

  function pendingChurnChars() {
    return (
      Math.max(0, editorInsertedChars) +
      Math.max(0, editorDeletedChars) +
      Math.max(0, saveFallbackInsertedChars) +
      Math.max(0, saveFallbackDeletedChars) +
      Math.max(0, bgInsertedChars) +
      Math.max(0, bgDeletedChars)
    );
  }

  // File activity tracking (ms per file between snapshots)
  const activeMsByFile = new Map<string, number>();
  let activePath: string | null = vscode.window.activeTextEditor?.document?.uri?.fsPath ?? null;
  let activeStartedAt = Date.now();

  function push(ev: TelemetryEvent) {
    buffered.push(ev);

    // Update current local goal stats (best-effort).
    ensureLocalGoal();
    const cur = localGoals[currentGoalIndex] ?? null;
    if (!cur) return;

    if (ev.type === "GIT_DIFF_SNAPSHOT") {
      const files = typeof (ev.payload as any)?.files_changed === "number" ? (ev.payload as any).files_changed : null;
      if (typeof files === "number" && Number.isFinite(files)) cur.filesModified = Math.max(cur.filesModified, files);
    }
  }

  async function flushNow(opts?: { heartbeat?: boolean }) {
    if (flushing) return;
    flushing = true;
    try {
    const cfg = vscode.workspace.getConfiguration("promptLeverage");
    const serverUrl = cfg.get<string>("serverUrl") ?? "http://localhost:3000";
    const token = cfg.get<string>("token") ?? "";
    if (!token) {
      refreshConnIndicator();
      return;
    }

    const now = Date.now();
    const touching =
      !!opts?.heartbeat && buffered.length === 0 && now - lastHeartbeatAtMs >= HEARTBEAT_MIN_PERIOD_MS;
    if (touching) lastHeartbeatAtMs = now;

    if (buffered.length === 0) {
      if (!touching) {
        refreshConnIndicator();
        return;
      }
    } else {
      snapshotFileActivity();
    }

    // If we're idle, "touch" last_used_at without inserting events.
    const events = touching ? [] : buffered.splice(0, buffered.length);
    const result = await flushEvents({
      serverUrl,
      token,
      payload: { sessionId, repoRoot, startedAt, events },
    });
    if (result.ok) {
      lastFlushOkAtMs = Date.now();
      lastFlushError = null;
    } else {
      lastFlushError = result.error ?? "Unknown error";
    }
    refreshConnIndicator();
    if (!result.ok) {
      buffered = [...events, ...buffered];
    }
    } finally {
      flushing = false;
    }
  }

  function snapshotFileActivity() {
    // close out current active span
    if (activePath) {
      const ms = Date.now() - activeStartedAt;
      activeMsByFile.set(activePath, (activeMsByFile.get(activePath) ?? 0) + Math.max(0, ms));
    }
    activeStartedAt = Date.now();

    const active_files = [...activeMsByFile.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([path, ms_active]) => ({ path, ms_active }));

    if (active_files.length) {
      push({ ts: nowIso(), type: "FILE_ACTIVITY_SNAPSHOT", payload: { active_files } });
      activeMsByFile.clear();
    }
  }

  function computeState(): OptimizerState {
    const tail = steps.slice(-5);
    const latest = steps[steps.length - 1];
    const prev = steps.length >= 2 ? steps[steps.length - 2] : null;

    const nowMs = Date.now();
    const churn = latest?.churn ?? 0;
    const filesTouched = latest?.filesTouched ?? 0;
    const bgLocality01 = typeof latest?.bgLocality01 === "number" ? clamp01(latest.bgLocality01) : 1;
    const latestReason = latest?.reason ?? "unknown";
    const isClean = (latest?.errors ?? 0) === 0 && (latest?.warnings ?? 0) === 0;
    const bestValidationAtMs = Math.max(lastValidationOkAtMs ?? 0, lastSoftValidationOkAtMs ?? 0) || null;
    // If we have never validated, treat "staleness" as time since the first step
    // (so greenfield scaffolding doesn't instantly read as max-stale).
    const firstStepAtMs = steps.length ? Date.parse(steps[0]!.ts) : nowMs;
    const msSinceValidation =
      typeof bestValidationAtMs === "number"
        ? Math.max(0, nowMs - bestValidationAtMs)
        : Math.max(0, nowMs - (Number.isFinite(firstStepAtMs) ? firstStepAtMs : nowMs));
    let validationStaleness =
      msSinceValidation <= VALIDATION_WINDOW_MS
        ? 0
        : clamp01((msSinceValidation - VALIDATION_WINDOW_MS) / VALIDATION_WINDOW_MS);
    // If we are actively receiving background edit signals while clean, treat it as "still building"
    // rather than decaying purely due to lack of explicit validation.
    if (isClean && latestReason === "fs_changed") validationStaleness = Math.min(validationStaleness, 0.15);

    // progress: reduce issues, or make changes while staying clean.
    const prevIssues = prev ? prev.errors + 0.25 * prev.warnings : null;
    const curIssues = latest ? latest.errors + 0.25 * latest.warnings : null;
    const deltaIssues = prevIssues === null || curIssues === null ? 0 : prevIssues - curIssues; // positive is good

    const progressFromFixes = clamp01(deltaIssues / 5); // ~5 issue-score improvement => full progress v0
    const noRegressionBonus = (() => {
      if (curIssues === null || churn <= 0) return 0;
      // First comparison: treat "no change" as no regression.
      const prevForCompare = prevIssues ?? curIssues;
      if (curIssues > prevForCompare) return 0;
      const churnFactor = clamp01(churn / 200);
      const base = curIssues === 0 ? 0.06 : 0.02;
      return base + 0.04 * churnFactor;
    })();
    const progress = Math.max(progressFromFixes, noRegressionBonus);

    // Staying clean while making changes is a meaningful (if provisional) signal in "auto-apply" workflows.
    // Make churn less punitive when diagnostics are green so the meter doesn't pin low indefinitely.
    const cleanScale = latestReason === "fs_changed" ? 700 : 220;
    // Ratio-based log cost: makes small clean edits cheap, large scaffolding saturates smoothly.
    // (Previous curve made moderate churn look too expensive, suppressing convergence during greenfield work.)
    const ratio = Math.max(0, churn) / Math.max(1, cleanScale);
    const cleanCost = clamp01(Math.log1p(ratio) / Math.log1p(8));
    const cost = isClean ? cleanCost : clamp01(churn / 80); // background churn is less punitive
    const leverage = cost > 0 ? progress / cost : progress > 0 ? 1 : 0;

    // similarity: how "stuck" the failure signature is across the recent window.
    const sigs = tail.map((s) => s.signature).filter(Boolean);
    let similarity = 0;
    if (sigs.length) {
      const counts = new Map<string, number>();
      for (const s of sigs) counts.set(s, (counts.get(s) ?? 0) + 1);
      const max = Math.max(...counts.values());
      similarity = clamp01(max / sigs.length);
    }
    // If diagnostics are clean, a repeated "e:0,w:0" signature is not "stuck".
    if (isClean) similarity = 0;

    // low-leverage: progress flat with churn.
    const low =
      !isClean &&
      tail.length >= 5 &&
      tail.slice(1).every((s, i) => {
        const p = tail[i];
        const d = p.errors - s.errors;
        const prog = clamp01(d / 5);
        const c = clamp01(s.churn / 80);
        const lev = c > 0 ? prog / c : prog > 0 ? 1 : 0;
        return lev < 0.55;
      });

    let mode: SessionMode = "OnTrack";
    let note = "On track.";
    if (low && similarity > 0.7) {
      mode = "Looping";
      note = "Low progress detected across last 5 steps with a similar failure signature.";
    } else if (low) {
      mode = "Drifting";
      note = "Progress is low relative to churn. Consider narrowing scope or validating earlier.";
    } else if (isClean && latestReason !== "fs_changed" && validationStaleness > 0.45 && cost > 0.55) {
      mode = "Drifting";
      note = "Changes are accumulating without a recent validation (run typecheck/build/tests).";
    }

    const rollingLeverage = Number.isFinite(leverage) ? Math.max(0, Math.min(2, leverage)) : 0;

    const workPhase: OptimizerState["workPhase"] = (() => {
      const sinceStep = nowMs - lastStepAtMs;
      const checkpointReason = latestReason === "task_finished" || latestReason === "git_commit";
      if (checkpointReason && sinceStep <= PHASE_CHECKPOINT_WINDOW_MS) return "checkpointing";
      if (pendingChurnChars() > 0) return "executing";
      if (sinceStep <= PHASE_EXECUTING_WINDOW_MS) return "executing";
      return "idle";
    })();

    // "Construction coherence": clean + multi-file + focused locality should increase confidence
    // that you're assembling a real system (even before explicit validation).
    const files01 = clamp01(Math.log1p(Math.max(0, filesTouched)) / Math.log1p(8));
    const construction01 = clamp01(0.55 * files01 + 0.45 * bgLocality01);

    const stalenessWeight = isClean && workPhase === "executing" ? 0.35 : 0.9;

    // "Probability of converging" — 0..1 score.
    // Higher leverage increases it; high similarity (stuck signatures) decreases it.
    let pConverging = clamp01(
      sigmoid(
        2.2 * (rollingLeverage - 0.55) + // main positive driver
          0.35 * (progress - 0.1) - // small extra lift when progress exists
          (isClean ? 0.55 * (construction01 - 0.4) : 0) - // greenfield system-building lift
          1.6 * similarity - // being stuck is bad
          0.25 * cost - // expensive steps reduce confidence
          stalenessWeight * validationStaleness, // if you're churning without validating, confidence should decay
      ),
    );

    const testsFresh =
      typeof lastTestsGreenAtMs === "number" && nowMs - lastTestsGreenAtMs <= VALIDATION_WINDOW_MS;
    const validatedFresh =
      typeof lastValidationOkAtMs === "number" && nowMs - lastValidationOkAtMs <= VALIDATION_WINDOW_MS;
    const softFresh =
      typeof lastSoftValidationOkAtMs === "number" && nowMs - lastSoftValidationOkAtMs <= SOFT_VALIDATION_WINDOW_MS;

    // Keep greenfield building high-confidence after a recent checkpoint.
    if (isClean) {
      if (testsFresh) pConverging = Math.max(pConverging, CLEAN_TESTS_GREEN_P_FLOOR);
      else if (validatedFresh) pConverging = Math.max(pConverging, CLEAN_VALIDATED_P_FLOOR);
      else if (softFresh) pConverging = Math.max(pConverging, CLEAN_SOFT_VALIDATED_P_FLOOR);
    }

    const validation: OptimizerState["validation"] = (() => {
      if (testsFresh) return { kind: "tests_green", ageMs: nowMs - lastTestsGreenAtMs! };
      if (validatedFresh) return { kind: "validated", ageMs: nowMs - lastValidationOkAtMs! };
      if (softFresh) return { kind: "soft", ageMs: nowMs - lastSoftValidationOkAtMs! };
      return { kind: "none", ageMs: null };
    })();

    const evidenceLevel: OptimizerState["evidenceLevel"] =
      validation.kind === "tests_green" ? "tests_green" : validation.kind === "validated" ? "validated" : "provisional";

    const actionRecommendation: OptimizerState["actionRecommendation"] = (() => {
      if (mode === "Looping") return "checkpoint_now";
      // If we have errors, prefer checkpointing earlier.
      if (!isClean && mode === "Drifting") return "checkpoint_now";
      if (!isClean && typeof pConverging === "number" && Number.isFinite(pConverging) && pConverging < 0.5) return "checkpoint_now";

      // Clean + executing is usually constructive in agent mode; keep it provisional but don't nag.
      if (isClean && workPhase === "executing" && evidenceLevel === "provisional") return "keep_coding";

      // If clean but idle and we have no evidence, nudge for a checkpoint.
      if (isClean && workPhase === "idle" && validation.kind === "none" && validationStaleness > 0.35) return "checkpoint_now";

      if (mode === "Drifting" && validation.kind === "none") return "checkpoint_now";
      if (typeof pConverging === "number" && Number.isFinite(pConverging) && pConverging < 0.4) return "checkpoint_now";
      return "keep_coding";
    })();
    return {
      mode,
      actionRecommendation,
      workPhase,
      evidenceLevel,
      iteration: iterationSinceAcceptance,
      rollingLeverage,
      pConverging,
      validation,
      globalIntent,
      localIntent,
      similarity,
      churn,
      progress,
      cost,
      note,
      trajectory,
      backgroundTrackingEnabled: bgEnabled,
    };
  }

  function publish(reason?: string) {
    const state = computeState();
    latestState = state;
    lastMode = state.mode;
    status.text = `$(pulse) Prompt: ${state.mode}`;
    provider.postState(state);
    provider.postData(buildPanelData());
    panelTab?.postState(state);
    panelTab?.postData(buildPanelData());
    hud?.postState(state);

    // During real work (typing/auto-apply), keep the website chart feeling live by emitting
    // rate-limited snapshots. Always emit if mode/validation changes.
    const now = Date.now();
    const activeReason =
      reason === "text_changed" ||
      reason === "file_saved" ||
      reason === "fs_changed" ||
      reason === "diagnostics_changed" ||
      reason === "active_editor_changed";
    const modeChanged = lastOptimizerSnapshotMode !== null && lastOptimizerSnapshotMode !== state.mode;
    const validationChanged =
      lastOptimizerSnapshotValidation !== null && lastOptimizerSnapshotValidation !== state.validation.kind;
    if (!emitOptimizerSnapshot) {
      if (modeChanged || validationChanged) {
        emitOptimizerSnapshot = true;
      } else if (activeReason && now - lastOptimizerSnapshotAtMs >= LIVE_SNAPSHOT_MIN_INTERVAL_MS) {
        emitOptimizerSnapshot = true;
      }
    }

    if (emitOptimizerSnapshot) {
      // Upload derived state so the website can graph convergence over time.
      // Smooth lightly across snapshots to reduce sawtooth.
      const alpha = 0.35;
      const p0 = state.pConverging;
      const p = lastSnapshotSmoothedP === null ? p0 : alpha * p0 + (1 - alpha) * lastSnapshotSmoothedP;
      lastSnapshotSmoothedP = p;
      emitOptimizerSnapshot = false;
      lastOptimizerSnapshotAtMs = now;
      lastOptimizerSnapshotMode = state.mode;
      lastOptimizerSnapshotValidation = state.validation.kind;
      push({
        ts: nowIso(),
        type: "OPTIMIZER_STATE_SNAPSHOT",
        payload: {
          mode: state.mode,
          iteration: state.iteration,
          rollingLeverage: Number(state.rollingLeverage.toFixed(4)),
          pConverging: Number(p.toFixed(4)),
          similarity: Number(state.similarity.toFixed(4)),
          churn: Math.round(state.churn),
          progress: Number(state.progress.toFixed(4)),
          cost: Number(state.cost.toFixed(4)),
          validation: state.validation.kind,
        },
      });
      // Ship the snapshot immediately so the dashboard can update without waiting for the periodic flush timer.
      void flushNow();
    }
  }

  function snapshotDiagnostics(pushEvent: boolean = true) {
    const all = vscode.languages.getDiagnostics();
    let errors = 0;
    let warnings = 0;
    const top: Array<{ code?: string; message: string; file?: string }> = [];

    for (const [uri, diags] of all) {
      for (const d of diags) {
        if (d.severity === vscode.DiagnosticSeverity.Error) errors++;
        else if (d.severity === vscode.DiagnosticSeverity.Warning) warnings++;
      }
      if (top.length < 6 && diags.length) {
        const d = diags[0]!;
        top.push({
          code: typeof d.code === "string" ? d.code : undefined,
          message: String(d.message ?? "").slice(0, 160),
          file: uri.fsPath,
        });
      }
    }

    if (pushEvent) {
      push({
        ts: nowIso(),
        type: "DIAGNOSTICS_SNAPSHOT",
        payload: { errors, warnings, top },
      });
    }

    return {
      errors,
      warnings,
      signature:
        top.map((t) => `${t.code ?? ""}:${t.message}`).join("|") || `e:${errors},w:${warnings}`,
    };
  }

  function snapshotEditorChurn() {
    const inserted_chars = editorInsertedChars + saveFallbackInsertedChars + bgInsertedChars;
    const deleted_chars = editorDeletedChars + saveFallbackDeletedChars + bgDeletedChars;
    const churn = Math.max(0, inserted_chars) + Math.max(0, deleted_chars);
    const filesTouched = touchedPathsSinceStep.size;
    const bgLocality01 = bgLocalityWeight > 0 ? clamp01(bgLocalityWeightedSum / bgLocalityWeight) : 1;
    editorInsertedChars = 0;
    editorDeletedChars = 0;
    saveFallbackInsertedChars = 0;
    saveFallbackDeletedChars = 0;
    bgInsertedChars = 0;
    bgDeletedChars = 0;
    bgLocalityWeightedSum = 0;
    bgLocalityWeight = 0;
    touchedPathsSinceStep.clear();

    push({
      ts: nowIso(),
      type: "EDITOR_CHURN_SNAPSHOT",
      payload: { inserted_chars, deleted_chars, churn_chars: churn, files_touched: filesTouched, bg_locality01: bgLocality01 },
    });

    // Also emit per-file churn + edit-region fingerprints for higher-order behavioral signals.
    if (churnByPath.size) {
      const top_files = [...churnByPath.entries()]
        .map(([path, v]) => ({ path, inserted_chars: v.inserted, deleted_chars: v.deleted, churn_chars: v.inserted + v.deleted }))
        .sort((a, b) => b.churn_chars - a.churn_chars)
        .slice(0, 10);
      push({ ts: nowIso(), type: "FILE_CHURN_SNAPSHOT", payload: { top_files } });
      churnByPath.clear();
    }
    if (regionTotal > 0) {
      const top_regions = [...regionCounts.entries()]
        .map(([region_hash, edits]) => ({ region_hash, edits }))
        .sort((a, b) => b.edits - a.edits)
        .slice(0, 10);
      push({ ts: nowIso(), type: "EDIT_REGION_SNAPSHOT", payload: { top_regions, total: regionTotal } });
      regionCounts.clear();
      regionTotal = 0;
    }

    return { churn, inserted_chars, deleted_chars, filesTouched, bgLocality01 };
  }

  async function snapshotGitDiff() {
    if (!repoRoot) return { churn: 0 };
    try {
      const diff = await vscode.workspace.fs.readFile(vscode.Uri.file(repoRoot + "/.git/HEAD"));
      // noop read: keeps function async even if git isn't accessible
      void diff;
    } catch {
      // ignore
    }

    // Use git CLI if available.
    let filesChanged = 0;
    let insertions = 0;
    let deletions = 0;
    try {
      const { execFile } = await import("node:child_process");
      const out = await new Promise<string>((resolve) => {
        execFile("git", ["diff", "--numstat"], { cwd: repoRoot }, (err, stdout) => {
          if (err) return resolve("");
          resolve(String(stdout ?? ""));
        });
      });

      const lines = out.split("\n").map((l) => l.trim()).filter(Boolean);
      filesChanged = lines.length;
      for (const line of lines) {
        const [a, b] = line.split(/\s+/);
        const ins = a === "-" ? 0 : Number(a);
        const del = b === "-" ? 0 : Number(b);
        if (Number.isFinite(ins)) insertions += ins;
        if (Number.isFinite(del)) deletions += del;
      }
    } catch {
      // ignore
    }

    push({
      ts: nowIso(),
      type: "GIT_DIFF_SNAPSHOT",
      payload: { files_changed: filesChanged, insertions, deletions },
    });

    return { churn: insertions + deletions };
  }

  async function step(reason: string) {
    const diag = snapshotDiagnostics();
    const editor = snapshotEditorChurn();
    const churn = editor.churn;
    // Optional extra context when inside a git repo (not used for scoring).
    void snapshotGitDiff();
    const signature = diag.signature;
    steps.push({
      ts: nowIso(),
      reason,
      errors: diag.errors,
      warnings: diag.warnings,
      churn,
      filesTouched: editor.filesTouched,
      bgLocality01: editor.bgLocality01,
      signature,
    });
    iterationSinceAcceptance += 1;

    lastDiagSignature = signature;
    lastDiagErrors = diag.errors;
    lastDiagWarnings = diag.warnings;

    // Soft validation: if you made a substantial change chunk while staying clean,
    // treat it as a provisional checkpoint so the meter doesn't punish "no-tests" workflows.
    if (diag.errors === 0 && diag.warnings === 0 && churn >= SOFT_VALIDATION_CHURN_THRESHOLD) {
      const okReason = reason === "text_changed" || reason === "file_saved" || reason === "fs_changed";
      const nowMs = Date.now();
      const gapOk = lastSoftValidationOkAtMs === null || nowMs - lastSoftValidationOkAtMs >= SOFT_VALIDATION_MIN_GAP_MS;
      if (okReason && gapOk) {
        lastSoftValidationOkAtMs = nowMs;
      }
    }

    // trajectory point (compute AFTER soft validation so the displayed bars match the floor)
    const state = computeState();
    trajectory = [...trajectory, { step: trajectory.length + 1, p: state.pConverging, mode: state.mode }].slice(-40);
    const cur = localGoals[currentGoalIndex] ?? null;
    if (cur) {
      const p = typeof state.pConverging === "number" ? state.pConverging : 0;
      const v = Math.round(Math.max(0, Math.min(100, p * 100)));
      cur.progress = v;

      // Momentum sparkline: "buyable" variance should correlate with diff shape,
      // and it should not drift when idle (no churn).
      const filesTouched = typeof (editor as any).filesTouched === "number" ? (editor as any).filesTouched : 0;
      if (churn > 0 || filesTouched > 0) {
        const isClean = (diag.errors ?? 0) === 0 && (diag.warnings ?? 0) === 0;
        const base = isClean ? 0.50 : 0.22;
        const lev01 = clamp01((state.rollingLeverage ?? 0) / 0.75); // 0..1 (typical useful range)
        const cost01 = clamp01(state.cost ?? 0);
        const staleness01 = clamp01(state.validation?.ageMs ? (state.validation.ageMs / (3 * 60 * 1000)) : 1);
        const churn01 = clamp01(Math.log1p(Math.max(0, churn)) / Math.log1p(2400));
        const ins = typeof editor.inserted_chars === "number" ? Math.max(0, editor.inserted_chars) : 0;
        const del = typeof editor.deleted_chars === "number" ? Math.max(0, editor.deleted_chars) : 0;
        const total = Math.max(1, ins + del);
        const balance01 = 1 - Math.min(1, Math.abs(ins - del) / total); // 1 = balanced, 0 = one-sided
        const files01 = clamp01(Math.log1p(Math.max(0, filesTouched)) / Math.log1p(6));
        const bgLocality01 = typeof (editor as any).bgLocality01 === "number" ? clamp01((editor as any).bgLocality01) : 1;
        const diffuse01 = 1 - bgLocality01;

        const mom01 = clamp01(
          base +
            0.18 * (lev01 - 0.5) -
            0.08 * (cost01 - 0.5) -
            0.14 * staleness01 +
            0.18 * (churn01 - 0.35) +
            0.10 * (balance01 - 0.5) +
            0.10 * (files01 - 0.25) +
            0.08 * (diffuse01 - 0.2) +
            (isClean ? 0.07 : 0),
        );
        // Contrast curve: stretch mid-band differences for visible bar-to-bar variation.
        const center = 0.58;
        const contrasted01 = clamp01(center + (mom01 - center) * 1.75);
        // Keep more resolution so small step-to-step changes remain visible.
        const mom = Math.round(clamp(contrasted01 * 1000, 0, 1000)) / 10;
        cur.leverageTrend = [...cur.leverageTrend, mom].slice(-40);
      }
    }

    publish(reason);

    // nudge events
    const ignored = typeof ignoredUntilTs === "number" && Date.now() < ignoredUntilTs;
    if (!ignored && state.mode === "Looping" && lastMode !== "Looping") {
      push({ ts: nowIso(), type: "NUDGE_SHOWN", payload: { kind: "LOOP_WARNING", reason } });
      vscode.window.showWarningMessage("Prompt Leverage: Checkpoint now — low progress across last 5 steps.", "Ignore").then((choice) => {
        if (choice === "Ignore") {
          ignoredUntilTs = Date.now() + 10 * 60 * 1000; // snooze 10 min
          push({ ts: nowIso(), type: "NUDGE_DISMISSED", payload: { kind: "LOOP_WARNING" } });
        }
      });
    }
  }

  // Telemetry flush loop (restartable if config changes)
  let flushTimer: NodeJS.Timeout | null = null;
  const startFlushTimer = () => {
    if (flushTimer) clearInterval(flushTimer);
    const cfg = vscode.workspace.getConfiguration("promptLeverage");
    const interval = Math.max(1500, Math.min(60000, cfg.get<number>("flushIntervalMs") ?? 5000));

    flushTimer = setInterval(async () => {
      await flushNow({ heartbeat: true });
    }, interval);
  };

  startFlushTimer();
  context.subscriptions.push({ dispose: () => flushTimer && clearInterval(flushTimer) });
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("promptLeverage.flushIntervalMs")) startFlushTimer();
    }),
  );

  // Git commit acceptance detection (poll HEAD)
  let lastHead: string | null = null;
  const readHead = async (): Promise<string | null> => {
    if (!repoRoot) return null;
    try {
      const { execFile } = await import("node:child_process");
      return await new Promise<string | null>((resolve) => {
        execFile("git", ["rev-parse", "HEAD"], { cwd: repoRoot }, (err, stdout) => {
          if (err) return resolve(null);
          const s = String(stdout ?? "").trim();
          resolve(s || null);
        });
      });
    } catch {
      return null;
    }
  };

  const headTimer = setInterval(async () => {
    const head = await readHead();
    if (!head) return;
    if (lastHead && head !== lastHead) {
      iterationSinceAcceptance = 0;
      push({ ts: nowIso(), type: "ACCEPTANCE_EVENT", payload: { kind: "git_commit" } });
      // A commit is a stable moment for graphing.
      emitOptimizerSnapshot = true;
      scheduleStep("git_commit", { force: true });
    }
    lastHead = head;
  }, 8000);
  context.subscriptions.push({ dispose: () => clearInterval(headTimer) });

  // Trigger steps on key signals.
  function scheduleStep(reason: string, opts?: { force?: boolean }) {
    const force = opts?.force ?? false;
    if (force) {
      pendingForceReason = reason;
      // Don't let continuous edits cancel the live tick; keep at most one force timer pending.
      if (stepTimerForce) return;
      stepTimerForce = setTimeout(() => {
        const r = pendingForceReason ?? "scheduled";
        pendingForceReason = null;
        stepTimerForce = null;
        void tryRunStep(true, r);
      }, 150);
      return;
    }

    pendingReason = reason;
    if (stepTimer) clearTimeout(stepTimer);
    // Typing should not make the panel feel "live"; use an idle debounce so we sample edits in chunks.
    const delayMs = reason === "text_changed" ? 1600 : 650;
    stepTimer = setTimeout(() => {
      const r = pendingReason ?? "scheduled";
      pendingReason = null;
      stepTimer = null;
      void tryRunStep(false, r);
    }, delayMs);
  }

  async function tryRunStep(force: boolean, reason: string) {

    const now = Date.now();
    const urgent =
      force ||
      reason === "file_saved" ||
      reason === "task_finished" ||
      reason === "git_commit";

    if (!urgent && now - lastStepAtMs < MIN_STEP_INTERVAL_MS) {
      const wait = Math.max(0, MIN_STEP_INTERVAL_MS - (now - lastStepAtMs));
      if (stepTimer) clearTimeout(stepTimer);
      stepTimer = setTimeout(() => {
        stepTimer = null;
        void tryRunStep(false, reason);
      }, wait);
      return;
    }

    const churnNow = pendingChurnChars();

    // Diagnostics can be noisy; only snapshot on diagnostics_changed if something really changed.
    if (reason === "diagnostics_changed" && churnNow === 0 && !urgent) {
      const diag = snapshotDiagnostics(false);
      const changed =
        lastDiagSignature === null ||
        diag.signature !== lastDiagSignature ||
        diag.errors !== lastDiagErrors ||
        diag.warnings !== lastDiagWarnings;
      if (!changed) return;
    }

    // Ignore pure focus changes without churn.
    if (reason === "active_editor_changed" && churnNow === 0 && !urgent) return;

    // If literally nothing changed and this isn't urgent, skip.
    if (churnNow === 0 && !urgent && reason !== "startup") return;

    lastStepAtMs = Date.now();
    await step(reason);
  }

  context.subscriptions.push(vscode.languages.onDidChangeDiagnostics(() => scheduleStep("diagnostics_changed")));
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument((e) => {
      if (!e?.contentChanges?.length) return;
      // Mark this file as "recently edited in editor" so background fs watcher doesn't double-count.
      try {
        const uri = e.document?.uri;
        const fsPath = uri?.scheme === "file" ? normalizePath(uri.fsPath) : null;
        if (fsPath) lastEditorChangeAtMsByPath.set(fsPath, Date.now());
        if (fsPath) touchedPathsSinceStep.add(fsPath);
      } catch {
        // ignore
      }
      const fsPath = e.document?.uri?.scheme === "file" ? normalizePath(e.document.uri.fsPath) : null;
      for (const c of e.contentChanges) {
        // inserted text length (chars). deleted chars are provided as rangeLength.
        const ins = typeof c.text === "string" ? c.text.length : 0;
        const del = typeof c.rangeLength === "number" ? c.rangeLength : 0;
        editorInsertedChars += ins;
        editorDeletedChars += del;
        recordChurnForPath(fsPath, ins, del);
        try {
          const startLine = c.range?.start?.line ?? 0;
          const endLine = c.range?.end?.line ?? startLine;
          recordRegionFingerprint(fsPath, startLine, endLine);
        } catch {
          // ignore
        }
      }
      // Debounce typing: run a step after an idle pause, but trigger an occasional "burst" step
      // during large / continuous edit streams (e.g. agent output) so the panel moves live.
      const now = Date.now();
      const churnNow = pendingChurnChars();
      const canBurst = now - lastTextBurstAtMs >= TEXT_BURST_COOLDOWN_MS;
      const tooLongSinceLastStep = now - lastStepAtMs >= TEXT_MAX_LIVE_INTERVAL_MS;
      const burst =
        churnNow >= TEXT_BURST_CHURN_THRESHOLD ||
        (tooLongSinceLastStep && churnNow > 0);

      if (burst && canBurst) {
        lastTextBurstAtMs = now;
        scheduleStep("text_changed", { force: true });
      } else {
        scheduleStep("text_changed");
      }
    }),
  );
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((ed) => {
      // close out previous active span
      if (activePath) {
        const ms = Date.now() - activeStartedAt;
        activeMsByFile.set(activePath, (activeMsByFile.get(activePath) ?? 0) + Math.max(0, ms));
      }
      activeStartedAt = Date.now();
      activePath = ed?.document?.uri?.fsPath ?? null;
      scheduleStep("active_editor_changed");
    }),
  );
  const approxChurn = (prev: string, next: string) => {
    // Cheap approximation assuming a few contiguous edit regions.
    let i = 0;
    const minLen = Math.min(prev.length, next.length);
    while (i < minLen && prev.charCodeAt(i) === next.charCodeAt(i)) i++;

    let j = 0;
    while (
      j < minLen - i &&
      prev.charCodeAt(prev.length - 1 - j) === next.charCodeAt(next.length - 1 - j)
    ) {
      j++;
    }

    const removed = Math.max(0, prev.length - i - j);
    const inserted = Math.max(0, next.length - i - j);
    return { removed, inserted, churn: removed + inserted, prefixLen: i, suffixLen: j };
  };

  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument((doc) => {
      // Update files-modified in a git-free way (best-effort).
      try {
        ensureLocalGoal();
        const cur = localGoals[currentGoalIndex] ?? null;
        const path = doc.uri?.fsPath ?? null;
        if (cur && path) {
          cur.touchedFiles.add(path);
          cur.filesModified = Math.max(cur.filesModified, cur.touchedFiles.size);
        }
        if (path) touchedPathsSinceStep.add(normalizePath(path));
      } catch {
        // ignore
      }

      try {
        const key = doc.uri.toString();
        const next = doc.getText();
        const prev = lastSavedTextByUri.get(key) ?? null;
        if (prev !== null) {
          const { inserted, removed } = approxChurn(prev, next);
          saveFallbackInsertedChars += inserted;
          saveFallbackDeletedChars += removed;
          const fsPath = doc.uri?.scheme === "file" ? normalizePath(doc.uri.fsPath) : null;
          recordChurnForPath(fsPath, inserted, removed);
        }

        // Keep a bounded amount of text to avoid memory blowups.
        const capped = next.length > 200_000 ? next.slice(0, 200_000) : next;
        lastSavedTextByUri.set(key, capped);
      } catch {
        // ignore
      }

      scheduleStep("file_saved", { force: true });
    }),
  );

  // Background watcher (opt-in)
  refreshBgWatcher();
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("promptLeverage.backgroundTrackingEnabled")) {
        refreshBgWatcher();
        publish();
      }
    }),
  );

  context.subscriptions.push(
    vscode.tasks.onDidEndTaskProcess((e) => {
      const name = e.execution.task.name ?? "";
      const exitCode = typeof e.exitCode === "number" ? e.exitCode : null;
      const kind: string =
        /test/i.test(name) ? "test" :
        /build/i.test(name) ? "build" :
        /lint/i.test(name) ? "lint" :
        /type/i.test(name) ? "typecheck" :
        "other";
      push({ ts: nowIso(), type: "COMMAND_RAN", payload: { kind, name, exit_code: exitCode } });
      if (exitCode === 0 && (kind === "test" || kind === "build" || kind === "lint" || kind === "typecheck")) {
        lastValidationOkAtMs = Date.now();
      }
      if (kind === "test" && exitCode === 0) {
        iterationSinceAcceptance = 0;
        push({ ts: nowIso(), type: "ACCEPTANCE_EVENT", payload: { kind: "tests_green" } });
        lastTestsGreenAtMs = Date.now();
      }
      // A command finishing is a stable moment for graphing.
      emitOptimizerSnapshot = true;
      scheduleStep("task_finished", { force: true });
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.setToken", async () => {
      const val = await vscode.window.showInputBox({
        prompt: "Paste the telemetry token from /api/telemetry/token",
        password: true,
        ignoreFocusOut: true,
      });
      if (typeof val === "string") {
        await vscode.workspace.getConfiguration("promptLeverage").update("token", val, vscode.ConfigurationTarget.Global);
        // Emit an immediate ping so the website can show "Connected" without waiting
        // for the next periodic flush or a new step.
        push({
          ts: nowIso(),
          type: "TOKEN_SET",
          payload: {
            sessionId,
            repoRoot,
            token_len: val.length,
          },
        });
        publish();
        void flushNow();
        vscode.window.showInformationMessage("Prompt Leverage: token saved.");
      }
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.toggleBackgroundTracking", async () => {
      const cur = (cfg().get<boolean>("backgroundTrackingEnabled") ?? false) === true;
      await cfg().update("backgroundTrackingEnabled", !cur, vscode.ConfigurationTarget.Workspace);
      refreshBgWatcher();
      publish();
      vscode.window.showInformationMessage(`Prompt Leverage: background tracking ${!cur ? "enabled" : "disabled"}.`);
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.openPanel", async () => {
      // Focus the left-side Prompt Leverage view container.
      try {
        await vscode.commands.executeCommand("workbench.view.extension.promptLeverage");

        // Ensure the sidebar is focused and the actual view is revealed
        // (the container can open "blank" if the view was hidden).
        try {
          await vscode.commands.executeCommand("workbench.action.focusSideBar");
        } catch {
          // ignore
        }

        const openAttempts: Array<() => Thenable<unknown>> = [
          // VS Code built-in command (takes view id)
          () => vscode.commands.executeCommand("workbench.action.openView", "promptLeverage.view"),
          // Some builds expect an object arg
          () => vscode.commands.executeCommand("workbench.action.openView", { viewId: "promptLeverage.view" }),
          // Fallback (works if the focus command exists)
          () => vscode.commands.executeCommand("promptLeverage.view.focus"),
        ];
        for (const fn of openAttempts) {
          try {
            await fn();
            break;
          } catch {
            // keep trying
          }
        }

        // Wait briefly for the webview to actually resolve, retrying openView while we wait.
        const t0 = Date.now();
        while (!provider.isReady() && Date.now() - t0 < 1500) {
          try {
            await vscode.commands.executeCommand("workbench.action.openView", "promptLeverage.view");
          } catch {
            // ignore
          }
          try {
            await vscode.commands.executeCommand("workbench.action.openView", { viewId: "promptLeverage.view" });
          } catch {
            // ignore
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 80));
        }
        provider.reveal();

        // Poke the webview so it renders immediately.
        provider.postData(buildPanelData());
        if (latestState) provider.postState(latestState);
      } catch (e) {
        vscode.window.showErrorMessage(
          `Prompt Leverage: failed to open panel (${e instanceof Error ? e.message : String(e)})`,
        );
      }
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.openPanelTab", async () => {
      if (!panelTab) {
        panelTab = PromptLeveragePanelTab.create(
          context,
          () => latestState,
          () => buildPanelData(),
          onIntent,
          () => {
            panelTab = null;
          },
        );
      } else {
        panelTab.reveal();
      }
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.openHud", async () => {
      if (!hud) {
        hud = PromptLeverageHudPanel.create(context, () => latestState, () => {
          hud = null;
        });
      } else {
        hud.reveal();
      }
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.insertText", async (text: unknown) => {
      const content = typeof text === "string" ? text : "";
      if (!content) return;
      const ed = vscode.window.activeTextEditor;
      if (!ed) return;
      await ed.edit((b) => {
        b.insert(ed.selection.active, content);
      });
    }),
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("promptLeverage.ignoreNudge", async () => {
      ignoredUntilTs = Date.now() + 10 * 60 * 1000;
      push({ ts: nowIso(), type: "NUDGE_DISMISSED", payload: { kind: "LOOP_WARNING", source: "panel" } });
      vscode.window.showInformationMessage("Prompt Leverage: nudges snoozed for 10 minutes.");
    }),
  );

  // Initial publish
  publish();
  scheduleStep("startup");
}

export function deactivate() {}

