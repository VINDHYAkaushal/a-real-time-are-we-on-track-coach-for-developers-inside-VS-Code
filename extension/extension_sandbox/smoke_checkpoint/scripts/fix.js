/* eslint-disable no-console */
const { writeUtf8 } = require("./_writer");

async function main() {
  writeUtf8(
    "src/hotspot.ts",
    `// This file is intentionally toggled between "valid" and "invalid" by scripts/.\n` +
      `export const hotspotValue: number = 1;\n`,
  );
  console.log("[smoke_checkpoint] fix: hotspot.ts is valid again");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

