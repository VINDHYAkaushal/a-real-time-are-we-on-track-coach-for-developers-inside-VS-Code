## Prompt Leverage — Smoke Project (Agent Execution Stream)

This project is designed to test one thing:
**Do the panel + website register continuous “agent execution” edits in real time?**

It simulates an agent by rewriting `src/stream_target.ts` every ~2 seconds for ~30 seconds.

### Setup

```bash
cd extension/extension_sandbox/smoke_agent_exec
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_agent_exec`

### VS Code Tasks

Terminal → Run Task…
- **SmokeAgentExec: stream edits (disk)** — rewrites a TS file repeatedly (agent stream simulation)
- **SmokeAgentExec: validate** — fast `tsc --noEmit`
- **SmokeAgentExec: test (pass)** — exits 0

### Protocol (recommended)

1) Open the Prompt Leverage panel.
2) Enable **Background tracking** (Progress tab).
3) Run **SmokeAgentExec: stream edits (disk)**.
   - Expect: panel leverage trend ticks periodically during the stream.
   - Expect: website chart receives new points during the stream (rate-limited snapshots).
4) Run **SmokeAgentExec: validate** once.
   - Expect: immediate website update at task end.

