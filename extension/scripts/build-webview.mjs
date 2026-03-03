import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const repoRoot = path.resolve(__dirname, "..", "..");
const uiRoot = path.join(repoRoot, "prompt_leverage_mock", "Design Prompt Leverage Panel (2)");
const uiDist = path.join(uiRoot, "dist");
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

function main() {
  if (!fs.existsSync(uiRoot)) {
    throw new Error(`Webview UI folder not found: ${uiRoot}`);
  }

  // Install deps once (only if node_modules missing).
  const nodeModules = path.join(uiRoot, "node_modules");
  if (!fs.existsSync(nodeModules)) {
    console.log(`[webview] installing deps in ${path.relative(repoRoot, uiRoot)} ...`);
    run("npm", ["install"], { cwd: uiRoot });
  }

  console.log(`[webview] building UI in ${path.relative(repoRoot, uiRoot)} ...`);
  run("npm", ["run", "build"], { cwd: uiRoot, env: { ...process.env, CI: "1" } });

  if (!fs.existsSync(path.join(uiDist, "assets", "panel.js"))) {
    throw new Error(`Expected built entry not found: ${path.join(uiDist, "assets", "panel.js")}`);
  }

  console.log(`[webview] copying dist → ${path.relative(repoRoot, extMediaRoot)} ...`);
  rmIfExists(extMediaRoot);
  ensureDir(extMediaRoot);
  fs.cpSync(uiDist, extMediaRoot, { recursive: true });

  console.log("[webview] done");
}

main();

