## Prompt Leverage — Smoke Project

This tiny project exists solely to generate reliable signals for the Prompt Leverage extension:
- TypeScript diagnostics (errors/warnings)
- Editor churn (typing / bulk edits)
- Task-finished events (typecheck/build/test)
- Acceptance events (tests green)

### Setup

From repo root:

```bash
cd extension/extension_sandbox/smoke
npm install
```

Then **File → Open Folder…** and open `extension/extension_sandbox/smoke` so the `.vscode/tasks.json` tasks show up.

### What to run (VS Code Tasks)

Run **Terminal → Run Task…** and pick:
- **Smoke: typecheck** (starts failing until you fix `src/broken.ts`)
- **Smoke: test (pass)** (always exits 0)
- **Smoke: test (fail)** (always exits 1)
- **Smoke: build** (emits `dist/`)

### Quick protocol

1) Open `src/broken.ts` and observe TypeScript errors.
2) Run **Smoke: typecheck** (should fail).
3) Fix the error in `src/broken.ts`, run **Smoke: typecheck** again (should pass).
4) Run **Smoke: test (pass)** to generate a **tests_green** acceptance event.
5) Make a git commit (optional) to generate a stable “commit” moment for snapshots.

