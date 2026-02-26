## Smoke project: Phase + Evidence

This sandbox is designed to make the Prompt Leverage panel feel “buyable” by letting you watch two axes update live:

- **Work phase**: `executing` → `idle` → `checkpointing`
- **Evidence level**: `provisional` → `confirmed` → `confirmed (tests)`

### Setup

- Open this folder in the Extension Dev Host (or as your workspace).
- In the Prompt Leverage panel, **enable Background tracking** if you want disk edits (scripts) to count.

### Tasks (recommended)

Use VS Code Tasks:

- **SmokePhase: stream (agent)**: generates deterministic file churn for ~30s (good for “executing”)
- **SmokePhase: typecheck**: fast checkpoint (should show `checkpointing` briefly, then evidence becomes `confirmed`)
- **SmokePhase: test (pass)**: stronger checkpoint (evidence becomes `confirmed (tests)`)

### Quick “feel test” protocol

1. Run **SmokePhase: stream (agent)**.
   - Expected header: **`executing · provisional`** (and bars keep moving).
2. Stop the stream and wait ~8–10s with no edits.
   - Expected header: **`idle · provisional`**.
3. Run **SmokePhase: typecheck**.
   - Expected header briefly: **`checkpointing · confirmed`**.
4. Run **SmokePhase: test (pass)**.
   - Expected evidence: **`confirmed (tests)`**.

