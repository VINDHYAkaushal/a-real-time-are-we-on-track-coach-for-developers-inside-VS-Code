# Smoke project: "Build a real system" signal

This sandbox is designed to look like real greenfield work:
- scaffold a multi-file "service" (routes, db, config, server)
- iterate with focused, clean edits
- optionally create a diffuse churn burst or a TS error
- run `typecheck` to produce validation evidence

The goal is to exercise **Convergence** as "system-building trajectory".

## Setup

```bash
npm install
```

## VS Code tasks

Run these from Task Runner:
- **SmokeSystem: scaffold** (create a mini service skeleton)
- **SmokeSystem: iterate** (focused clean iteration)
- **SmokeSystem: typecheck** (validation evidence)
- **SmokeSystem: diffuse** (touch many files; should hurt direction)
- **SmokeSystem: break** / **SmokeSystem: fix** (toggle a TS error)
- **SmokeSystem: stream** (cycles scaffold → iterate → typecheck, with occasional noise)

