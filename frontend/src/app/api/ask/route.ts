import crypto from "node:crypto";

import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

import { supabaseAdmin } from "@/lib/supabaseAdmin";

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

type AskMessage = { role: "user" | "assistant"; content: string };

type AskBody = {
  prompt?: unknown;
  messages?: unknown;
  globalIntent?: unknown;
  localIntent?: unknown;
};

function systemPrompt(intents: { global: string | null; local: string | null }) {
  const parts: string[] = [
    "You are a concise, high-agency coding assistant embedded in an IDE.",
    "Ask clarifying questions only when necessary; otherwise propose a concrete next step.",
  ];
  if (intents.global) parts.push(`Global intent: ${intents.global}`);
  if (intents.local) parts.push(`Local intent: ${intents.local}`);
  return parts.join("\n");
}

async function callOpenAI(opts: { messages: AskMessage[]; intents: { global: string | null; local: string | null } }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  const model = process.env.OPENAI_MODEL ?? "gpt-4o";
  const openai = new OpenAI({ apiKey });
  const res = await openai.chat.completions.create({
    model,
    temperature: 0.4,
    max_tokens: 900,
    messages: [{ role: "system", content: systemPrompt(opts.intents) }, ...opts.messages],
  });
  const text = res.choices[0]?.message?.content ?? "";
  return { text, model, provider: "openai" as const };
}

async function callAnthropic(opts: { messages: AskMessage[]; intents: { global: string | null; local: string | null } }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";
  const anthropic = new Anthropic({ apiKey });
  const res = await anthropic.messages.create({
    model,
    max_tokens: 900,
    temperature: 0.4,
    system: systemPrompt(opts.intents),
    messages: opts.messages.map((m) => ({ role: m.role, content: m.content })),
  });
  const text =
    res.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
  return { text, model, provider: "anthropic" as const };
}

export async function POST(req: Request) {
  const token = getBearerToken(req);
  if (!token) return new Response("Unauthorized", { status: 401 });

  const tokenHash = sha256Hex(token);
  const { data: tokRow, error: tokErr } = await supabaseAdmin
    .from("intent_extension_tokens")
    .select("user_id")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (tokErr || !tokRow?.user_id) return new Response("Unauthorized", { status: 401 });

  // Best-effort: touch last_used_at.
  try {
    await supabaseAdmin
      .from("intent_extension_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("token_hash", tokenHash);
  } catch {
    // ignore
  }

  const body = (await req.json().catch(() => ({}))) as AskBody;
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  const globalIntent = typeof body.globalIntent === "string" ? body.globalIntent.trim().slice(0, 800) : null;
  const localIntent = typeof body.localIntent === "string" ? body.localIntent.trim().slice(0, 800) : null;

  let messages: AskMessage[] = [];
  if (Array.isArray(body.messages)) {
    messages = (body.messages as any[])
      .map((m) => {
        const role = m?.role === "assistant" ? "assistant" : m?.role === "user" ? "user" : null;
        const content = typeof m?.content === "string" ? m.content : null;
        return role && content ? ({ role, content } satisfies AskMessage) : null;
      })
      .filter(Boolean) as AskMessage[];
  }

  if (messages.length === 0) {
    if (!prompt) return new Response("Missing prompt", { status: 400 });
    messages = [{ role: "user", content: prompt }];
  }

  // Keep context bounded.
  messages = messages.slice(-12).map((m) => ({ ...m, content: m.content.slice(0, 8000) }));

  const provider = (process.env.AI_PROVIDER ?? "openai").toLowerCase();
  const t0 = Date.now();
  try {
    const result =
      provider === "anthropic"
        ? await callAnthropic({ messages, intents: { global: globalIntent, local: localIntent } })
        : await callOpenAI({ messages, intents: { global: globalIntent, local: localIntent } });

    const latencyMs = Date.now() - t0;
    return Response.json({
      ok: true,
      reply: result.text,
      provider: result.provider,
      model: result.model,
      latencyMs,
    });
  } catch (e) {
    const latencyMs = Date.now() - t0;
    const msg = e instanceof Error ? e.message : "Failed to generate reply";
    return new Response(JSON.stringify({ ok: false, error: msg, latencyMs }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

