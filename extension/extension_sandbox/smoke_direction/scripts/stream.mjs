import { spawnSync } from "node:child_process";

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  console.log("[smoke_direction] stream: cycling diverge → plateau → converge");
  // eslint-disable-next-line no-constant-condition
  while (true) {
    run("npm", ["run", "diverge"]);
    await sleep(2500);
    run("npm", ["run", "plateau"]);
    await sleep(2500);
    run("npm", ["run", "converge"]);
    await sleep(500);
    run("npm", ["run", "typecheck"]);
    await sleep(3500);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

