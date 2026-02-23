import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { readLatestSnapshot } from "@/lib/snapshotStore";

export const runtime = "nodejs";

export async function GET() {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  if (!login) return new Response("Unauthorized", { status: 401 });

  const latest = await readLatestSnapshot(login);
  return Response.json({
    hasSnapshot: Boolean(latest),
    profileUrl: `/${encodeURIComponent(login)}`,
    latestComputedAt: latest?.computedAt ?? null,
  });
}

