import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaUrl?: string };

function firstNonEmpty(...vals: Array<string | undefined>) {
  for (const v of vals) {
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  return null;
}

function ensureDatabaseUrl() {
  const url = firstNonEmpty(
    process.env.DATABASE_URL,
    // Common managed Postgres env var names (Vercel, Railway, Neon, etc.)
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.DATABASE_DIRECT_URL,
  );

  if (url) {
    process.env.DATABASE_URL = url;
    return;
  }

  // Dev fallback: local docker-compose Postgres (mapped to 5433).
  if (process.env.NODE_ENV !== "production") {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5433/devpulse?schema=public";
    return;
  }

  throw new Error(
    "DATABASE_URL is not set. Set it (or POSTGRES_URL/POSTGRES_PRISMA_URL) to a valid Postgres connection string.",
  );
}

ensureDatabaseUrl();

const currentUrl = process.env.DATABASE_URL!;

export const prisma =
  (globalForPrisma.prisma && globalForPrisma.prismaUrl === currentUrl ? globalForPrisma.prisma : undefined) ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaUrl = currentUrl;
}

