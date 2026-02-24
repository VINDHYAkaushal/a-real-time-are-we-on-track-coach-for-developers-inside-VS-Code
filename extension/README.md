# Prompt Leverage (VS Code / Cursor Extension)

Telemetry-only "optimizer layer" for AI-assisted coding sessions.

## Dev setup

```bash
cd extension
npm install
npm run compile
```

Then run the extension:

- Open `extension/` in VS Code (or Cursor)
- Press **F5** (Extension Development Host)

## Connect to DevPulse server

1. Start the web app (in another terminal):

```bash
cd frontend
npm run dev
```

2. Sign in, then open `http://localhost:3000/extension` to generate a token.
3. In the editor, run: **Prompt Leverage: Set Telemetry Token** and paste it.

## Notes

- The server expects the Supabase tables from `supabase/migrations/20260224000000_intent_telemetry.sql`.
- This MVP captures diagnostics + git diff churn + file activity + task completions and uploads them to `/api/telemetry/events`.

