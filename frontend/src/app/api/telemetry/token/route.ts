import { getServerSession } from "next-auth/next";
import crypto from "node:crypto";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";

export const runtime = "nodejs";

function devBypassEnabled() {
  // Explicit opt-in; intended for local smoke testing.
  return process.env.DEV_TELEMETRY_BYPASS === "1";
}

async function getOrCreateDevUserId() {
  const username = (process.env.DEV_TELEMETRY_BYPASS_LOGIN ?? "dev").slice(0, 39);
  const existing = await prisma.user.findUnique({ where: { username }, select: { id: true } });
  if (existing?.id) return existing.id;
  const created = await prisma.user.create({ data: { username }, select: { id: true } });
  return created.id;
}

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function randomToken() {
  // 32 bytes -> 43 char base64url-ish (strip padding).
  return crypto.randomBytes(32).toString("base64url");
}

function keyFromSecret() {
  const secret = process.env.NEXTAUTH_SECRET ?? "";
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  // Derive 32 bytes for AES-256 from secret material.
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

function encryptToken(token: string) {
  const key = keyFromSecret();
  const iv = crypto.randomBytes(12); // GCM recommended 12 bytes
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: "aes-256-gcm",
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    ct: ct.toString("base64url"),
  } as const;
}

function decryptToken(enc: any): string | null {
  try {
    if (!enc || typeof enc !== "object") return null;
    if (enc.alg !== "aes-256-gcm") return null;
    const iv = Buffer.from(String(enc.iv ?? ""), "base64url");
    const tag = Buffer.from(String(enc.tag ?? ""), "base64url");
    const ct = Buffer.from(String(enc.ct ?? ""), "base64url");
    if (!iv.length || !tag.length || !ct.length) return null;
    const key = keyFromSecret();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const pt = Buffer.concat([decipher.update(ct), decipher.final()]);
    return pt.toString("utf8");
  } catch {
    return null;
  }
}

function addDays(d: Date, days: number) {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000);
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const rotateQuery = url.searchParams.get("rotate");
  const body = (await req.json().catch(() => ({}))) as { label?: unknown; rotate?: unknown } | null;
  const label = typeof body?.label === "string" ? body.label.slice(0, 120) : null;
  const rotateBody = typeof body?.rotate === "boolean" ? body.rotate : null;
  const rotate = rotateBody ?? (rotateQuery === "1" || rotateQuery === "true");

  // Reuse existing token unless rotated or expired.
  const existing = await prisma.intentExtensionToken.findUnique({
    where: { userId },
    select: { tokenHash: true, tokenEnc: true, expiresAt: true, label: true },
  });

  const now = new Date();
  const isExpired = existing?.expiresAt ? existing.expiresAt.getTime() <= now.getTime() : true;
  if (existing && !rotate && !isExpired) {
    const token = decryptToken(existing.tokenEnc);
    if (token) return Response.json({ token, reused: true, expiresAt: existing.expiresAt.toISOString() });
    // If decrypt fails, fall through to rotate.
  }

  const token = randomToken();
  const tokenHash = sha256Hex(token);
  const tokenEnc = encryptToken(token);
  const expiresAt = addDays(now, 30);

  try {
    await prisma.intentExtensionToken.upsert({
      where: { userId },
      update: {
        tokenHash,
        tokenEnc: tokenEnc as any,
        label: label ?? undefined,
        createdAt: now,
        expiresAt,
      },
      create: {
        userId,
        tokenHash,
        tokenEnc: tokenEnc as any,
        label,
        expiresAt,
      },
    });
  } catch (e) {
    console.error("[telemetry] failed to mint token:", e);
    return new Response("Failed to mint token", { status: 500 });
  }

  return Response.json({ token, reused: false, expiresAt: expiresAt.toISOString() });
}

