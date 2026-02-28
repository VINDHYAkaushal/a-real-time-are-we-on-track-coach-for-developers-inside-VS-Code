import * as vscode from "vscode";
import type { OptimizerState } from "./types";

type PromptLeverageWebviewMsg =
  | { type: "ready" }
  | { type: "setIntent"; scope: "global" | "local"; text: string }
  | { type: "insert"; text: string }
  | { type: "ignore" }
  | { type: "toggleBackground" }
  | { type: "setTuning"; key: string; value: unknown }
  | { type: "setTuningPreset"; presetId: string }
  | { type: "collapse" };

function nonce() {
  return Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

export function renderPromptLeverageHtml(opts: {
  webview: vscode.Webview;
  extensionUri: vscode.Uri;
  variant?: "view" | "hud";
}) {
  const variant = opts.variant ?? "view";
  const n = nonce();

  const root = vscode.Uri.joinPath(opts.extensionUri, "media", "prompt-leverage-panel");
  // Cache-bust webview assets during dev/reload cycles.
  // VS Code webviews can aggressively cache resources with stable URLs.
  const cssUri = opts.webview
    .asWebviewUri(vscode.Uri.joinPath(root, "assets", "panel.css"))
    .with({ query: `v=${n}` });
  const jsUri = opts.webview
    .asWebviewUri(vscode.Uri.joinPath(root, "assets", "panel.js"))
    .with({ query: `v=${n}` });

  // Allow emotion/shadcn to inject styles at runtime.
  const csp = [
    `default-src 'none'`,
    `img-src ${opts.webview.cspSource} https: data:`,
    `font-src ${opts.webview.cspSource} data:`,
    `style-src ${opts.webview.cspSource} 'unsafe-inline'`,
    `script-src ${opts.webview.cspSource}`,
  ].join("; ");

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <meta name="color-scheme" content="dark" />
    <link rel="stylesheet" href="${cssUri}" />
  </head>
  <body data-variant="${variant}">
    <div id="root"></div>
    <script type="module" nonce="${n}" src="${jsUri}"></script>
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

    const mediaRoot = vscode.Uri.joinPath(this.context.extensionUri, "media");
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [mediaRoot],
    };
    webviewView.webview.html = renderPromptLeverageHtml({
      webview: webviewView.webview,
      extensionUri: this.context.extensionUri,
      variant: "view",
    });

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
      if (type === "setTuning") {
        const key = typeof (msg as any).key === "string" ? (msg as any).key : "";
        const value = (msg as any).value;
        if (key) vscode.commands.executeCommand("promptLeverage.setTuning", { key, value });
      }
      if (type === "setTuningPreset") {
        const presetId = typeof (msg as any).presetId === "string" ? (msg as any).presetId : "";
        if (presetId) vscode.commands.executeCommand("promptLeverage.setTuningPreset", { presetId });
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
    void this.view?.webview.postMessage({ type: "state", state });
  }

  public postData(data: unknown) {
    this.view?.show?.(true);
    void this.view?.webview.postMessage({ type: "data", data });
  }
}

