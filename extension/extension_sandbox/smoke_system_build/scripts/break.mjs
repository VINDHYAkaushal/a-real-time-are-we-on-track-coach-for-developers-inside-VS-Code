import { write } from "./_fs.mjs";

// Introduce a real TS error in a core file.
write(
  "src/domain/user.ts",
  `export type User = {\n  id: string;\n  email: string;\n};\n\n// broken on purpose\nexport const brokenUserId: number = "not-a-number";\n`,
);

console.log("[smoke_system_build] break: introduced TS error in domain/user.ts");

