## Prompt Leverage — Smoke Project (Analyze / Repeatable)

This project is designed to test **repeatable updates** while you edit in `extension_sandbox/`:
- Panel trend moves as you make edits (idle + burst steps)
- Website chart receives new points while you work (rate-limited snapshots + long-poll)
- Optional: background tracking can pick up on-disk edits (opt-in)

### Setup

```bash
cd extension/extension_sandbox/smoke_analyze
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_analyze`

### VS Code Tasks

Terminal → Run Task…
- **SmokeAnalyze: validate** — `tsc --noEmit` (fast, ends)
- **SmokeAnalyze: test (pass)** — exits 0 (acceptance)
- **SmokeAnalyze: bg edit (deterministic)** — rewrites `src/bg_target.ts`

### Quick protocol (60–90s)

1) Open `src/work.ts` and ask the agent to generate a big helper or refactor (big churn).
   - Expect: leverage trend ticks occasionally (not per keystroke).
2) Run **SmokeAnalyze: validate**.
   - Expect: website chart updates right away.
3) (Optional) Enable **Background tracking** in the panel (Statistics tab).
4) Close `src/bg_target.ts` if it’s open, then run **SmokeAnalyze: bg edit (deterministic)**.
   - Expect: panel/website tick even though the edit came from a task writing to disk.

