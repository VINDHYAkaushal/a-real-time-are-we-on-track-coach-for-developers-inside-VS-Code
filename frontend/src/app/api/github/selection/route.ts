import { getServerSession } from "next-auth/next";
import { promises as fs } from "node:fs";
import path from "node:path";

import { authOptions } from "@/auth";
import { generateSnapshotFromSelection } from "@/lib/githubSnapshot";
import { appendSnapshot } from "@/lib/snapshotStore";

export const runtime = "nodejs";

type Body = { email: string | null; repos: string[] };

function safeEmail(v: unknown) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return null;
  return s;
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  if (!session?.accessToken || !login) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json().catch(() => null)) as Partial<Body> | null;
  const repos = Array.isArray(body?.repos) ? body!.repos.filter((r) => typeof r === "string").slice(0, 200) : [];
  if (!repos.length) return new Response("No repos provided", { status: 400 });

  const email = safeEmail(body?.email) ?? null;

  const outDir = path.join(process.cwd(), ".data");
  const outFile = path.join(outDir, "repo-selections.jsonl");
  await fs.mkdir(outDir, { recursive: true });

  const record = {
    at: new Date().toISOString(),
    githubLogin: login,
    email,
    repos,
  };

  await fs.appendFile(outFile, `${JSON.stringify(record)}\n`, "utf8");

  const snapshot = await generateSnapshotFromSelection({
    githubLogin: login,
    accessToken: session.accessToken,
    repos,
  });
  await appendSnapshot(snapshot);

  return Response.json({ ok: true, profileUrl: `/${encodeURIComponent(login)}` });
}

