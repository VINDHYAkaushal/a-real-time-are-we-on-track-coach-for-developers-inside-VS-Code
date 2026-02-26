import { write } from "./_fs.mjs";

// Remove the intentional TS error.
write(
  "src/domain/user.ts",
  `export type User = {\n  id: string;\n  email: string;\n};\n`,
);

console.log("[smoke_system_build] fix: removed TS error");

