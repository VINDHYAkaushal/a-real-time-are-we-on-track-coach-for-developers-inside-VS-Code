import * as vscode from "vscode";
import type { OptimizerState } from "./types";

type PromptLeverageWebviewMsg =
  | { type: "ready" }
  | { type: "setIntent"; scope: "global" | "local"; text: string }
  | { type: "ask"; text: string; uploadFullText: boolean }
  | { type: "toggleHistory" }
  | { type: "insert"; text: string }
  | { type: "ignore" }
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

      .textarea {
        width: 100%;
        min-height: 64px;
        resize: none;
        padding: 10px;
        border-radius: 10px;
        border: 1px solid var(--zinc-800);
        background: var(--zinc-900);
        color: var(--zinc-300);
        outline: none;
        font-size: 12px;
        line-height: 1.35;
      }
      .textarea:focus { border-color: rgba(16,185,129,0.7); box-shadow: 0 0 0 3px rgba(16,185,129,0.12); }
      .placeholder { color: var(--zinc-700); }

      .resp { padding: 12px 14px; border-bottom: 1px solid rgba(255,255,255,0.06); }
      .respText { font-size: 12px; color: var(--zinc-400); line-height: 1.45; white-space: pre-wrap; }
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

      .historyToggle {
        padding: 12px 14px;
        font-size: 10px;
        color: var(--zinc-600);
        text-transform: uppercase;
        letter-spacing: 0.18em;
        background: transparent;
        border: none;
        cursor: pointer;
      }
      .historyToggle:hover { color: rgba(16,185,129,0.95); }
      .history { padding: 0 14px 14px 14px; display: none; }
      .hItem { border: 1px solid var(--zinc-800); border-radius: 10px; padding: 10px; background: rgba(0,0,0,0.12); }
      .hItem + .hItem { margin-top: 10px; }
      .hRole { font-size: 10px; color: var(--zinc-500); letter-spacing: 0.12em; text-transform: uppercase; }
      .hText { margin-top: 6px; font-size: 12px; color: var(--zinc-300); white-space: pre-wrap; word-break: break-word; line-height: 1.35; }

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
              <span id="statusText">building</span>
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

              <div style="margin-top:14px">
                <div class="k">Leverage Trend</div>
                <div id="spark" class="spark"></div>
                <div class="sparkLbl"><span>7 steps ago</span><span>now</span></div>
              </div>
            </div>

            <div id="tabBodyStats" style="display:none">
              <div class="row"><span class="mini">Time spent</span><span id="statTime" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="row" style="margin-top:10px"><span class="mini">Prompts sent</span><span id="statPrompts" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="row" style="margin-top:10px"><span class="mini">Files modified</span><span id="statFiles" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="row" style="margin-top:10px"><span class="mini">P(converge)</span><span id="statP" class="v" style="font-size:12px; color: rgba(16,185,129,0.95)">—</span></div>
              <div class="sub" id="statExtra" style="margin-top:12px; padding-top:10px; border-top: 1px solid rgba(255,255,255,0.06)">—</div>
            </div>
          </div>

          <!-- Ask input -->
          <div class="block" style="padding-top:12px; padding-bottom:12px">
            <textarea id="askInput" class="textarea" placeholder="> type your next step..."></textarea>
            <div class="row" style="margin-top:10px">
              <label class="mini" style="display:flex; gap:8px; align-items:center; cursor:pointer;">
                <input id="uploadFullText" type="checkbox" />
                store raw prompt in telemetry
              </label>
              <button id="sendAsk" class="btn outline" type="button">Send</button>
            </div>
            <div class="sub">Enter to send · Shift+Enter for newline</div>
          </div>

          <!-- Response -->
          <div id="responseBlock" class="resp" style="display:none">
            <div class="k">Response</div>
            <div id="responseText" class="respText"></div>
            <div class="btnRow">
              <button id="insertBtn" class="btn outline" type="button">Insert</button>
              <button id="copyBtn" class="btn ghost" type="button">Copy</button>
            </div>
          </div>

          <!-- Intervention -->
          <div id="banner" class="banner" style="display:none">
            <div class="txt">⚠ Low leverage detected. You may be looping.</div>
            <div class="row" style="justify-content:flex-start; gap:8px">
              <button id="investigateBtn" class="btn outline" type="button">Investigate</button>
              <button id="dismissBtn" class="btn ghost" type="button">Dismiss</button>
            </div>
          </div>

          <button id="historyToggle" class="historyToggle" type="button">View History →</button>
          <div id="history" class="history"></div>
        </div>
      </div>
    </div>

    <script>
      const vscode = acquireVsCodeApi();
      const $ = (id) => document.getElementById(id);
      const statusDot = $("statusDot");
      const statusText = $("statusText");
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
      const statPrompts = $("statPrompts");
      const statFiles = $("statFiles");
      const statP = $("statP");
      const statExtra = $("statExtra");
      const askInput = $("askInput");
      const uploadFullText = $("uploadFullText");
      const sendAsk = $("sendAsk");
      const responseBlock = $("responseBlock");
      const responseText = $("responseText");
      const copyBtn = $("copyBtn");
      const insertBtn = $("insertBtn");
      const banner = $("banner");
      const investigateBtn = $("investigateBtn");
      const dismissBtn = $("dismissBtn");
      const historyToggle = $("historyToggle");
      const history = $("history");
      const panel = $("panel");
      const collapsed = $("collapsed");
      const collapseBtn = $("collapseBtn");
      const expandBtn = $("expandBtn");

      let activeTab = "progress";
      let showHistory = false;
      let data = { globalProgress: 0, goals: [], currentGoalIndex: 0 };
      let askHistory = [];
      let lastResponse = null;

      function setMode(mode) {
        const m = String(mode || "");
        statusDot.className = "dot" + (m === "Looping" ? " looping" : m === "Drifting" ? " drifting" : "");
        statusText.textContent = m === "OnTrack" ? "building" : m.toLowerCase();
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

      function renderHistory() {
        history.style.display = showHistory ? "block" : "none";
        historyToggle.textContent = showHistory ? "Hide History →" : "View History →";
        if (!showHistory) return;
        history.innerHTML = "";
        const items = askHistory.slice(-10);
        if (!items.length) {
          const empty = document.createElement("div");
          empty.className = "mini";
          empty.textContent = "No prompts yet.";
          history.appendChild(empty);
          return;
        }
        items.forEach((m) => {
          const box = document.createElement("div");
          box.className = "hItem";
          const role = document.createElement("div");
          role.className = "hRole";
          role.textContent = m.role;
          const text = document.createElement("div");
          text.className = "hText";
          text.textContent = m.text;
          box.appendChild(role);
          box.appendChild(text);
          history.appendChild(box);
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
        statPrompts.textContent = typeof cur?.promptCount === "number" ? String(cur.promptCount) : "—";
        statFiles.textContent = typeof cur?.filesModified === "number" ? String(cur.filesModified) : "—";
        statP.textContent = typeof cur?.progress === "number" ? (String(cur.progress) + "%") : "—";

        if (cur && typeof cur.promptCount === "number" && typeof cur.filesModified === "number" && cur.filesModified > 0) {
          statExtra.textContent = "Avg. " + (cur.promptCount / Math.max(1, cur.filesModified)).toFixed(1) + " prompts per file";
        } else {
          statExtra.textContent = "—";
        }
      }

      function renderState(state) {
        setMode(state.mode);
        globalText.textContent = state.globalIntent || "—";
        if (state.globalIntent) globalText.textContent = state.globalIntent;
        if (state.localIntent && (!data.goals || !data.goals.length)) localText.textContent = state.localIntent;

        // Banner when drifting/looping
        const showBanner = state.mode === "Looping" || state.mode === "Drifting";
        banner.style.display = showBanner ? "block" : "none";

        // Response
        if (lastResponse && lastResponse.text) {
          responseBlock.style.display = "block";
          responseText.textContent = lastResponse.text;
        }
      }

      function setTab(tab) {
        activeTab = tab;
        tabProgress.classList.toggle("active", tab === "progress");
        tabStats.classList.toggle("active", tab === "statistics");
        tabBodyProgress.style.display = tab === "progress" ? "block" : "none";
        tabBodyStats.style.display = tab === "statistics" ? "block" : "none";
      }

      function submitAsk() {
        const text = String(askInput.value || "").trim();
        if (!text) return;
        askInput.value = "";
        askHistory.push({ role: "user", text });
        renderHistory();
        vscode.postMessage({ type: "ask", text, uploadFullText: !!uploadFullText.checked });
      }

      window.addEventListener("message", (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "state") renderState(msg.state);
        if (msg.type === "data") {
          data = msg.data || data;
          renderData();
        }
        if (msg.type === "ask_append") {
          const role = msg.role || "assistant";
          const text = String(msg.text || "");
          const meta = msg.meta ? String(msg.meta) : "";
          if (role === "assistant") {
            lastResponse = { text, meta };
            askHistory.push({ role: "assistant", text });
          } else if (role === "system") {
            askHistory.push({ role: "system", text: meta ? (meta + ": " + text) : text });
          }
          renderHistory();
          if (lastResponse && lastResponse.text) {
            responseBlock.style.display = "block";
            responseText.textContent = lastResponse.text;
          }
        }
        if (msg.type === "ask_status") {
          const sending = msg.value === "sending";
          sendAsk.textContent = sending ? "Sending…" : "Send";
          sendAsk.disabled = sending;
        }
      });

      collapseBtn.addEventListener("click", () => setCollapsed(true));
      expandBtn.addEventListener("click", () => setCollapsed(false));

      tabProgress.addEventListener("click", () => setTab("progress"));
      tabStats.addEventListener("click", () => setTab("statistics"));

      historyToggle.addEventListener("click", () => {
        showHistory = !showHistory;
        renderHistory();
        vscode.postMessage({ type: "toggleHistory" });
      });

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

      sendAsk.addEventListener("click", submitAsk);
      askInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          submitAsk();
        }
      });

      copyBtn.addEventListener("click", () => {
        if (!lastResponse || !lastResponse.text) return;
        navigator.clipboard?.writeText(lastResponse.text).catch(() => {});
      });
      insertBtn.addEventListener("click", () => {
        if (!lastResponse || !lastResponse.text) return;
        vscode.postMessage({ type: "insert", text: lastResponse.text });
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

      vscode.postMessage({ type: "ready" });
    </script>
  </body>
</html>`;
}

export class PromptLeverageViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "promptLeverage.view";
  private view?: vscode.WebviewView;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly getLatestState: () => OptimizerState | null,
    private readonly getPanelData: () => unknown,
    private readonly onIntent: (scope: "global" | "local", text: string) => void,
    private readonly onAsk: (opts: { text: string; uploadFullText: boolean }) => void,
  ) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken,
  ): void {
    this.view = webviewView;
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
      if (type === "ask") {
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        const uploadFullText = !!(msg as any).uploadFullText;
        this.onAsk({ text, uploadFullText });
      }
      if (type === "insert") {
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        if (text) vscode.commands.executeCommand("promptLeverage.insertText", text);
      }
      if (type === "ignore") {
        vscode.commands.executeCommand("promptLeverage.ignoreNudge");
      }
      if (type === "collapse") {
        vscode.commands.executeCommand("workbench.action.closeActiveEditor");
      }
    });
  }

  public postState(state: OptimizerState) {
    this.view?.show?.(true);
    this.view?.webview.postMessage({ type: "state", state });
  }

  public postData(data: unknown) {
    this.view?.webview.postMessage({ type: "data", data });
  }

  public postAskStatus(value: "idle" | "sending") {
    this.view?.webview.postMessage({ type: "ask_status", value });
  }

  public postAskAppend(msg: { role: "assistant" | "system"; text: string; meta?: string }) {
    this.view?.webview.postMessage({ type: "ask_append", ...msg });
  }
}

