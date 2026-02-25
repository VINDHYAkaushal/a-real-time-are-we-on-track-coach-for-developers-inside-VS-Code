import type { TelemetryEvent } from "./types";

export type FlushPayload = {
  sessionId: string;
  repoRoot: string | null;
  startedAt: string;
  events: TelemetryEvent[];
};

export async function flushEvents(opts: {
  serverUrl: string;
  token: string;
  payload: FlushPayload;
}): Promise<{ ok: boolean; inserted?: number; error?: string }> {
  try {
    const url = new URL("/api/telemetry/events", opts.serverUrl);
    const res = await fetch(url.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.token}`,
      },
      body: JSON.stringify(opts.payload),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: text || `HTTP ${res.status}` };
    }
    const json = (await res.json().catch(() => null)) as null | { ok?: unknown; inserted?: unknown };
    return { ok: true, inserted: typeof json?.inserted === "number" ? json.inserted : undefined };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, error: msg || "Network error" };
  }
}

