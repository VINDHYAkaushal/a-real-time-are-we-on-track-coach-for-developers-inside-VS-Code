const fs = require("node:fs");
const path = require("node:path");

// Deterministic background edit loop:
// - writes to src/bg_target.ts every INTERVAL_MS
// - runs for DURATION_MS total
// Intended to be used with the extension's opt-in background tracking.

const root = path.join(__dirname, "..");
const target = path.join(root, "src", "bg_target.ts");

const INTERVAL_MS = 6500;
const DURATION_MS = 60_000;

function stamp(n) {
  return String(n).padStart(2, "0");
}

function fmt(d) {
  return (
    d.getFullYear() +
    "-" +
    stamp(d.getMonth() + 1) +
    "-" +
    stamp(d.getDate()) +
    " " +
    stamp(d.getHours()) +
    ":" +
    stamp(d.getMinutes()) +
    ":" +
    stamp(d.getSeconds())
  );
}

function makeContent(i) {
  const now = new Date();
  const banner = `// Auto-written by scripts/bg-loop.js\n// Iteration: ${i}\n// At: ${fmt(now)}\n\n`;
  const body = `export const BG_LOOP_ITER = ${i};\nexport const BG_LOOP_AT = ${JSON.stringify(fmt(now))};\n\nexport function bgWork(n) {\n  const k = Math.max(0, Math.min(8000, Number(n) || 0));\n  let acc = ${i} % 97;\n  for (let j = 0; j < k; j++) acc = (acc * 33 + j) % 104729;\n  return acc;\n}\n`;
  return banner + body;
}

const t0 = Date.now();
let i = 0;

function tick() {
  const elapsed = Date.now() - t0;
  if (elapsed > DURATION_MS) {
    console.log("bg-loop done:", i, "writes");
    process.exit(0);
  }
  i += 1;
  fs.writeFileSync(target, makeContent(i), "utf8");
  console.log("bg-loop wrote", path.relative(process.cwd(), target), "iter", i);
  setTimeout(tick, INTERVAL_MS);
}

tick();

