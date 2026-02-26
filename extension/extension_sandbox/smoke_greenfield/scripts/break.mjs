import { write } from "./_fs.mjs";

// Introduce a real TS error in a core file.
write(
  "src/domain/session.ts",
  `export type Session = {\n  id: string;\n  userId: string;\n  createdAtMs: number;\n};\n\n// broken on purpose\nexport const brokenSessionId: number = "not-a-number";\n`,
);

console.log("[smoke_greenfield] break: introduced TS error in domain/session.ts");

