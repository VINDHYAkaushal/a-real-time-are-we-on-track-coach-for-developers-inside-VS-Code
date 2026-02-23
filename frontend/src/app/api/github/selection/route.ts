import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { generateSnapshotFromSelection } from "@/lib/githubSnapshot";
import { saveSnapshot } from "@/lib/snapshotStore";

export const runtime = "nodejs";

type Body = { email: string | null; repos: string[] };

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  if (!session?.accessToken || !login) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json().catch(() => null)) as Partial<Body> | null;
  const repos = Array.isArray(body?.repos) ? body!.repos.filter((r) => typeof r === "string").slice(0, 200) : [];
  if (!repos.length) return new Response("No repos provided", { status: 400 });

  const { snapshot, rawData } = await generateSnapshotFromSelection({
    githubLogin: login,
    accessToken: session.accessToken,
    repos,
  });
  await saveSnapshot(login, snapshot, rawData);

  return Response.json({ ok: true, profileUrl: `/${encodeURIComponent(login)}` });
}
