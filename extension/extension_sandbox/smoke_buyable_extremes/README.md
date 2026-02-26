## Smoke: Buyable extremes (tiny ↔ huge diffs)

This sandbox is meant to make Momentum/Leverage movement *obvious* and *explainable* by producing:

- **tiny_touch**: near-zero churn (seed only)
- **localized_microburst**: many small localized edits in < 1.6s (single step, higher churn)
- **diffuse_rewrite**: full-blob rewrite (low locality)
- **multifile_burst**: 3–8 files touched inside the debounce window (high breadth)
- **create_delete_storm**: create/delete churn (exercises background create/delete accounting)

Targets: files under `targets/`.

### Run

From repo root:

```bash
npm -C extension/extension_sandbox/smoke_buyable_extremes run clean
npm -C extension/extension_sandbox/smoke_buyable_extremes run stream:bg
```

In the Extension Dev Host:
- **Developer: Reload Window**
- Ensure **Background tracking = Enabled**
- Open **Prompt Leverage**

