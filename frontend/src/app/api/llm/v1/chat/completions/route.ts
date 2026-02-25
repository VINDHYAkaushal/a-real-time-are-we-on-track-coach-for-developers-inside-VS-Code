import crypto from "node:crypto";

import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sha256Hex(input: string) {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

function newId() {
  return crypto.randomUUID();
}

function getBearerToken(req: Request) {
  const auth = req.headers.get("authorization") ?? req.headers.get("Authorization") ?? "";
  const m = /^Bearer\s+(.+)\s*$/i.exec(auth);
  return m?.[1] ?? null;
}

function upstreamBaseUrl() {
  return (process.env.OPENAI_BASE_URL ?? "https://api.openai.com").replace(/\/+$/, "");
}

function upstreamApiKey() {
  const k = process.env.OPENAI_API_KEY ?? "";
  if (!k) throw new Error("OPENAI_API_KEY is not set");
  return k;
}

type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number };

async function getSessionIdForUser(userId: string) {
  const last = await prisma.intentSession.findFirst({
    where: { userId },
    orderBy: { startedAt: "desc" },
    select: { id: true },
  });
  if (last?.id) return last.id;
  const id = `gateway-${newId()}`;
  await prisma.intentSession.create({ data: { id, userId, repoRoot: null, startedAt: new Date() } });
  return id;
}

async function touchToken(tokenHash: string) {
  try {
    await prisma.intentExtensionToken.update({ where: { tokenHash }, data: { lastUsedAt: new Date() } });
  } catch {
    // ignore
  }
}

async function logUsage(opts: {
  userId: string;
  tokenHash: string;
  model: string | null;
  usage: Usage | null;
  stream: boolean;
}) {
  await touchToken(opts.tokenHash);
  const sessionId = await getSessionIdForUser(opts.userId);
  const now = new Date();
  const payload = {
    provider: "openai",
    model: opts.model,
    prompt_tokens: opts.usage?.prompt_tokens ?? null,
    completion_tokens: opts.usage?.completion_tokens ?? null,
    total_tokens: opts.usage?.total_tokens ?? null,
    stream: opts.stream,
    source: "llm_gateway",
  };
  try {
    await prisma.intentEvent.create({
      data: {
        userId: opts.userId,
        sessionId,
        ts: now,
        type: "LLM_USAGE",
        payload: payload as any,
      },
    });
  } catch {
    // ignore (telemetry best-effort)
  }
}

async function parseSseForUsage(stream: ReadableStream<Uint8Array>): Promise<{ usage: Usage | null; model: string | null }> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let usage: Usage | null = null;
  let model: string | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    // process complete SSE frames separated by double newline
    for (;;) {
      const idx = buf.indexOf("\n\n");
      if (idx === -1) break;
      const frame = buf.slice(0, idx);
      buf = buf.slice(idx + 2);
      const lines = frame.split("\n");
      for (const line of lines) {
        const m = /^data:\s*(.*)\s*$/.exec(line);
        if (!m) continue;
        const data = m[1];
        if (!data || data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          if (typeof json?.model === "string" && !model) model = json.model;
          if (json?.usage && typeof json.usage === "object") {
            const pt = typeof json.usage.prompt_tokens === "number" ? json.usage.prompt_tokens : 0;
            const ct = typeof json.usage.completion_tokens === "number" ? json.usage.completion_tokens : 0;
            const tt = typeof json.usage.total_tokens === "number" ? json.usage.total_tokens : pt + ct;
            usage = { prompt_tokens: pt, completion_tokens: ct, total_tokens: tt };
          }
        } catch {
          // ignore parse errors on partial chunks
        }
      }
    }
  }

  return { usage, model };
}

export async function POST(req: Request) {
  const token = getBearerToken(req);
  if (!token) return new Response("Unauthorized", { status: 401 });

  const tokenHash = sha256Hex(token);
  const tokRow = await prisma.intentExtensionToken.findUnique({ where: { tokenHash }, select: { userId: true } });
  if (!tokRow?.userId) return new Response("Unauthorized", { status: 401 });

  const body = (await req.json().catch(() => null)) as any;
  if (!body || typeof body !== "object") return new Response("Bad Request", { status: 400 });

  const stream = !!body.stream;
  const model = typeof body.model === "string" ? body.model : null;

  // If streaming, ask upstream to include usage in final chunk when supported.
  const upstreamBody =
    stream
      ? {
          ...body,
          stream: true,
          stream_options: { ...(body.stream_options ?? {}), include_usage: true },
        }
      : body;

  let upstream: Response;
  try {
    upstream = await fetch(`${upstreamBaseUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${upstreamApiKey()}`,
      },
      body: JSON.stringify(upstreamBody),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Upstream fetch failed";
    return new Response(msg, { status: 502 });
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    return new Response(text || `HTTP ${upstream.status}`, { status: upstream.status });
  }

  // Pass-through response, but log usage.
  if (stream) {
    if (!upstream.body) return new Response("Missing upstream body", { status: 502 });
    const [toClient, toParse] = upstream.body.tee();
    void (async () => {
      try {
        const parsed = await parseSseForUsage(toParse);
        await logUsage({
          userId: tokRow.userId,
          tokenHash,
          model: parsed.model ?? model,
          usage: parsed.usage,
          stream: true,
        });
      } catch {
        // ignore
      }
    })();

    const headers = new Headers(upstream.headers);
    headers.set("Cache-Control", "no-store, max-age=0");
    return new Response(toClient, { status: upstream.status, headers });
  }

  const json = (await upstream.json().catch(() => null)) as any;
  const usageObj = json?.usage ?? null;
  const usage: Usage | null =
    usageObj && typeof usageObj === "object" && typeof usageObj.total_tokens === "number"
      ? {
          prompt_tokens: typeof usageObj.prompt_tokens === "number" ? usageObj.prompt_tokens : 0,
          completion_tokens: typeof usageObj.completion_tokens === "number" ? usageObj.completion_tokens : 0,
          total_tokens: usageObj.total_tokens,
        }
      : null;

  void logUsage({
    userId: tokRow.userId,
    tokenHash,
    model: typeof json?.model === "string" ? json.model : model,
    usage,
    stream: false,
  });

  return new Response(JSON.stringify(json ?? {}), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

