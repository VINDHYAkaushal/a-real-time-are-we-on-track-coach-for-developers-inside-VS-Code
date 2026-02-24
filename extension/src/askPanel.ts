import * as vscode from "vscode";

type AskMsgFromWebview =
  | { type: "ready" }
  | { type: "ask"; text: string; uploadFullText: boolean }
  | { type: "clear" };

type AskMsgToWebview =
  | { type: "init"; globalIntent: string | null; localIntent: string | null }
  | { type: "status"; value: "idle" | "sending" }
  | { type: "append"; role: "user" | "assistant" | "system"; text: string; meta?: string };

function renderAskHtml() {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      :root {
        --border: rgba(255,255,255,0.10);
        --muted: rgba(255,255,255,0.68);
        --text: rgba(255,255,255,0.92);
        --bg: rgba(0,0,0,0.22);
        --bg2: rgba(255,255,255,0.04);
        --green: #58f5a4;
        --red: #ff4d4d;
      }
      body {
        margin: 0;
        padding: 14px;
        color: var(--vscode-editor-foreground, var(--text));
        background: var(--vscode-editor-background, #0b0f19);
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial;
      }
      .card {
        border: 1px solid var(--border);
        background: var(--bg);
        border-radius: 18px;
        padding: 12px;
      }
      .title {
        font-size: 11px;
        letter-spacing: 0.22em;
        text-transform: uppercase;
        color: var(--muted);
        font-weight: 800;
      }
      .sub {
        margin-top: 6px;
        font-size: 12px;
        color: var(--muted);
        line-height: 1.35;
      }
      .intents {
        margin-top: 10px;
        padding: 10px;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.08);
        background: rgba(255,255,255,0.02);
      }
      .intents .k { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); font-weight: 800; }
      .intents .v { margin-top: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; color: var(--text); white-space: pre-wrap; word-break: break-word; }
      .feed {
        margin-top: 12px;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.08);
        background: rgba(255,255,255,0.02);
        padding: 10px;
        height: 300px;
        overflow: auto;
      }
      .msg { padding: 10px; border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; background: rgba(0,0,0,0.18); }
      .msg + .msg { margin-top: 10px; }
      .msg .role { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--muted); font-weight: 800; display:flex; justify-content: space-between; gap: 8px; }
      .msg .meta { font-size: 10px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
      .msg .text { margin-top: 6px; white-space: pre-wrap; word-break: break-word; font-size: 13px; line-height: 1.35; }
      .msg.user { border-color: rgba(88,245,164,0.18); }
      .msg.assistant { border-color: rgba(255,255,255,0.10); }
      .msg.system { border-color: rgba(255,77,77,0.18); }
      .composer { margin-top: 12px; display: grid; gap: 10px; }
      textarea {
        width: 100%;
        min-height: 90px;
        resize: vertical;
        padding: 10px;
        border-radius: 14px;
        border: 1px solid rgba(255,255,255,0.10);
        background: rgba(0,0,0,0.18);
        color: var(--text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        line-height: 1.35;
        outline: none;
      }
      textarea:focus { border-color: rgba(88,245,164,0.35); }
      .row { display:flex; align-items:center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .toggle { display:flex; align-items:center; gap: 8px; color: var(--muted); font-size: 12px; }
      button {
        border: 1px solid rgba(255,255,255,0.10);
        background: rgba(255,255,255,0.04);
        color: var(--text);
        padding: 10px 12px;
        border-radius: 14px;
        cursor: pointer;
        font-weight: 800;
      }
      button.primary { border-color: rgba(88,245,164,0.28); background: rgba(88,245,164,0.10); }
      button:disabled { opacity: 0.6; cursor: not-allowed; }
      .hint { font-size: 11px; color: var(--muted); line-height: 1.35; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="title">Ask (DevPulse)</div>
      <div class="sub">Type prompts here so we can track prompt→outcome convergence.</div>

      <div class="intents">
        <div class="k">Global intent</div>
        <div id="globalIntent" class="v">—</div>
        <div style="margin-top:10px" class="k">Local intent</div>
        <div id="localIntent" class="v">—</div>
      </div>

      <div id="feed" class="feed"></div>

      <div class="composer">
        <textarea id="input" placeholder="Ask for a plan, a fix, a refactor…"></textarea>
        <div class="row">
          <label class="toggle">
            <input id="uploadFullText" type="checkbox" />
            Upload full prompt text to telemetry (off by default)
          </label>
          <div style="display:flex; gap:10px">
            <button id="clear">Clear</button>
            <button id="send" class="primary">Send</button>
          </div>
        </div>
        <div class="hint">Your prompt is always sent to the server to answer. This toggle controls whether the raw prompt is stored in telemetry.</div>
      </div>
    </div>

    <script>
      const vscode = acquireVsCodeApi();
      const $ = (id) => document.getElementById(id);
      const feed = $("feed");
      const input = $("input");
      const send = $("send");
      const clear = $("clear");
      const uploadFullText = $("uploadFullText");
      const globalIntent = $("globalIntent");
      const localIntent = $("localIntent");

      function esc(s) {
        return String(s || "").replace(/[&<>"']/g, (c) => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#039;"
        })[c] || c);
      }

      function append(role, text, meta) {
        const el = document.createElement("div");
        el.className = "msg " + role;
        el.innerHTML =
          '<div class="role"><span>' + role + '</span>' + (meta ? '<span class="meta">' + meta + '</span>' : '') + '</div>' +
          '<div class="text">' + esc(text) + '</div>';
        feed.appendChild(el);
        feed.scrollTop = feed.scrollHeight;
      }

      function setStatus(value) {
        send.disabled = value === "sending";
        send.textContent = value === "sending" ? "Sending…" : "Send";
      }

      send.addEventListener("click", () => {
        const text = String(input.value || "").trim();
        if (!text) return;
        input.value = "";
        vscode.postMessage({ type: "ask", text, uploadFullText: !!uploadFullText.checked });
      });
      clear.addEventListener("click", () => {
        feed.innerHTML = "";
        vscode.postMessage({ type: "clear" });
      });
      input.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") send.click();
      });

      window.addEventListener("message", (event) => {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;
        if (msg.type === "init") {
          globalIntent.textContent = msg.globalIntent || "—";
          localIntent.textContent = msg.localIntent || "—";
        }
        if (msg.type === "status") setStatus(msg.value);
        if (msg.type === "append") append(msg.role, msg.text, msg.meta);
      });

      vscode.postMessage({ type: "ready" });
    </script>
  </body>
</html>`;
}

export class AskPanel {
  private constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly panel: vscode.WebviewPanel,
    private readonly getIntents: () => { globalIntent: string | null; localIntent: string | null },
    private readonly onAsk: (opts: { text: string; uploadFullText: boolean }) => Promise<void>,
    private readonly onDispose: () => void,
  ) {
    panel.webview.options = { enableScripts: true };
    panel.webview.html = renderAskHtml();
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, "media", "icon.svg");

    panel.webview.onDidReceiveMessage(async (msg: AskMsgFromWebview) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "ready") {
        const intents = this.getIntents();
        panel.webview.postMessage({ type: "init", ...intents } satisfies AskMsgToWebview);
        panel.webview.postMessage({ type: "append", role: "system", text: "Ask panel ready. ⌘/Ctrl+Enter to send.", meta: "" } satisfies AskMsgToWebview);
        return;
      }
      if (msg.type === "clear") {
        return;
      }
      if (msg.type === "ask") {
        const text = typeof msg.text === "string" ? msg.text.trim() : "";
        const uploadFullText = !!(msg as any).uploadFullText;
        if (!text) return;
        panel.webview.postMessage({ type: "append", role: "user", text, meta: "" } satisfies AskMsgToWebview);
        panel.webview.postMessage({ type: "status", value: "sending" } satisfies AskMsgToWebview);
        try {
          await this.onAsk({ text, uploadFullText });
        } finally {
          panel.webview.postMessage({ type: "status", value: "idle" } satisfies AskMsgToWebview);
        }
      }
    });

    panel.onDidDispose(() => this.onDispose());
  }

  public static create(
    context: vscode.ExtensionContext,
    getIntents: () => { globalIntent: string | null; localIntent: string | null },
    onAsk: (opts: { text: string; uploadFullText: boolean }) => Promise<void>,
    onDispose: () => void,
  ) {
    const panel = vscode.window.createWebviewPanel(
      "promptLeverage.ask",
      "Ask (DevPulse)",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
      { retainContextWhenHidden: true, enableFindWidget: true },
    );
    return new AskPanel(context, panel, getIntents, onAsk, onDispose);
  }

  public reveal() {
    this.panel.reveal(this.panel.viewColumn, false);
  }

  public post(msg: AskMsgToWebview) {
    void this.panel.webview.postMessage(msg);
  }
}

