const fs = require("node:fs");
const path = require("node:path");

// Deterministic diagnostics flicker:
// Toggle a TS error on/off so VS Code diagnostics churn without you typing.
//
// Goal: ensure panel/website update cadence stays sane with flickering diagnostics.

const root = path.join(__dirname, "..");
const target = path.join(root, "src", "flicker.ts");

const INTERVAL_MS = 2000;
const DURATION_MS = 30_000;

function makeFile(hasError, i) {
  return `// Auto-written by scripts/flicker.js
// Iteration: ${i}
// hasError: ${hasError}

export function stable(n: number) {
  return n * 2 + 1;
}

${hasError ? "export const BAD: number = 'oops';" : "export const OK: number = 123;"}
`;
}

const t0 = Date.now();
let i = 0;
let hasError = false;

function tick() {
  if (Date.now() - t0 > DURATION_MS) {
    console.log("flicker done:", i, "writes");
    process.exit(0);
  }
  i += 1;
  hasError = !hasError;
  fs.writeFileSync(target, makeFile(hasError, i), "utf8");
  console.log("flicker wrote", path.relative(process.cwd(), target), "error=", hasError);
  setTimeout(tick, INTERVAL_MS);
}

tick();

