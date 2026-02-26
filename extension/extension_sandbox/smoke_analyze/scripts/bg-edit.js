const fs = require("node:fs");
const path = require("node:path");

// Deterministic "background edit" that rewrites a target file.
// Intended to be noticed by the extension's opt-in background tracking watcher.
const root = path.join(__dirname, "..");
const target = path.join(root, "src", "bg_target.ts");

function stamp(n) {
  return String(n).padStart(2, "0");
}

const now = new Date();
const iso =
  now.getFullYear() +
  "-" +
  stamp(now.getMonth() + 1) +
  "-" +
  stamp(now.getDate()) +
  " " +
  stamp(now.getHours()) +
  ":" +
  stamp(now.getMinutes());

const content = `// Auto-written by scripts/bg-edit.js
// This file is safe to overwrite. Close the file in the editor for the cleanest "background" signal.

export const BG_EDIT_AT = ${JSON.stringify(iso)};

export function bgHash(seed: unknown) {
  // Tiny deterministic hash (not crypto).
  const s = String(seed ?? "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function bgWork(n: unknown) {
  const k = Math.max(0, Math.min(5000, Number(n) || 0));
  let acc = 0;
  for (let i = 0; i < k; i++) acc = (acc + (i * 31) % 997) % 104729;
  return acc;
}
`;

fs.writeFileSync(target, content, "utf8");
console.log("wrote", path.relative(process.cwd(), target));

