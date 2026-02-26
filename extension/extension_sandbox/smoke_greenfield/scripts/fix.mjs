import { write } from "./_fs.mjs";

// Remove the intentional TS error.
write(
  "src/domain/session.ts",
  `export type Session = {\n  id: string;\n  userId: string;\n  createdAtMs: number;\n};\n`,
);

console.log("[smoke_greenfield] fix: removed TS error");

