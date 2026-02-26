import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { prisma } from "@/lib/db";
import { getUserIdByLogin } from "@/lib/freshness";
import { computeCognitiveInfraSignalsForUserId } from "@/lib/cognitiveInfra";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  const userId = login ? await getUserIdByLogin(login) : devBypassEnabled() ? await getOrCreateDevUserId() : null;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const limitRaw = url.searchParams.get("limitEvents");
  const limitEvents = limitRaw ? Math.max(500, Math.min(20_000, Number(limitRaw) || 10_000)) : 10_000;

  const data = await computeCognitiveInfraSignalsForUserId({ userId, limitEvents });

  return new Response(JSON.stringify({ ok: true, data }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

