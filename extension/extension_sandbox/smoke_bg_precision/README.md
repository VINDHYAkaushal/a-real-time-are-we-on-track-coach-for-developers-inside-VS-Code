## Smoke project: Background precision + Momentum variance

This sandbox is built to prove two things at once:

- **Momentum varies** during agent-like edit streams (not flat bars).
- **Background tracking** counts disk edits reliably (open + closed files), without double-counting.

### Setup

1. Open this folder as the workspace in your Extension Dev Host.
2. In the Prompt Leverage panel, set **Background tracking = Enable**.

### Tasks

- **SmokeBgPrecision: stream (editor)**: writes changing chunks into `src/open_target.ts`
- **SmokeBgPrecision: bg-loop (disk edits)**: writes changing chunks into `src/closed_target.ts`
- **SmokeBgPrecision: typecheck**: checkpoint (confirmed)
- **SmokeBgPrecision: test (pass)**: checkpoint (tests green)

### Quick protocol

1. Open `src/open_target.ts` in the editor (keep it focused).
2. Run **SmokeBgPrecision: stream (editor)**.
   - Expect Momentum bars to **vary**.
3. Run **SmokeBgPrecision: bg-loop (disk edits)**.
   - Expect Momentum to keep moving even though edits are from disk.
4. Run **typecheck** then **test (pass)**.

