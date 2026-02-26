/* eslint-disable no-console */
async function main() {
  const ms = Number(process.env.MS ?? 10_000);
  console.log(`[smoke_checkpoint] idling for ${ms}ms...`);
  await new Promise((r) => setTimeout(r, ms));
  console.log("[smoke_checkpoint] idle done");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

