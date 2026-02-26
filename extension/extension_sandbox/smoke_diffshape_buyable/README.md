## Smoke: Diff-shape "buyable" Momentum variance

This sandbox generates disk edits designed to make Momentum variance *explainable*:

- **Localized edits** vs **diffuse rewrites** (locality swings)
- **Single-file** vs **multi-file** bursts (files-touched swings)

It targets the extension's **background watcher** (`reason = "fs_changed"`). Make sure
**Background tracking is enabled** in the Prompt Leverage panel.

### Run

From repo root:

```bash
npm -C extension/extension_sandbox/smoke_diffshape_buyable run clean
npm -C extension/extension_sandbox/smoke_diffshape_buyable run stream:bg
```

Then in the Extension Dev Host:

- Run **Developer: Reload Window**
- Open **Prompt Leverage**
- Ensure **Background tracking = Enabled**

You should see Momentum bars change more aggressively, especially on the `multifile_*`
and `diffuse_rewrite` phases.

### What it edits

Writes files under `targets/`:

- `targets/a.ts`
- `targets/b.ts`
- `targets/c.ts`
- `targets/d.ts`
- `targets/e.ts`

### Debug

```bash
npm -C extension/extension_sandbox/smoke_diffshape_buyable run show
```

