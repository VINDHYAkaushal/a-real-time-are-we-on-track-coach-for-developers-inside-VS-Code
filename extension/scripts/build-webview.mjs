import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const repoRoot = path.resolve(__dirname, "..", "..");
const extMediaRoot = path.join(repoRoot, "extension", "media", "prompt-leverage-panel");

function run(cmd, args, opts) {
  const res = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(" ")}`);
  }
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function rmIfExists(p) {
  if (!fs.existsSync(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
}

function assertVendoredAssets() {
  const expected = [
    path.join(extMediaRoot, "index.html"),
    path.join(extMediaRoot, "assets", "panel.js"),
    path.join(extMediaRoot, "assets", "panel.css"),
  ];
  const missing = expected.filter((p) => !fs.existsSync(p));
  if (missing.length) {
    throw new Error(
      [
        `[webview] missing vendored webview assets in ${path.relative(repoRoot, extMediaRoot)}`,
        ...missing.map((p) => `- ${path.relative(repoRoot, p)}`),
        "",
        "This repo no longer includes the source UI project (prompt_leverage_mock).",
        "If you need to rebuild the webview bundle, restore the UI source project and rerun this script.",
      ].join("\n"),
    );
  }
}

function main() {
  // Legacy: if a standalone UI workspace exists (previously `prompt_leverage_mock/...`),
  // build it and copy the dist into `extension/media/prompt-leverage-panel`.
  const legacyUiRoot = path.join(repoRoot, "prompt_leverage_mock", "Design Prompt Leverage Panel (2)");
  const legacyUiDist = path.join(legacyUiRoot, "dist");
  if (!fs.existsSync(legacyUiRoot)) {
    assertVendoredAssets();
    console.log(
      `[webview] using vendored assets in ${path.relative(repoRoot, extMediaRoot)} (no source project present)`,
    );
    return;
  }

  // Install deps once (only if node_modules missing).
  const nodeModules = path.join(legacyUiRoot, "node_modules");
  if (!fs.existsSync(nodeModules)) {
    console.log(`[webview] installing deps in ${path.relative(repoRoot, legacyUiRoot)} ...`);
    run("npm", ["install"], { cwd: legacyUiRoot });
  }

  console.log(`[webview] building UI in ${path.relative(repoRoot, legacyUiRoot)} ...`);
  run("npm", ["run", "build"], { cwd: legacyUiRoot, env: { ...process.env, CI: "1" } });

  if (!fs.existsSync(path.join(legacyUiDist, "assets", "panel.js"))) {
    throw new Error(`Expected built entry not found: ${path.join(legacyUiDist, "assets", "panel.js")}`);
  }

  console.log(`[webview] copying dist → ${path.relative(repoRoot, extMediaRoot)} ...`);
  rmIfExists(extMediaRoot);
  ensureDir(extMediaRoot);
  fs.cpSync(legacyUiDist, extMediaRoot, { recursive: true });

  console.log("[webview] done");
}

main();

