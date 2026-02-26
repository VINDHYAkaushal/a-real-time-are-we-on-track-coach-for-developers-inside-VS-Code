/* eslint-disable no-console */
const fs = require("fs");
const path = require("path");

const target = path.join(__dirname, "..", "src", "bg_target.ts");

function render(tick) {
  const window = 18;
  const from = Math.max(0, tick - window);
  const nums = [];
  for (let i = from; i <= tick; i++) nums.push(i);

  const body =
    "export const bgTicks = [\n" +
    nums.map((n) => `  ${n},`).join("\n") +
    "\n] as const;\n\n" +
    `export const lastBgTick = ${tick};\n`;

  return body;
}

async function main() {
  const total = Number(process.env.TICKS ?? 24);
  const intervalMs = Number(process.env.INTERVAL_MS ?? 1200);

  for (let t = 1; t <= total; t++) {
    fs.writeFileSync(target, render(t), "utf8");
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  console.log(`[smoke_phase] bg-loop finished: wrote ${total} ticks`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

