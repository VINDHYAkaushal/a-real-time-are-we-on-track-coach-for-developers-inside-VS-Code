import type { Session } from "next-auth";
import { prisma } from "@/lib/db";

function normalizeLogin(login: string) {
  return login.trim().toLowerCase();
}

export function adminAllowlistFromEnv(): Set<string> {
  const raw = process.env.ADMIN_GITHUB_LOGINS ?? "";
  const parts = raw
    .split(/[,\s]+/g)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.toLowerCase());
  return new Set(parts);
}

export async function getUserByLogin(login: string) {
  return prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: {
      id: true,
      username: true,
      role: true,
      bannedAt: true,
      banReason: true,
    },
  });
}

export async function getOrCreateUserIdByLogin(login: string, sessionUser?: Session["user"]) {
  const existing = await prisma.user.findFirst({
    where: { username: { equals: login, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing?.id) return existing.id;

  try {
    const created = await prisma.user.create({
      data: {
        username: login,
        name: sessionUser?.name ?? null,
        email: sessionUser?.email ?? null,
        avatarUrl: sessionUser?.image ?? null,
      },
      select: { id: true },
    });
    return created.id;
  } catch {
    const retry = await prisma.user.findFirst({
      where: { username: { equals: login, mode: "insensitive" } },
      select: { id: true },
    });
    if (!retry?.id) throw new Error("User not found");
    return retry.id;
  }
}

export async function isAdminSession(session: Session | null): Promise<boolean> {
  const login = session?.githubLogin ?? null;
  if (!login) return false;

  const allow = adminAllowlistFromEnv();
  if (allow.has(normalizeLogin(login))) return true;

  const user = await getUserByLogin(login);
  return user?.role === "ADMIN";
}

export async function requireAdmin(session: Session | null) {
  const login = session?.githubLogin ?? null;
  if (!login) return { ok: false as const, status: 401 as const, message: "Unauthorized" };

  const allow = adminAllowlistFromEnv();
  if (allow.has(normalizeLogin(login))) {
    const id = await getOrCreateUserIdByLogin(login, session?.user);
    // Best-effort: ensure DB role matches allowlist.
    await prisma.user.updateMany({ where: { id, role: { not: "ADMIN" } }, data: { role: "ADMIN" } });
    return { ok: true as const, login, userId: id };
  }

  const user = await getUserByLogin(login);
  if (!user) return { ok: false as const, status: 404 as const, message: "User not found" };
  if (user.role !== "ADMIN") return { ok: false as const, status: 403 as const, message: "Forbidden" };
  return { ok: true as const, login: user.username, userId: user.id };
}

export async function requireNotBanned(session: Session | null) {
  const login = session?.githubLogin ?? null;
  if (!login) return { ok: false as const, status: 401 as const, message: "Unauthorized" };

  const userId = await getOrCreateUserIdByLogin(login, session?.user);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { bannedAt: true, banReason: true },
  });

  if (user?.bannedAt) {
    return {
      ok: false as const,
      status: 403 as const,
      message: user.banReason ? `Banned: ${user.banReason}` : "Banned",
    };
  }

  return { ok: true as const, login, userId };
}

