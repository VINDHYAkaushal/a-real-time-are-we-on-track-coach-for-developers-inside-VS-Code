export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    {
      ok: true,
      name: "DevPulse LLM Gateway",
      compatible: "OpenAI v1",
      endpoints: {
        models: "/api/llm/v1/models",
        chat_completions: "/api/llm/v1/chat/completions",
      },
      note: "Configure Cursor with Base URL = http://localhost:3000/api/llm and API Key = your DevPulse telemetry token.",
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}

