import { touchMany, write } from "./_fs.mjs";

// Make diagnostics fail + churn multiple files (diffuse, high cost).
write(
  "src/maybeBroken.ts",
  `export function maybeBrokenValue(): number {\n  // Intentionally broken: string where number expected\n  return "oops";\n}\n`,
);

// Diffuse churn: touch lots of files.
touchMany("diffuse", 10);

console.log("[smoke_direction] diverge: introduced TS error + touched 10 files");

