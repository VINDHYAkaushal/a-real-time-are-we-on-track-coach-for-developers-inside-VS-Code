const fs = require("node:fs");
const path = require("node:path");

// Simulated "agent execution" stream:
// - rewrites src/stream_target.ts every INTERVAL_MS
// - runs for DURATION_MS total
//
// This is deterministic (no wall-clock time) so you can compare runs.

const root = path.join(__dirname, "..");
const target = path.join(root, "src", "stream_target.ts");

const INTERVAL_MS = 2000;
const DURATION_MS = 30_000;

function block(i) {
  const lines = [];
  const n = 24 + i * 10;
  for (let k = 0; k < n; k++) {
    lines.push(`export const S_${i}_${k} = ${i} * 1000 + ${k};`);
  }
  return lines.join("\n");
}

function makeContent(i) {
  return `// Auto-written by scripts/agent-stream.js
// Iteration: ${i}
//
// Leave this file open or closed — background tracking should still tick now.

export const STREAM_ITER = ${i};

export function sumSquares(n: number) {
  let acc = 0;
  for (let j = 0; j <= n; j++) acc += j * j;
  return acc;
}

${block(i)}
`;
}

const t0 = Date.now();
let i = 0;

function tick() {
  if (Date.now() - t0 > DURATION_MS) {
    console.log("agent-stream done:", i, "writes");
    process.exit(0);
  }
  i += 1;
  fs.writeFileSync(target, makeContent(i), "utf8");
  console.log("agent-stream wrote", path.relative(process.cwd(), target), "iter", i);
  setTimeout(tick, INTERVAL_MS);
}

tick();

