import { write } from "./_fs.mjs";

write(
  "src/config.ts",
  `export type Config = {\n  port: number;\n  env: "dev" | "prod";\n  flags: {\n    sessions: boolean;\n  };\n};\n\nexport const config: Config = {\n  port: 3000,\n  env: "dev",\n  flags: {\n    sessions: true,\n  },\n};\n`,
);

write(
  "src/util/ids.ts",
  `export function newId(prefix: string) {\n  const rnd = Math.random().toString(16).slice(2, 8);\n  return \`\${prefix}_\${Date.now()}_\${rnd}\`;\n}\n`,
);

write(
  "src/db/client.ts",
  `export type Db = {\n  query: (sql: string, params?: unknown[]) => Promise<unknown[]>;\n};\n\nexport function createDb(): Db {\n  return {\n    async query(_sql: string, _params?: unknown[]) {\n      return [];\n    },\n  };\n}\n`,
);

write(
  "src/domain/user.ts",
  `export type User = {\n  id: string;\n  email: string;\n};\n`,
);

write(
  "src/domain/session.ts",
  `export type Session = {\n  id: string;\n  userId: string;\n  createdAtMs: number;\n};\n`,
);

write(
  "src/routes/health.ts",
  `import type { Config } from "../config.js";\n\nexport function health(cfg: Config) {\n  return { ok: true, env: cfg.env, ts: Date.now() };\n}\n`,
);

write(
  "src/routes/users.ts",
  `import type { Db } from "../db/client.js";\nimport type { User } from "../domain/user.js";\n\nexport async function listUsers(db: Db): Promise<User[]> {\n  const _rows = await db.query("select * from users limit 10");\n  return [];\n}\n`,
);

write(
  "src/routes/sessions.ts",
  `import type { Db } from "../db/client.js";\nimport type { Session } from "../domain/session.js";\n\nexport async function listSessions(db: Db, userId: string): Promise<Session[]> {\n  const _rows = await db.query("select * from sessions where user_id = $1 limit 10", [userId]);\n  return [];\n}\n`,
);

write(
  "src/server.ts",
  `import { config } from "./config.js";\nimport { createDb } from "./db/client.js";\nimport { newId } from "./util/ids.js";\nimport { health } from "./routes/health.js";\nimport { listUsers } from "./routes/users.js";\nimport { listSessions } from "./routes/sessions.js";\n\nexport async function main() {\n  const db = createDb();\n  const h = health(config);\n  void h;\n\n  const users = await listUsers(db);\n  void users;\n\n  const u0 = users[0]?.id ?? newId("user");\n  if (config.flags.sessions) {\n    const sessions = await listSessions(db, u0);\n    void sessions;\n  }\n\n  return { port: config.port };\n}\n`,
);

write("src/index.ts", `import { main } from "./server.js";\nvoid main();\n`);

console.log("[smoke_greenfield] scaffold: wrote config/util/db/domain/routes/server");

