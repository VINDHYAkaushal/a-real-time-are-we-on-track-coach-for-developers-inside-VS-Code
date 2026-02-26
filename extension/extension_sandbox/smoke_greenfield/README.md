# Smoke project: clean greenfield scaffolding

This sandbox is designed to simulate "building a real system" while staying diagnostics-clean:

- scaffold a small multi-file service (config/util/db/domain/routes/server)
- iterate with focused clean edits
- run `typecheck` to produce validation evidence
- optionally inject diffuse churn or a TS error (then fix it)

## Setup

```bash
npm install
```

## VS Code tasks

Run these from the **Task Runner**:

- **SmokeGreenfield: scaffold**
- **SmokeGreenfield: iterate**
- **SmokeGreenfield: refactor**
- **SmokeGreenfield: typecheck**
- **SmokeGreenfield: diffuse**
- **SmokeGreenfield: break** / **SmokeGreenfield: fix**
- **SmokeGreenfield: stream**

