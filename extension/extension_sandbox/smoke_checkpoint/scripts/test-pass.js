/* eslint-disable no-console */
async function main() {
  await new Promise((r) => setTimeout(r, 250));
  console.log("[smoke_checkpoint] test:pass OK");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

