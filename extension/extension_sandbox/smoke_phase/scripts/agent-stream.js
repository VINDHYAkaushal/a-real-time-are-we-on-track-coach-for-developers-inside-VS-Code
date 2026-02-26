/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");

const target = path.join(__dirname, "..", "src", "work.ts");

function render(tick) {
  // Deterministic churn variation:
  // - alternate between small and large windows
  // - occasionally add a "blob" block to create a big edit
  const window = tick % 3 === 0 ? 8 : tick % 3 === 1 ? 18 : 30;
  const from = Math.max(0, tick - window);
  const nums = [];
  for (let i = from; i <= tick; i++) nums.push(i);

  const blobSize = tick % 5 === 0 ? 420 : tick % 5 === 2 ? 180 : 0;
  const blob = blobSize ? ("x".repeat(blobSize)) : "";

  const body =
    "export const ticks = [\n" +
    nums.map((n) => `  ${n},`).join("\n") +
    "\n] as const;\n\n" +
    `export const blob = ${JSON.stringify(blob)} as const;\n\n` +
    `export const lastTick = ${tick};\n`;

  return body;
}

async function main() {
  const total = Number(process.env.TICKS ?? 36);
  const intervalMs = Number(process.env.INTERVAL_MS ?? 850);

  for (let t = 1; t <= total; t++) {
    fs.writeFileSync(target, render(t), "utf8");
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  console.log(`[smoke_phase] stream finished: wrote ${total} ticks`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

