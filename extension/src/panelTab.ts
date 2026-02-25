import * as vscode from "vscode";

import type { OptimizerState } from "./types";
import { renderPromptLeverageHtml } from "./panelView";

type PromptLeverageWebviewMsg =
  | { type: "ready" }
  | { type: "setIntent"; scope: "global" | "local"; text: string }
  | { type: "ask"; text: string; uploadFullText: boolean }
  | { type: "toggleHistory" }
  | { type: "insert"; text: string }
  | { type: "ignore" }
  | { type: "collapse" };

export class PromptLeveragePanelTab {
  private constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly panel: vscode.WebviewPanel,
    private readonly getLatestState: () => OptimizerState | null,
    private readonly getPanelData: () => unknown,
    private readonly onIntent: (scope: "global" | "local", text: string) => void,
    private readonly onAsk: (opts: { text: string; uploadFullText: boolean }) => void,
    private readonly onDispose: () => void,
  ) {
    panel.webview.options = { enableScripts: true };
    panel.webview.html = renderPromptLeverageHtml({ variant: "view" });
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, "media", "icon.svg");

    panel.webview.onDidReceiveMessage((msg) => {
      if (!msg || typeof msg !== "object") return;
      const type = (msg as PromptLeverageWebviewMsg).type;
      if (type === "ready") {
        const st = this.getLatestState();
        if (st) panel.webview.postMessage({ type: "state", state: st });
        panel.webview.postMessage({ type: "data", data: this.getPanelData() });
        return;
      }
      if (type === "setIntent") {
        const scope = (msg as any).scope === "global" ? "global" : (msg as any).scope === "local" ? "local" : null;
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        if (scope) this.onIntent(scope, text);
        const st = this.getLatestState();
        if (st) panel.webview.postMessage({ type: "state", state: st });
        panel.webview.postMessage({ type: "data", data: this.getPanelData() });
        return;
      }
      if (type === "ask") {
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        const uploadFullText = !!(msg as any).uploadFullText;
        this.onAsk({ text, uploadFullText });
        return;
      }
      if (type === "insert") {
        const text = typeof (msg as any).text === "string" ? (msg as any).text : "";
        if (text) vscode.commands.executeCommand("promptLeverage.insertText", text);
        return;
      }
      if (type === "ignore") {
        vscode.commands.executeCommand("promptLeverage.ignoreNudge");
        return;
      }
      if (type === "collapse") {
        panel.dispose();
        return;
      }
    });

    panel.onDidDispose(() => this.onDispose());
  }

  public static create(
    context: vscode.ExtensionContext,
    getLatestState: () => OptimizerState | null,
    getPanelData: () => unknown,
    onIntent: (scope: "global" | "local", text: string) => void,
    onAsk: (opts: { text: string; uploadFullText: boolean }) => void,
    onDispose: () => void,
  ) {
    const panel = vscode.window.createWebviewPanel(
      "promptLeverage.panel",
      "Prompt Leverage",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: false },
      { retainContextWhenHidden: true, enableFindWidget: true },
    );
    return new PromptLeveragePanelTab(context, panel, getLatestState, getPanelData, onIntent, onAsk, onDispose);
  }

  public reveal() {
    this.panel.reveal(this.panel.viewColumn, false);
  }

  public postState(state: OptimizerState) {
    void this.panel.webview.postMessage({ type: "state", state });
  }

  public postData(data: unknown) {
    void this.panel.webview.postMessage({ type: "data", data });
  }

  public postAskStatus(value: "idle" | "sending") {
    void this.panel.webview.postMessage({ type: "ask_status", value });
  }

  public postAskAppend(msg: { role: "assistant" | "system"; text: string; meta?: string }) {
    void this.panel.webview.postMessage({ type: "ask_append", ...msg });
  }
}

