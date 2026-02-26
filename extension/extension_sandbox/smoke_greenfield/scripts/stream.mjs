import { spawnSync } from "node:child_process";

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log("[smoke_greenfield] stream: scaffold → iterate/refactor → typecheck (with occasional diffuse/break)");
  let i = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (i % 10 === 0) run("npm", ["run", "scaffold"]);
    run("npm", ["run", "iterate"]);
    if (i % 4 === 2) run("npm", ["run", "refactor"]);
    await sleep(900);

    if (i % 7 === 3) run("npm", ["run", "diffuse"]);
    if (i % 13 === 6) run("npm", ["run", "break"]);
    if (i % 13 === 7) run("npm", ["run", "fix"]);

    await sleep(700);
    run("npm", ["run", "typecheck"]);
    await sleep(2200);
    i++;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

