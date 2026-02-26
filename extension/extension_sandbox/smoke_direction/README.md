# Smoke project: Direction indicator + compact panel

This sandbox is designed to make the Prompt Leverage panel visibly move through:
- **Diverging**: introduce TS errors + diffuse churn
- **Plateauing**: tiny clean edits (low signal)
- **Converging**: fix errors + run typecheck (fresh validation)

## Setup

```bash
npm install
```

## VS Code tasks

Run these from the **Task Runner** (Cmd/Ctrl+Shift+P → “Tasks: Run Task”):
- **SmokeDirection: diverge** (break types + churn)
- **SmokeDirection: plateau** (small clean touches)
- **SmokeDirection: converge** (fix + typecheck)
- **SmokeDirection: stream** (cycle: diverge → plateau → converge)

## Notes

- The extension’s Direction pill is derived from the **recent slope** of Convergence (`pConverging`) snapshots.
- “Converge” works best right after “diverge”, because it removes diagnostics and runs `tsc` to create fresh validation evidence.

