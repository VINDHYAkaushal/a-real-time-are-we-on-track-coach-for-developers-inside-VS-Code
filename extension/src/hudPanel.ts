import * as vscode from "vscode";

import type { OptimizerState } from "./types";
import { renderPromptLeverageHtml } from "./panelViewReact";

type PromptLeverageWebviewMsg =
  | { type: "ready" }
  | { type: "ignore" }
  | { type: "setTuning"; key: string; value: unknown }
  | { type: "setTuningPreset"; presetId: string }
  | { type: "collapse" };

export class PromptLeverageHudPanel {
  private constructor(
    private readonly context: vscode.ExtensionContext,
    private panel: vscode.WebviewPanel,
    private readonly getLatestState: () => OptimizerState | null,
    private readonly onDispose: () => void,
  ) {
    panel.webview.options = { enableScripts: true };
    panel.webview.html = renderPromptLeverageHtml({ webview: panel.webview, extensionUri: context.extensionUri, variant: "hud" });
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, "media", "icon.svg");

    panel.webview.onDidReceiveMessage((msg) => {
      if (!msg || typeof msg !== "object") return;
      const type = (msg as PromptLeverageWebviewMsg).type;
      if (type === "ready") {
        const st = this.getLatestState();
        if (st) panel.webview.postMessage({ type: "state", state: st });
      }
      if (type === "ignore") {
        vscode.commands.executeCommand("promptLeverage.ignoreNudge");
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
        panel.dispose();
      }
    });

    panel.onDidDispose(() => this.onDispose());
  }

  public static create(
    context: vscode.ExtensionContext,
    getLatestState: () => OptimizerState | null,
    onDispose: () => void,
  ) {
    const panel = vscode.window.createWebviewPanel(
      "promptLeverage.hud",
      "Prompt Leverage",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { retainContextWhenHidden: true, enableFindWidget: false },
    );
    return new PromptLeverageHudPanel(context, panel, getLatestState, onDispose);
  }

  public reveal() {
    this.panel.reveal(this.panel.viewColumn, true);
  }

  public postState(state: OptimizerState) {
    this.panel.webview.postMessage({ type: "state", state });
  }
}

