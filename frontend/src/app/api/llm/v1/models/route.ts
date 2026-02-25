import { prisma } from "@/lib/db";
import crypto from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function getBearerToken(req: Request) {
  const auth = req.headers.get("authorization") ?? req.headers.get("Authorization") ?? "";
  const m = /^Bearer\s+(.+)\s*$/i.exec(auth);
  return m?.[1] ?? null;
}

export async function GET(req: Request) {
  // Require telemetry token so random clients can't enumerate.
  const token = getBearerToken(req);
  if (!token) return new Response("Unauthorized", { status: 401 });
  const tokenHash = sha256Hex(token);
  const tokRow = await prisma.intentExtensionToken.findUnique({ where: { tokenHash }, select: { userId: true } });
  if (!tokRow?.userId) return new Response("Unauthorized", { status: 401 });

  // Minimal list; Cursor mainly uses this to sanity-check the base URL.
  const primary = process.env.OPENAI_MODEL ?? "gpt-4o";
  const now = Math.floor(Date.now() / 1000);
  const data = [
    { id: primary, object: "model", created: now, owned_by: "devpulse" },
    { id: "gpt-4o-mini", object: "model", created: now, owned_by: "devpulse" },
    { id: "gpt-4.1-mini", object: "model", created: now, owned_by: "devpulse" },
  ];

  return Response.json({ object: "list", data });
}

