import * as vscode from "vscode";
import crypto from "node:crypto";

import { PromptLeverageViewProvider } from "./panelView";
import type { OptimizerState, SessionMode, TelemetryEvent } from "./types";
import { flushEvents } from "./telemetryClient";
import { PromptLeverageHudPanel } from "./hudPanel";
import { AskPanel } from "./askPanel";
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

type Step = {
  ts: string;
  errors: number;
  warnings: number;
  churn: number;
  signature: string; // stable-ish signature for similarity
};

export function activate(context: vscode.ExtensionContext) {
  let latestState: OptimizerState | null = null;
  let globalIntent: string | null = (context.globalState.get("promptLeverage.globalIntent") as string | undefined) ?? null;
  let localIntent: string | null = (context.globalState.get("promptLeverage.localIntent") as string | undefined) ?? null;

  type LocalGoal = {
    name: string;
    startedAtMs: number;
    promptCount: number;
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
    promptCount: 0,
    filesModified: 0,
    leverageTrend: [],
    progress: 0,
    touchedFiles: new Set<string>(),
  });

  const isEmptyPlaceholderGoal = (g: LocalGoal) =>
    g.name === "" &&
    g.promptCount === 0 &&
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
        promptCount: g.promptCount,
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
          g.promptCount = 0;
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
    ({ text, uploadFullText }) => void runAskInPanel(text, uploadFullText),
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
  let askPanel: AskPanel | null = null;
  let askMessages: Array<{ role: "user" | "assistant"; content: string }> = [];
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
  const lastSavedTextByUri = new Map<string, string>();

  // Step gating to avoid diagnostics noise spamming iteration and resetting churn.
  const MIN_STEP_INTERVAL_MS = 1200;
  let lastStepAtMs = 0;
  let pendingReason: string | null = null;
  let stepTimer: NodeJS.Timeout | null = null;
  let lastDiagSignature: string | null = null;
  let lastDiagErrors: number | null = null;
  let lastDiagWarnings: number | null = null;

  function pendingChurnChars() {
    return (
      Math.max(0, editorInsertedChars) +
      Math.max(0, editorDeletedChars) +
      Math.max(0, saveFallbackInsertedChars) +
      Math.max(0, saveFallbackDeletedChars)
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

    if (ev.type === "ASK_PROMPT") cur.promptCount += 1;

    if (ev.type === "GIT_DIFF_SNAPSHOT") {
      const files = typeof (ev.payload as any)?.files_changed === "number" ? (ev.payload as any).files_changed : null;
      if (typeof files === "number" && Number.isFinite(files)) cur.filesModified = Math.max(cur.filesModified, files);
    }
  }

  type AskSink = {
    setStatus: (v: "idle" | "sending") => void;
    appendAssistant: (text: string, meta?: string) => void;
    appendSystem: (text: string, meta?: string) => void;
  };

  const panelSink: AskSink = {
    setStatus: (v) => {
      provider.postAskStatus(v);
      panelTab?.postAskStatus(v);
    },
    appendAssistant: (text, meta) => {
      provider.postAskAppend({ role: "assistant", text, meta });
      panelTab?.postAskAppend({ role: "assistant", text, meta });
    },
    appendSystem: (text, meta) => {
      provider.postAskAppend({ role: "system", text, meta });
      panelTab?.postAskAppend({ role: "system", text, meta });
    },
  };

  const askPanelSink: AskSink = {
    setStatus: (v) => askPanel?.post({ type: "status", value: v }),
    appendAssistant: (text, meta) =>
      askPanel?.post({ type: "append", role: "assistant", text, meta: meta ?? "" }),
    appendSystem: (text, meta) => askPanel?.post({ type: "append", role: "system", text, meta: meta ?? "" }),
  };

  async function runAsk(opts: { text: string; uploadFullText: boolean; sink: AskSink }) {
    const text = opts.text.trim();
    if (!text) return;

    const cfg = vscode.workspace.getConfiguration("promptLeverage");
    const serverUrl = cfg.get<string>("serverUrl") ?? "http://localhost:3000";
    const token = cfg.get<string>("token") ?? "";
    if (!token) {
      opts.sink.appendSystem("Missing token. Run: Prompt Leverage: Set Telemetry Token", "error");
      return;
    }

    const askId = newId();
    const promptHash = sha256Hex(text);
    const t0 = Date.now();

    push({
      ts: nowIso(),
      type: "ASK_PROMPT",
      payload: {
        ask_id: askId,
        prompt_len: text.length,
        prompt_hash: promptHash,
        prompt_text: opts.uploadFullText ? text : null,
        global_intent: globalIntent,
        local_intent: localIntent,
      },
    });
    void flushNow();

    // Include short history for better continuity.
    askMessages = [...askMessages, { role: "user" as const, content: text }].slice(-12);

    opts.sink.setStatus("sending");
    try {
      const url = new URL("/api/ask", serverUrl);
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: askMessages,
          prompt: text,
          globalIntent,
          localIntent,
        }),
      });
      const json = (await res.json().catch(() => null)) as any;
      if (!res.ok || !json?.ok) {
        const err = typeof json?.error === "string" ? json.error : `HTTP ${res.status}`;
        throw new Error(err);
      }

      const reply = typeof json.reply === "string" ? json.reply : "";
      const latencyMs = typeof json.latencyMs === "number" ? json.latencyMs : Date.now() - t0;
      const model = typeof json.model === "string" ? json.model : "";
      const providerName = typeof json.provider === "string" ? json.provider : "";

      askMessages = [...askMessages, { role: "assistant" as const, content: reply }].slice(-12);
      opts.sink.appendAssistant(
        reply || "(empty response)",
        [providerName, model].filter(Boolean).join(" ") + (latencyMs ? ` · ${Math.round(latencyMs)}ms` : ""),
      );

      push({
        ts: nowIso(),
        type: "ASK_RESPONSE",
        payload: {
          ask_id: askId,
          prompt_hash: promptHash,
          response_len: reply.length,
          response_text: opts.uploadFullText ? reply : null,
          provider: providerName || null,
          model: model || null,
          latency_ms: latencyMs,
        },
      });
      void flushNow();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Ask failed";
      opts.sink.appendSystem(msg, "error");
      push({
        ts: nowIso(),
        type: "ASK_ERROR",
        payload: { ask_id: askId, prompt_hash: promptHash, error: msg },
      });
      void flushNow();
    } finally {
      opts.sink.setStatus("idle");
    }
  }

  async function runAskInPanel(text: string, uploadFullText: boolean) {
    await runAsk({ text, uploadFullText, sink: panelSink });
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

    const churn = latest?.churn ?? 0;

    // progress: reduce issues, or make changes while staying clean.
    const prevIssues = prev ? prev.errors + 0.25 * prev.warnings : null;
    const curIssues = latest ? latest.errors + 0.25 * latest.warnings : null;
    const deltaIssues = prevIssues === null || curIssues === null ? 0 : prevIssues - curIssues; // positive is good

    const progressFromFixes = clamp01(deltaIssues / 5); // ~5 issue-score improvement => full progress v0
    const stayedCleanBonus =
      prevIssues !== null && curIssues !== null && prevIssues === 0 && curIssues === 0 && churn > 0 ? 0.08 : 0;
    const progress = Math.max(progressFromFixes, stayedCleanBonus);

    const cost = clamp01(churn / 80); // ~80 chars churn => full cost v0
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

    // low-leverage: progress flat with churn.
    const low =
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
    }

    const rollingLeverage = Number.isFinite(leverage) ? Math.max(0, Math.min(2, leverage)) : 0;

    // "Probability of converging" — 0..1 score.
    // Higher leverage increases it; high similarity (stuck signatures) decreases it.
    const pConverging = clamp01(
      sigmoid(
        2.2 * (rollingLeverage - 0.55) + // main positive driver
          0.35 * (progress - 0.1) - // small extra lift when progress exists
          1.6 * similarity - // being stuck is bad
          0.25 * cost, // expensive steps reduce confidence
      ),
    );
    return {
      mode,
      iteration: iterationSinceAcceptance,
      rollingLeverage,
      pConverging,
      globalIntent,
      localIntent,
      similarity,
      churn,
      progress,
      cost,
      note,
      trajectory,
    };
  }

  function publish() {
    const state = computeState();
    latestState = state;
    lastMode = state.mode;
    status.text = `$(pulse) Prompt: ${state.mode}`;
    provider.postState(state);
    provider.postData(buildPanelData());
    panelTab?.postState(state);
    panelTab?.postData(buildPanelData());
    hud?.postState(state);

    // Upload derived state so the website can graph leverage over time.
    push({
      ts: nowIso(),
      type: "OPTIMIZER_STATE_SNAPSHOT",
      payload: {
        mode: state.mode,
        iteration: state.iteration,
        rollingLeverage: Number(state.rollingLeverage.toFixed(4)),
        pConverging: Number(state.pConverging.toFixed(4)),
        similarity: Number(state.similarity.toFixed(4)),
        churn: Math.round(state.churn),
        progress: Number(state.progress.toFixed(4)),
        cost: Number(state.cost.toFixed(4)),
      },
    });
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
    const inserted_chars = editorInsertedChars + saveFallbackInsertedChars;
    const deleted_chars = editorDeletedChars + saveFallbackDeletedChars;
    const churn = Math.max(0, inserted_chars) + Math.max(0, deleted_chars);
    editorInsertedChars = 0;
    editorDeletedChars = 0;
    saveFallbackInsertedChars = 0;
    saveFallbackDeletedChars = 0;

    push({
      ts: nowIso(),
      type: "EDITOR_CHURN_SNAPSHOT",
      payload: { inserted_chars, deleted_chars, churn_chars: churn },
    });

    return { churn };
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
    steps.push({ ts: nowIso(), errors: diag.errors, warnings: diag.warnings, churn, signature });
    iterationSinceAcceptance += 1;

    lastDiagSignature = signature;
    lastDiagErrors = diag.errors;
    lastDiagWarnings = diag.warnings;

    // trajectory point
    const state = computeState();
    trajectory = [...trajectory, { step: trajectory.length + 1, p: state.pConverging, mode: state.mode }].slice(-40);
    const cur = localGoals[currentGoalIndex] ?? null;
    if (cur) {
      const p = typeof state.pConverging === "number" ? state.pConverging : 0;
      const v = Math.round(Math.max(0, Math.min(100, p * 100)));
      cur.progress = v;
      cur.leverageTrend = [...cur.leverageTrend, v].slice(-40);
    }
    publish();

    // nudge events
    const ignored = typeof ignoredUntilTs === "number" && Date.now() < ignoredUntilTs;
    if (!ignored && state.mode === "Looping" && lastMode !== "Looping") {
      push({ ts: nowIso(), type: "NUDGE_SHOWN", payload: { kind: "LOOP_WARNING", reason } });
      vscode.window.showWarningMessage("Prompt Leverage: Looping detected — low progress across last 5 steps.", "Ignore").then((choice) => {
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
      scheduleStep("git_commit", { force: true });
    }
    lastHead = head;
  }, 8000);
  context.subscriptions.push({ dispose: () => clearInterval(headTimer) });

  // Trigger steps on key signals.
  function scheduleStep(reason: string, opts?: { force?: boolean }) {
    pendingReason = reason;
    const force = opts?.force ?? false;
    if (stepTimer) clearTimeout(stepTimer);
    stepTimer = setTimeout(() => void tryRunStep(force), force ? 150 : 650);
  }

  async function tryRunStep(force: boolean) {
    const reason = pendingReason ?? "scheduled";
    pendingReason = null;

    const now = Date.now();
    const urgent =
      force ||
      reason === "text_changed" ||
      reason === "file_saved" ||
      reason === "task_finished" ||
      reason === "git_commit";

    if (!urgent && now - lastStepAtMs < MIN_STEP_INTERVAL_MS) {
      const wait = Math.max(0, MIN_STEP_INTERVAL_MS - (now - lastStepAtMs));
      stepTimer = setTimeout(() => void tryRunStep(false), wait);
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
      for (const c of e.contentChanges) {
        // inserted text length (chars). deleted chars are provided as rangeLength.
        editorInsertedChars += typeof c.text === "string" ? c.text.length : 0;
        editorDeletedChars += typeof c.rangeLength === "number" ? c.rangeLength : 0;
      }
      scheduleStep("text_changed", { force: true });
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
    return { removed, inserted, churn: removed + inserted };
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
      if (kind === "test" && exitCode === 0) {
        iterationSinceAcceptance = 0;
        push({ ts: nowIso(), type: "ACCEPTANCE_EVENT", payload: { kind: "tests_green" } });
      }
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

        // Poke the webview so it renders immediately if already resolved.
        if (latestState) provider.postState(latestState);
        provider.postData(buildPanelData());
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
          ({ text, uploadFullText }) => void runAskInPanel(text, uploadFullText),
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
    vscode.commands.registerCommand("promptLeverage.openAsk", async () => {
      if (askPanel) {
        askPanel.reveal();
        return;
      }

      askPanel = AskPanel.create(
        context,
        () => ({ globalIntent, localIntent }),
        async ({ text, uploadFullText }) => {
          await runAsk({ text, uploadFullText, sink: askPanelSink });
        },
        () => {
          askPanel = null;
        },
      );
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

