# LLM Gateway (Cursor)

DevPulse can act as a **transparent OpenAI-compatible gateway** so you can measure **token usage + estimated cost** without changing how Cursor displays model output.

## What this does (B2)

- Cursor still receives the full LLM response (normal UX).
- DevPulse proxies the request to the upstream provider and logs **usage only** into telemetry:
  - `prompt_tokens`
  - `completion_tokens`
  - `total_tokens`

No prompt/response text is stored by default.

## Setup (local)

### 1) Start the web app

Run your Next dev server (default: `http://localhost:3000`).

### 2) Configure Cursor to use the gateway

In Cursor settings for OpenAI-compatible providers:

- **Base URL**: `http://localhost:3000/api/llm`
- **API Key**: use your DevPulse telemetry token (minted on `/extension`)

Cursor should hit:
- `GET /api/llm/v1/models`
- `POST /api/llm/v1/chat/completions`

### 3) Ensure an upstream provider is configured server-side

DevPulse needs an upstream key:

```bash
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o # optional
OPENAI_BASE_URL=https://api.openai.com # optional
```

### 4) Optional: show cost ($) on the dashboard

Set a price per 1k tokens:

```bash
AI_TOKEN_PRICE_PER_1K_USD=0.002
```

## Telemetry generated

Gateway requests emit:

- `LLM_USAGE` events (in `intent_events.payload`)

These events are attached to your **most recent** `intent_session` so the `/extension` dashboard can show session-level usage.

## Notes / limitations

- Streaming is proxied through; the gateway requests `include_usage` when streaming so usage is available in the final chunk when supported.
- If a client/provider does not include usage, the gateway can only log null usage (dashboard will show `—`).

