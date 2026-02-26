## Smoke project: Checkpoint loop

This sandbox is a deterministic “why would I buy this?” harness.

It forces the panel to experience:

- **Clean churn** (Momentum should vary, CTA should usually stay **keep coding**)
- **Dirty drift** (introduce a TS error; CTA should flip toward **checkpoint now**)
- **Fix + checkpoint** (remove the error, then run typecheck/test to become **confirmed**)

### Tasks (recommended)

Run via VS Code Tasks:

- **SmokeCheckpoint: stream (clean)**: agent-like edits (clean, varying churn)
- **SmokeCheckpoint: break (introduce TS error)**: makes `typecheck` fail
- **SmokeCheckpoint: fix (remove TS error)**: restores clean state
- **SmokeCheckpoint: typecheck**: confirmed checkpoint
- **SmokeCheckpoint: test (pass)**: confirmed (tests) checkpoint
- **SmokeCheckpoint: idle (wait 10s)**: lets the header fall into `idle`

### Quick protocol

1. Run **SmokeCheckpoint: stream (clean)** → you should see Momentum bars vary.
2. Run **SmokeCheckpoint: break** → watch errors appear and CTA push **checkpoint now**.
3. Run **SmokeCheckpoint: fix** → return to clean.
4. Run **SmokeCheckpoint: typecheck** then **test (pass)** → evidence becomes confirmed.

