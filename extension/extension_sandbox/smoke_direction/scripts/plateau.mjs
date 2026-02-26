import { write } from "./_fs.mjs";

// Small clean edit: should keep diagnostics stable and not add much evidence.
write(
  "src/lib.ts",
  `export function add(a: number, b: number) {\n  // plateau touch: stable logic, tiny change\n  return a + b;\n}\n`,
);

console.log("[smoke_direction] plateau: tiny clean edit");

