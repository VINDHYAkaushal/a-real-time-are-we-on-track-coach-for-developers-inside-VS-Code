import { spawnSync } from "node:child_process";

const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const databaseUrl = process.env.DATABASE_URL;

if (!isVercel) process.exit(0);
if (!databaseUrl) {
  console.error("[vercel-migrate] DATABASE_URL is missing; skipping migrations.");
  process.exit(0);
}

const result = spawnSync("prisma", ["migrate", "deploy"], { stdio: "inherit" });
process.exit(result.status ?? 1);

