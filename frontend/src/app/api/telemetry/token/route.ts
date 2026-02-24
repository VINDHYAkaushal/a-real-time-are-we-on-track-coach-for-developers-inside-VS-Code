import { getServerSession } from "next-auth/next";
import crypto from "node:crypto";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";

export const runtime = "nodejs";

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function randomToken() {
  // 32 bytes -> 43 char base64url-ish (strip padding).
  return crypto.randomBytes(32).toString("base64url");
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  if (!login) return new Response("Unauthorized", { status: 401 });

  const userId = await getUserIdByLogin(login);
  if (!userId) return new Response("User not found", { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { label?: unknown } | null;
  const label = typeof body?.label === "string" ? body.label.slice(0, 120) : null;

  const token = randomToken();
  const tokenHash = sha256Hex(token);

  // Rotate: delete old tokens for this user and insert new.
  try {
    await prisma.intentExtensionToken.deleteMany({ where: { userId } });
    await prisma.intentExtensionToken.create({
      data: {
        userId,
        tokenHash,
        label,
      },
    });
  } catch (e) {
    console.error("[telemetry] failed to mint token:", e);
    return new Response("Failed to mint token", { status: 500 });
  }

  return Response.json({ token });
}

