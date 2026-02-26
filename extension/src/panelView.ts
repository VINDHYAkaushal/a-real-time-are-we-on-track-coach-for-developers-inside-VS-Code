import * as vscode from "vscode";
import type { OptimizerState } from "./types";

type PromptLeverageWebviewMsg =
  | { type: "ready" }
  | { type: "setIntent"; scope: "global" | "local"; text: string }
  | { type: "insert"; text: string }
  | { type: "ignore" }
  | { type: "toggleBackground" }
  | { type: "collapse" };

export function renderPromptLeverageHtml(opts?: { variant?: "view" | "hud" }) {
  const variant = opts?.variant ?? "view";
  const pad = variant === "hud" ? 0 : 0;

  // Keep it self-contained; no external assets.
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root {
        --zinc-950: #09090b;
        --zinc-900: #18181b;
        --zinc-800: #27272a;
        --zinc-700: #3f3f46;
        --zinc-600: #52525b;
        --zinc-500: #71717a;
        --zinc-400: #a1a1aa;
        --zinc-300: #d4d4d8;
        --zinc-100: #f4f4f5;

        --emerald-500: #10b981;
        --amber-500: #f59e0b;
        --red-500: #ef4444;

        --border: rgba(255,255,255,0.10);
        --muted: rgba(255,255,255,0.65);
        --text: rgba(255,255,255,0.92);
      }

      * { box-sizing: border-box; }
      html, body { height: 100%; }
      body {
        margin: 0;
        padding: ${pad}px;
        background: var(--zinc-950);
        color: var(--text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }

      a { color: inherit; }
      button { font-family: inherit; }

      .wrap { height: 100%; display: flex; }
      .collapsed {
        width: 32px;
        height: 100%;
        background: var(--zinc-950);
        border-left: 1px solid var(--zinc-800);
        display: none;
        align-items: flex-start;
        justify-content: center;
        padding-top: 12px;
      }
      .collapsed button {
        border: none;
        background: transparent;
        color: var(--zinc-600);
        cursor: pointer;
        transform: rotate(90deg);
        font-size: 11px;
      }
      .panel {
        width: 100%;
        height: 100%;
        background: var(--zinc-950);
        border-left: 1px solid var(--zinc-800);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px;
        border-bottom: 1px solid var(--zinc-800);
      }
      .brand { font-size: 12px; font-weight: 800; color: rgba(16,185,129,0.95); letter-spacing: 0.02em; }
      .hdrRight { display: flex; align-items: center; gap: 12px; }
      .status {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 10px;
        text-transform: uppercase;
        color: var(--zinc-500);
        letter-spacing: 0.18em;
      }
      .dot { width: 6px; height: 6px; border-radius: 999px; background: var(--emerald-500); }
      .dot.drifting { background: var(--amber-500); }
      .dot.looping { background: var(--red-500); }
      .collapseBtn {
        border: none;
        background: transparent;
        color: var(--zinc-600);
        cursor: pointer;
        font-size: 12px;
      }
      .collapseBtn:hover { color: var(--zinc-400); }

      .scroll { flex: 1; overflow: auto; }
      .block { padding: 14px; border-bottom: 1px solid rgba(255,255,255,0.06); }
      .k {
        font-size: 10px;
        color: var(--zinc-500);
        text-transform: uppercase;
        letter-spacing: 0.18em;
        margin-bottom: 8px;
      }
      .v { font-size: 13px; color: var(--zinc-100); }
      .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }

      .bar {
        height: 4px;
        background: var(--zinc-800);
        border-radius: 999px;
        overflow: hidden;
      }
      .bar > div { height: 100%; background: var(--emerald-500); width: 0%; transition: width 250ms ease; }
      .sub { margin-top: 6px; font-size: 10px; color: var(--zinc-600); }

      .tabs { display: flex; gap: 10px; border-bottom: 1px solid var(--zinc-800); margin-bottom: 10px; }
      .tab {
        padding: 0 4px 8px 4px;
        font-size: 11px;
        color: var(--zinc-500);
        border-bottom: 2px solid transparent;
        cursor: pointer;
        background: transparent;
        border-top: none; border-left: none; border-right: none;
      }
      .tab.active { color: rgba(16,185,129,0.95); border-bottom-color: var(--emerald-500); }

      .spark { height: 48px; display: flex; align-items: flex-end; gap: 2px; }
      .spark > div { flex: 1; background: rgba(16,185,129,0.18); border-radius: 3px 3px 0 0; position: relative; overflow: hidden; }
      .spark > div > i { display: block; position: absolute; left: 0; right: 0; bottom: 0; top: 0; background: rgba(16,185,129,0.95); }
      .sparkLbl { display: flex; justify-content: space-between; margin-top: 6px; font-size: 9px; color: var(--zinc-600); }

      .btnRow { display: flex; gap: 8px; margin-top: 10px; }
      .btn {
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 11px;
        cursor: pointer;
      }
      .btn.outline { background: var(--zinc-900); border: 1px solid rgba(16,185,129,0.28); color: rgba(16,185,129,0.95); }
      .btn.outline:hover { background: rgba(16,185,129,0.08); border-color: rgba(16,185,129,0.6); }
      .btn.ghost { background: transparent; border: 1px solid transparent; color: var(--zinc-500); }
      .btn.ghost:hover { color: var(--zinc-300); }

      .banner { padding: 12px 14px; background: rgba(245,158,11,0.10); border-bottom: 1px solid rgba(245,158,11,0.24); }
      .banner .txt { font-size: 12px; color: rgba(245,158,11,0.95); margin-bottom: 10px; }

      .mini { font-size: 10px; color: var(--zinc-600); }
      .navBtn {
        background: transparent;
        border: none;
        color: var(--zinc-600);
        cursor: pointer;
        padding: 2px;
      }
      .navBtn:hover { color: rgba(16,185,129,0.95); }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div id="collapsed" class="collapsed">
        <button id="expandBtn" title="Expand">▼</button>
      </div>

      <div id="panel" class="panel">
        <div class="hdr">
          <div class="brand">DEVPULSE</div>
          <div class="hdrRight">
            <div class="status">
              <div id="statusDot" class="dot"></div>
              <div style="display:flex; flex-direction:column; line-height:1.05">
                <span id="statusText">building</span>
                <span id="statusSub" class="mini" style="margin-top:3px; color: rgba(255,255,255,0.7)">—</span>
              </div>
            </div>
            <button id="collapseBtn" class="collapseBtn" title="Collapse">▼</button>
          </div>
        </div>

        <div class="scroll">
          <!-- Global goal -->
          <div class="block">
            <div class="k">Global Goal</div>
            <div id="globalText" class="v">—</div>
            <div style="margin-top:10px" class="bar"><div id="globalBar"></div></div>
            <div id="globalPct" class="sub">—</div>
          </div>

          <!-- Local goal -->
          <div class="block">
            <div class="row" style="margin-bottom:10px">
              <div class="k" style="margin:0">Local Goal</div>
              <div class="row" style="justify-content:flex-end; gap:8px">
                <button id="prevGoal" class="navBtn" title="Previous">‹</button>
                <div id="goalIdx" class="mini">—</div>
                <button id="nextGoal" class="navBtn" title="Next">›</button>
              </div>
            </div>

            <div id="localText" class="v">—</div>

            <div style="margin-top:12px" class="tabs">
              <button id="tabProgress" class="tab active" type="button">Progress</button>
              <button id="tabStats" class="tab" type="button">Statistics</button>
            </div>

            <div id="tabBodyProgress">
              <div class="bar" style="height:6px"><div id="localBar"></div></div>
              <div id="localPct" class="sub">—</div>

              <div class="row" style="margin-top:10px">
                <span class="mini">Background tracking</span>
                <button id="bgBtn" class="btn outline" type="button" style="padding:6px 8px; border-radius:10px">Enable</button>
              </div>

              <div style="margin-top:14px">
                <div class="k">Momentum</div>
                <div id="spark" class="spark"></div>
                <div class="sparkLbl"><span>7 steps ago</span><span>now</span></div>
              </div>
            </div>

            <div id="tabBodyStats" style="display:none">
              <div class="row"><span class="mini">Time spent</span><span id="statTime" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="row" style="margin-top:10px"><span class="mini">Files modified</span><span id="statFiles" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="row" style="margin-top:10px"><span class="mini">P(converge)</span><span id="statP" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="sub" id="statExtra" style="margin-top:12px; padding-top:10px; border-top: 1px solid rgba(255,255,255,0.06)">—</div>
            </div>
          </div>

          <!-- Intervention -->
          <div id="banner" class="banner" style="display:none">
            <div class="txt">⚠ Checkpoint now. Pause edits and validate or narrow scope.</div>
            <div class="row" style="justify-content:flex-start; gap:8px">
              <button id="investigateBtn" class="btn outline" type="button">Investigate</button>
              <button id="dismissBtn" class="btn ghost" type="button">Dismiss</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <script>
      const vscode = acquireVsCodeApi();
      const $ = (id) => document.getElementById(id);
      const statusDot = $("statusDot");
      const statusText = $("statusText");
      const statusSub = $("statusSub");
      const globalText = $("globalText");
      const globalBar = $("globalBar");
      const globalPct = $("globalPct");
      const localText = $("localText");
      const localBar = $("localBar");
      const localPct = $("localPct");
      const spark = $("spark");
      const goalIdx = $("goalIdx");
      const prevGoal = $("prevGoal");
      const nextGoal = $("nextGoal");
      const tabProgress = $("tabProgress");
      const tabStats = $("tabStats");
      const tabBodyProgress = $("tabBodyProgress");
      const tabBodyStats = $("tabBodyStats");
      const statTime = $("statTime");
      const statFiles = $("statFiles");
      const statP = $("statP");
      const bgBtn = $("bgBtn");
      const statExtra = $("statExtra");
      const banner = $("banner");
      const investigateBtn = $("investigateBtn");
      const dismissBtn = $("dismissBtn");
      const panel = $("panel");
      const collapsed = $("collapsed");
      const collapseBtn = $("collapseBtn");
      const expandBtn = $("expandBtn");

      let activeTab = "progress";
      let data = { globalProgress: 0, goals: [], currentGoalIndex: 0 };

      function setMode(mode) {
        const m = String(mode || "");
        statusDot.className = "dot" + (m === "Looping" ? " looping" : m === "Drifting" ? " drifting" : "");
        // statusText is now driven by action recommendation (keep coding / checkpoint now).
      }

      function clamp01(x) { x = Number(x); if (!Number.isFinite(x)) return 0; return Math.max(0, Math.min(1, x)); }
      function pct(x) { return Math.round(clamp01(x) * 100); }

      function setCollapsed(isCollapsed) {
        if (isCollapsed) {
          panel.style.display = "none";
          collapsed.style.display = "flex";
        } else {
          panel.style.display = "flex";
          collapsed.style.display = "none";
        }
      }

      function renderSpark(trend) {
        spark.innerHTML = "";
        const arr = Array.isArray(trend) ? trend.slice(-7) : [];
        if (!arr.length) {
          for (let i = 0; i < 7; i++) {
            const d = document.createElement("div");
            d.style.height = "8%";
            const iEl = document.createElement("i");
            d.appendChild(iEl);
            spark.appendChild(d);
          }
          return;
        }
        arr.forEach((v) => {
          const d = document.createElement("div");
          const h = Math.max(3, Math.min(100, Number(v) || 0));
          d.style.height = h + "%";
          const iEl = document.createElement("i");
          d.appendChild(iEl);
          spark.appendChild(d);
        });
      }

      function renderData() {
        const gProg = Number(data.globalProgress) || 0;
        globalBar.style.width = Math.max(0, Math.min(100, gProg)) + "%";
        globalPct.textContent = Math.max(0, Math.min(100, gProg)) + "% complete";

        const goals = Array.isArray(data.goals) ? data.goals : [];
        const idx = Math.max(0, Math.min(goals.length ? goals.length - 1 : 0, Number(data.currentGoalIndex) || 0));
        const cur = goals[idx] || null;

        goalIdx.textContent = goals.length ? (String(idx + 1) + "/" + String(goals.length)) : "—";
        prevGoal.disabled = goals.length <= 1;
        nextGoal.disabled = goals.length <= 1;
        localText.textContent = cur?.name || "—";

        const localProgress = typeof cur?.progress === "number" ? cur.progress : 0;
        localBar.style.width = Math.max(0, Math.min(100, localProgress)) + "%";
        localPct.textContent = Math.max(0, Math.min(100, localProgress)) + "% complete";

        renderSpark(cur?.leverageTrend || []);

        statTime.textContent = cur?.timeSpent || "—";
        statFiles.textContent = typeof cur?.filesModified === "number" ? String(cur.filesModified) : "—";
        statP.textContent = typeof cur?.progress === "number" ? (String(cur.progress) + "%") : "—";
        // Filled in by renderState() so it can include mode/validation context.
        if (!statExtra.textContent) statExtra.textContent = "—";
      }

      function renderState(state) {
        setMode(state.mode);
        globalText.textContent = state.globalIntent || "—";
        if (state.globalIntent) globalText.textContent = state.globalIntent;
        if (state.localIntent && (!data.goals || !data.goals.length)) localText.textContent = state.localIntent;

        // Primary guidance
        const rec = state && typeof state === "object" ? state.actionRecommendation : null;
        const recStr = typeof rec === "string" ? rec : "keep_coding";
        const keep = recStr !== "checkpoint_now";
        statusText.textContent = keep ? "keep coding" : "checkpoint now";

        // Validation status (provisional vs confirmed) + the current reason note.
        const v = state && typeof state === "object" ? state.validation : null;
        const kind = v && typeof v.kind === "string" ? v.kind : "none";
        const ageMs = v && typeof v.ageMs === "number" ? v.ageMs : null;
        const fmtAge = (ms) => {
          if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "";
          const s = Math.floor(ms / 1000);
          if (s < 60) return String(s) + "s ago";
          const m = Math.floor(s / 60);
          if (m < 60) return String(m) + "m ago";
          const h = Math.floor(m / 60);
          return String(h) + "h ago";
        };
        const vLabel =
          kind === "tests_green" ? "confirmed (tests green)" :
          kind === "validated" ? "confirmed (validated)" :
          kind === "soft" ? "provisional (clean edits)" :
          "unvalidated";
        const note = typeof state.note === "string" ? state.note : "";
        const age = ageMs !== null ? fmtAge(ageMs) : "";
        statExtra.textContent = [vLabel, age, note].filter(Boolean).join(" · ");

        // Phase + evidence axes (shown in the header)
        const phase = state && typeof state === "object" ? state.workPhase : null;
        const phaseStr =
          phase === "checkpointing" ? "checkpointing" :
          phase === "idle" ? "idle" :
          "executing";
        const evidence = state && typeof state === "object" ? state.evidenceLevel : null;
        const evidenceStr =
          evidence === "tests_green" ? "confirmed (tests)" :
          evidence === "validated" ? "confirmed" :
          "provisional";
        if (statusSub) statusSub.textContent = phaseStr + " · " + evidenceStr;

        // Background tracking toggle (opt-in)
        const bgOn = !!(state && typeof state === "object" && state.backgroundTrackingEnabled);
        if (bgBtn) {
          bgBtn.textContent = bgOn ? "Disable" : "Enable";
          bgBtn.title = bgOn ? "Disable background change tracking" : "Enable background change tracking";
        }

        // Banner when we recommend a checkpoint
        const showBanner = !keep;
        banner.style.display = showBanner ? "block" : "none";
      }

      function setTab(tab) {
        activeTab = tab;
        tabProgress.classList.toggle("active", tab === "progress");
        tabStats.classList.toggle("active", tab === "statistics");
        tabBodyProgress.style.display = tab === "progress" ? "block" : "none";
        tabBodyStats.style.display = tab === "statistics" ? "block" : "none";
      }

      window.addEventListener("message", (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "state") renderState(msg.state);
        if (msg.type === "data") {
          data = msg.data || data;
          renderData();
        }
      });

      collapseBtn.addEventListener("click", () => setCollapsed(true));
      expandBtn.addEventListener("click", () => setCollapsed(false));

      tabProgress.addEventListener("click", () => setTab("progress"));
      tabStats.addEventListener("click", () => setTab("statistics"));

      prevGoal.addEventListener("click", () => {
        const goals = Array.isArray(data.goals) ? data.goals : [];
        if (goals.length <= 1) return;
        data.currentGoalIndex = (Number(data.currentGoalIndex) || 0) - 1;
        if (data.currentGoalIndex < 0) data.currentGoalIndex = goals.length - 1;
        renderData();
      });
      nextGoal.addEventListener("click", () => {
        const goals = Array.isArray(data.goals) ? data.goals : [];
        if (goals.length <= 1) return;
        data.currentGoalIndex = (Number(data.currentGoalIndex) || 0) + 1;
        if (data.currentGoalIndex >= goals.length) data.currentGoalIndex = 0;
        renderData();
      });

      dismissBtn.addEventListener("click", () => { banner.style.display = "none"; });
      investigateBtn.addEventListener("click", () => {
        vscode.postMessage({ type: "ignore" });
      });

      // Quick-edit intents by clicking text blocks.
      globalText.addEventListener("click", () => {
        const cur = String(globalText.textContent || "").trim();
        const next = prompt("Set global goal", cur === "—" ? "" : cur);
        if (typeof next === "string") vscode.postMessage({ type: "setIntent", scope: "global", text: next });
      });
      localText.addEventListener("click", () => {
        const cur = String(localText.textContent || "").trim();
        const next = prompt("Set local goal", cur === "—" ? "" : cur);
        if (typeof next === "string") vscode.postMessage({ type: "setIntent", scope: "local", text: next });
      });

      bgBtn?.addEventListener("click", () => {
        vscode.postMessage({ type: "toggleBackground" });
      });

      vscode.postMessage({ type: "ready" });
    </script>
  </body>
</html>`;
}

export class PromptLeverageViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "promptLeverage.view";
  private view?: vscode.WebviewView;
  private ready = false;
  private readyWaiters: Array<() => void> = [];

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly getLatestState: () => OptimizerState | null,
    private readonly getPanelData: () => unknown,
    private readonly onIntent: (scope: "global" | "local", text: string) => void,
  ) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ): void {
    this.view = webviewView;
    this.ready = true;
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const w of waiters) w();
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = renderPromptLeverageHtml({ variant: "view" });

    webviewView.webview.onDidReceiveMessage((msg) => {
      if (!msg || typeof msg !== "object") return;
      const type = (msg as PromptLeverageWebviewMsg).type;
      if (type === "ready") {
        const st = this.getLatestState();
        if (st) webviewView.webview.postMessage({ type: "state", state: st });
        webviewView.webview.postMessage({ type: "data", data: this.getPanelData() });
      }
      if (type === "setIntent") {
        const scope = (msg as any).scope === "global" ? "global" : (msg as any).scope === "local" ? "local" : null;
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        if (scope) this.onIntent(scope, text);
        const st = this.getLatestState();
        if (st) webviewView.webview.postMessage({ type: "state", state: st });
      }
      if (type === "insert") {
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        if (text) vscode.commands.executeCommand("promptLeverage.insertText", text);
      }
      if (type === "ignore") {
        vscode.commands.executeCommand("promptLeverage.ignoreNudge");
      }
      if (type === "toggleBackground") {
        vscode.commands.executeCommand("promptLeverage.toggleBackgroundTracking");
      }
      if (type === "collapse") {
        vscode.commands.executeCommand("workbench.action.closeActiveEditor");
      }
    });
  }

  public whenReady(): Promise<void> {
    if (this.ready && this.view) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.readyWaiters.push(resolve);
    });
  }

  public isReady(): boolean {
    return !!this.view;
  }

  public reveal() {
    this.view?.show?.(true);
  }

  public postState(state: OptimizerState) {
    this.view?.show?.(true);
    this.view?.webview.postMessage({ type: "state", state });
  }

  public postData(data: unknown) {
    this.view?.show?.(true);
    this.view?.webview.postMessage({ type: "data", data });
  }
}

