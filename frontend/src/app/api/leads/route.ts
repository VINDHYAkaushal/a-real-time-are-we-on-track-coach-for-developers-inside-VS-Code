import { promises as fs } from "node:fs";
import path from "node:path";

export const runtime = "nodejs";

function safeEmail(v: unknown) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = safeEmail(body?.email);
  if (!email) return new Response("Invalid email", { status: 400 });

  const outDir = path.join(process.cwd(), ".data");
  const outFile = path.join(outDir, "leads.jsonl");
  await fs.mkdir(outDir, { recursive: true });

  await fs.appendFile(outFile, `${JSON.stringify({ at: new Date().toISOString(), email })}\n`, "utf8");
  return Response.json({ ok: true });
}

