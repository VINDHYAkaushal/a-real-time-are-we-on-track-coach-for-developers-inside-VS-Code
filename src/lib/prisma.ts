import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  adapter?: PrismaPg;
  prisma?: PrismaClient;
};

function normalizeDatabaseUrl(input: string | undefined): string | undefined {
  if (!input) return input;
  try {
    const u = new URL(input);
    const sslmode = u.searchParams.get("sslmode");
    if (sslmode && ["prefer", "require", "verify-ca"].includes(sslmode)) {
      // pg-connection-string warns that these modes will change semantics; the current behavior
      // matches verify-full, so we pin it explicitly to avoid noisy dev overlays.
      u.searchParams.set("sslmode", "verify-full");
      return u.toString();
    }
    return input;
  } catch {
    // If it's not a valid URL string, keep it unchanged.
    return input;
  }
}

const adapter =
  globalForPrisma.adapter ??
  new PrismaPg({
    connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
  });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.adapter = adapter;
  globalForPrisma.prisma = prisma;
}

