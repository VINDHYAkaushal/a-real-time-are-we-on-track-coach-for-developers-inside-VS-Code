## Prompt Leverage — Smoke Project (Realtime Stress)

This project is designed to stress **real-time responsiveness**:
- A never-ending watcher task (like a dev server / tsc watch)
- Periodic background on-disk edits (to test opt-in background tracking)
- Panel should move without spamming; website should keep updating via long-poll + snapshot cadence

### Setup

```bash
cd extension/extension_sandbox/smoke_realtime
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_realtime`

### VS Code Tasks

Terminal → Run Task…
- **SmokeRealtime: dev (watch)** — long-running (`tsc --watch`)
- **SmokeRealtime: validate** — fast `tsc --noEmit`
- **SmokeRealtime: test (pass)** — exits 0 (acceptance)
- **SmokeRealtime: bg loop (disk edits)** — rewrites `src/bg_target.ts` every ~6.5s for ~60s

### Protocol (recommended)

1) Start **SmokeRealtime: dev (watch)** and leave it running.
2) Enable **Background tracking** in the panel (Progress tab).
3) Close `src/bg_target.ts` if it’s open, then run **SmokeRealtime: bg loop (disk edits)**.
   - Expect: panel ticks periodically; website points keep arriving.
4) While the loop runs, open `src/work.ts` and ask the agent to generate code (churn).
   - Expect: no spam; still live movement.
5) Run **SmokeRealtime: validate** once.
   - Expect: immediate website update and a confidence bump if clean.

