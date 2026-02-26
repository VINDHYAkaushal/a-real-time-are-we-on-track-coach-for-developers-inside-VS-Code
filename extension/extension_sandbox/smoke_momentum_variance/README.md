## Smoke: Momentum variance (background + churn balance)

This sandbox is built to force **visible Momentum variance** by generating file changes with:

- **Variable churn** per tick (small/medium/large edits)
- **Insert/delete balance swings** (append, delete tail, replace middle)

It targets the extension's background watcher path (`reason = "fs_changed"`). Make sure
**Prompt Leverage background tracking is enabled** in the panel.

### Usage

From repo root:

```bash
npm -C extension/extension_sandbox/smoke_momentum_variance run clean
npm -C extension/extension_sandbox/smoke_momentum_variance run stream:bg
```

Then, in the Extension Dev Host window:

- Run **Developer: Reload Window**
- Open **Prompt Leverage** panel
- Ensure **Background tracking = Enabled**

You should see the Momentum spark bars vary as `target.ts` is edited on disk.

### Files

- `target.ts`: the file modified on disk
- `src/stream-bg.mjs`: generator that edits `target.ts` in varied ways
- `src/clean.mjs`: resets `target.ts`
- `src/show.mjs`: prints current file size + last few lines (quick debug)

