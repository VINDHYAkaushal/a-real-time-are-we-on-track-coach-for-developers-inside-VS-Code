## Prompt Leverage — Smoke Project (Clean / Greenfield)

This project is designed to test the **greenfield** case:
- Lots of churn / code generation
- **No diagnostics** (0 errors, 0 warnings)
- Frequent task runs that finish successfully

Expected behavior:
- Panel **Leverage Trend** should stay **neutral/on-track**, not pinned low due to a repeating clean signature.
- During large agent edits, the trend should “tick” occasionally (idle + burst stepping), but not spam.
- Website graph points should update quickly **after tasks finish** (build/typecheck/test).

### Setup

```bash
cd extension/extension_sandbox/smoke_clean
npm install
```

Open this folder in the Extension Development Host:
`extension/extension_sandbox/smoke_clean`

### VS Code Tasks

Terminal → Run Task…
- **SmokeClean: typecheck** (should pass)
- **SmokeClean: build** (should pass; writes `dist/`)
- **SmokeClean: test (pass)** (always exits 0; triggers tests_green)

### Quick protocol

1) Open `src/work.ts`
2) Have the agent generate a few big functions / modules in that file (big churn)
3) Run **SmokeClean: typecheck** and **SmokeClean: build**
4) Run **SmokeClean: test (pass)** for an acceptance moment

