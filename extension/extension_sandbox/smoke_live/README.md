## Prompt Leverage — Smoke Project (Live / Product Feel)

This project is designed to test **product feel**:
- Does the panel move **live** while an agent streams edits (without spamming)?
- Do website points update **immediately** after validations?
- Does "validated & clean" keep convergence **high** while building?

### Setup

```bash
cd extension/extension_sandbox/smoke_live
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_live`

### VS Code Tasks

Terminal → Run Task…
- **SmokeLive: dev (watch)** — long-running (`tsc --watch`)
- **SmokeLive: validate** — fast `tsc --noEmit`
- **SmokeLive: test (pass)** — exits 0 (tests green acceptance signal)

### Quick protocol (recommended)

1) Start **SmokeLive: dev (watch)** and leave it running.
2) Open `src/live.ts`.
3) Ask the agent to generate a few large helpers in `src/live.ts` (big churn).
   - Expect: leverage trend ticks occasionally (idle + burst), not per keystroke.
4) Run **SmokeLive: validate**.
   - Expect: website chart updates right away (long-poll + immediate snapshot flush).
5) Run **SmokeLive: test (pass)**.
   - Expect: confidence floor bumps (tests green).

