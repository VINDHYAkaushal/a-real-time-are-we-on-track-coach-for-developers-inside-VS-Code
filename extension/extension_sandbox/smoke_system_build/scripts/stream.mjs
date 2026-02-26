import { spawnSync } from "node:child_process";

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log("[smoke_system_build] stream: scaffold → iterate → typecheck (with occasional diffuse/break)");
  let i = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (i % 10 === 0) run("npm", ["run", "scaffold"]);
    run("npm", ["run", "iterate"]);
    await sleep(1200);

    // Every few cycles, inject some noise to test "diverging".
    if (i % 6 === 3) run("npm", ["run", "diffuse"]);
    if (i % 12 === 7) run("npm", ["run", "break"]);
    if (i % 12 === 8) run("npm", ["run", "fix"]);

    await sleep(600);
    run("npm", ["run", "typecheck"]);
    await sleep(2500);
    i++;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

