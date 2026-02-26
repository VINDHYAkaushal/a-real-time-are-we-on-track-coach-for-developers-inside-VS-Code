## Calculator (sandbox)

Tiny calculator app used as a test repo for the Prompt Leverage extension.

### Run

- Open `index.html` in a browser, or
- from this folder: `python3 -m http.server 5173` then visit `http://localhost:5173`

### Smoke project (recommended for extension testing)

See `smoke/README.md` for a small TypeScript + Tasks harness that generates deterministic signals
(typecheck fail→pass, test pass/fail, build) for the extension and the dashboard graph.

### Smoke project (clean / greenfield)

See `smoke_clean/README.md` for a harness that stays **diagnostics-clean** while you generate lots of code,
to validate the leverage trend doesn’t get pinned low just because the clean signature repeats.

### Smoke project (live / product feel)

See `smoke_live/README.md` for a watcher-style harness that tests whether the leverage trend feels live
while an agent streams edits, and whether website points update immediately after validations.

