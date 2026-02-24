import { getServerSession } from "next-auth/next";

import { authOptions } from "@/auth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getUserIdByLogin } from "@/lib/freshness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EventRow = {
  ts: string;
  type: string;
  payload: unknown;
  session_id: string;
};

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const login = session?.githubLogin ?? null;
  if (!login) return new Response("Unauthorized", { status: 401 });

  const userId = await getUserIdByLogin(login);
  if (!userId) return new Response("User not found", { status: 404 });

  const url = new URL(req.url);
  const limitRaw = url.searchParams.get("limit");
  const limit = Math.max(1, Math.min(200, Number(limitRaw ?? "50") || 50));

  const { data: tokRow } = await supabaseAdmin
    .from("intent_extension_tokens")
    .select("created_at,last_used_at,label")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: evRows, error: evErr } = await supabaseAdmin
    .from("intent_events")
    .select("ts,type,payload,session_id")
    .eq("user_id", userId)
    .order("ts", { ascending: false })
    .limit(limit);

  if (evErr) {
    console.error("[telemetry] failed to read events:", evErr.message);
    return new Response("Failed to read events", { status: 500 });
  }

  const events = (evRows ?? []) as EventRow[];
  const sessionIds = [...new Set(events.map((e) => e.session_id).filter(Boolean))];

  let sessionsById: Record<string, { repo_root: string | null; started_at: string | null }> = {};
  if (sessionIds.length) {
    const { data: sessRows } = await supabaseAdmin
      .from("intent_sessions")
      .select("id,repo_root,started_at")
      .in("id", sessionIds);

    sessionsById = Object.fromEntries(
      (sessRows ?? []).map((s: any) => [
        String(s.id),
        { repo_root: typeof s.repo_root === "string" ? s.repo_root : null, started_at: typeof s.started_at === "string" ? s.started_at : null },
      ]),
    );
  }

  const payload = {
    ok: true,
    token: tokRow
      ? {
          label: tokRow.label ?? null,
          created_at: tokRow.created_at ?? null,
          last_used_at: tokRow.last_used_at ?? null,
        }
      : null,
    events: events.map((e) => ({
      ts: e.ts,
      type: e.type,
      session_id: e.session_id,
      repo_root: sessionsById[e.session_id]?.repo_root ?? null,
      payload: e.payload ?? {},
    })),
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

