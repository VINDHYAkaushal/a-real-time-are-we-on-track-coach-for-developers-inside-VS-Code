/* eslint-disable no-console */
async function main() {
  // Small delay so the panel has time to show a checkpoint moment.
  await new Promise((r) => setTimeout(r, 250));
  console.log("[smoke_phase] test:pass OK");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

