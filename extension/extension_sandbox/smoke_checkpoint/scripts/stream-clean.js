/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");

const target = path.join(__dirname, "..", "src", "work.ts");

function render(tick) {
  // Vary churn deterministically so Momentum should visibly vary.
  const window = tick % 4 === 0 ? 10 : tick % 4 === 1 ? 22 : tick % 4 === 2 ? 34 : 16;
  const from = Math.max(0, tick - window);
  const nums = [];
  for (let i = from; i <= tick; i++) nums.push(i);

  const blobSize = tick % 6 === 0 ? 520 : tick % 6 === 3 ? 160 : 0;
  const blob = blobSize ? "y".repeat(blobSize) : "";

  return (
    "export const ticks = [\n" +
    nums.map((n) => `  ${n},`).join("\n") +
    "\n] as const;\n\n" +
    `export const blob = ${JSON.stringify(blob)} as const;\n\n` +
    `export const lastTick = ${tick};\n`
  );
}

async function main() {
  const total = Number(process.env.TICKS ?? 28);
  const intervalMs = Number(process.env.INTERVAL_MS ?? 900);
  for (let t = 1; t <= total; t++) {
    fs.writeFileSync(target, render(t), "utf8");
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  console.log(`[smoke_checkpoint] stream-clean finished: wrote ${total} ticks`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

