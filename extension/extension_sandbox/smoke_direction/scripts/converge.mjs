import { touchMany, write } from "./_fs.mjs";

// Fix diagnostics + do some focused touches.
write("src/maybeBroken.ts", `export function maybeBrokenValue(): number {\n  return 1;\n}\n`);

// Focused touch: 1-2 files, not diffuse.
touchMany("focused", 2);

console.log("[smoke_direction] converge: fixed TS error + touched 2 files (run typecheck next)");

