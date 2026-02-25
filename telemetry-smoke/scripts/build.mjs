import { main } from "../src/index.mjs";

const result = main();
if (result !== 3) {
  console.error("Build check failed: expected 3, got", result);
  process.exit(1);
}

console.log("Build OK:", result);

