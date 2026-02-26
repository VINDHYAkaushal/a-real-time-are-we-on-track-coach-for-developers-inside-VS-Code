/* eslint-disable no-console */
const { writeUtf8 } = require("./_writer");

async function main() {
  // Intentionally invalid TypeScript: assigns a string to a number.
  writeUtf8(
    "src/hotspot.ts",
    `// This file is intentionally toggled between "valid" and "invalid" by scripts/.\n` +
      `export const hotspotValue: number = "oops";\n`,
  );
  console.log("[smoke_checkpoint] break: hotspot.ts is now invalid");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

