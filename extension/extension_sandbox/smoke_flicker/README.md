## Prompt Leverage — Smoke Project (Diagnostics Flicker)

This project tests one thing:
**When diagnostics flicker (error on/off), do the panel + website update sanely?**

It rewrites `src/flicker.ts` every ~2s for ~30s, alternating between clean and a TS error.

### Setup

```bash
cd extension/extension_sandbox/smoke_flicker
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_flicker`

### VS Code Tasks

Terminal → Run Task…
- **SmokeFlicker: diagnostics flicker** — toggles a TS error on/off
- **SmokeFlicker: validate** — `tsc --noEmit` (should fail if flicker ends on error)
- **SmokeFlicker: test (pass)** — exits 0

### Protocol (recommended)

1) Open the panel + website chart.
2) Run **SmokeFlicker: diagnostics flicker**.
   - Expect: panel steps tick, but not spammy.
   - Expect: website points keep arriving (rate-limited snapshots).
3) After it finishes, run **SmokeFlicker: validate**.

