import { write } from "./_fs.mjs";

write(
  "src/config.ts",
  `export type Config = {\n  port: number;\n  env: "dev" | "prod";\n  featureFlag: boolean;\n};\n\nexport const config: Config = {\n  port: 3000,\n  env: "dev",\n  featureFlag: true,\n};\n`,
);

write(
  "src/db/client.ts",
  `export type Db = {\n  query: (sql: string) => Promise<unknown[]>;\n};\n\nexport function createDb(): Db {\n  return {\n    async query(_sql: string) {\n      return [];\n    },\n  };\n}\n`,
);

write(
  "src/domain/user.ts",
  `export type User = {\n  id: string;\n  email: string;\n};\n`,
);

write(
  "src/routes/health.ts",
  `export function health() {\n  return { ok: true, ts: Date.now() };\n}\n`,
);

write(
  "src/routes/users.ts",
  `import type { Db } from "../db/client.js";\nimport type { User } from "../domain/user.js";\n\nexport async function listUsers(db: Db): Promise<User[]> {\n  const _rows = await db.query("select * from users limit 10");\n  return [];\n}\n`,
);

write(
  "src/server.ts",
  `import { config } from "./config.js";\nimport { createDb } from "./db/client.js";\nimport { health } from "./routes/health.js";\nimport { listUsers } from "./routes/users.js";\n\nexport async function main() {\n  const db = createDb();\n  // pretend request handling:\n  void health();\n  void (await listUsers(db));\n  return config.port;\n}\n`,
);

write("src/index.ts", `import { main } from "./server.js";\nvoid main();\n`);

console.log("[smoke_system_build] scaffold: wrote config/db/domain/routes/server");

