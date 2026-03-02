# Backend (shared server modules)

The `backend/` directory contains **shared server-only modules** that power sploink’s snapshot generation, scoring, and some internal signals.

There is no separate backend server process; these modules are imported directly by Next.js route handlers in `frontend/` via the `externalDir` configuration in `frontend/next.config.ts`.

---

## Overview

Key responsibilities of the backend modules:

- Fetch enriched GitHub data for a user’s selected repositories.
- Compute an internal snapshot and sub-score representation for BuildScore.
- Persist and read snapshots from disk for historical analysis.
- Provide internal signal computations used by the Prompt Leverage extension and telemetry dashboards.

The **exact formulas, thresholds, and heuristics** used by these modules are intentionally treated as proprietary and are not documented here. Instead, this guide focuses on how they are wired into the rest of the system.

---

## Layout

```text
backend/
├── README.md
└── src/
    └── lib/
        ├── convergence/
        │   ├── index.ts
        │   ├── stateReducer.ts
        │   └── types.ts
        ├── githubSnapshot.ts
        ├── github_rich_profile_metrics_v1.1.js
        ├── snapshotStore.ts
        └── snapshotTypes.ts
```

### `backend/README.md`

High-level description of the backend folder:

- clarifies that HTTP endpoints live in the Next.js app
- notes that “heavyweight server-only logic” (snapshot generation + persistence) lives here

---

## Core modules

### Snapshot types – `snapshotTypes.ts`

Defines TypeScript types shared between frontend and backend code for:

- snapshot payloads
- sub-score structures
- any additional metadata needed by the UI and analysis layers

These types are consumed by:

- `backend/src/lib/githubSnapshot.ts`
- `backend/src/lib/snapshotStore.ts`
- various frontend helpers (via TypeScript imports)

### GitHub snapshot pipeline – `githubSnapshot.ts`

This module:

- Talks to the GitHub REST API (and possibly other endpoints) using standard HTTP fetch.
- Collects repository metadata and recent activity for selected repositories.
- Produces a **snapshot** and **sub-score** payload matching the types in `snapshotTypes.ts`.

A typical usage pattern is:

- A frontend API route (e.g. `frontend/src/app/api/snapshot/generate/route.ts`) calls a function such as `generateSnapshotFromSelection(...)` exported from this module.
- Inputs include:
  - `githubLogin`
  - an OAuth access token from the NextAuth session
  - a list of repo full names (e.g. `["owner/repo"]`)
- Outputs include:
  - a snapshot object (including BuildScore and sub-scores)
  - raw GitHub data used later by AI analysis and dashboards

The internal details of how scores are computed from this data are intentionally not documented; treat this module as a black-box “GitHub → snapshot + scores” transformer.

### Snapshot store – `snapshotStore.ts`

This module provides filesystem-backed persistence for snapshots:

- Stores snapshots per-user under a `.data/snapshots/{login}/` directory relative to the process working directory.
- Exposes:
  - `appendSnapshot(snapshot)` — appends a snapshot to the user’s history file.
  - `readSnapshotHistory(login, take?)` — reads the most recent N snapshots.
  - `readLatestSnapshot(login)` — convenience wrapper to fetch just the most recent snapshot.

On the frontend side, helpers in `frontend/src/lib/snapshotStore.ts` connect this file-based history with Prisma and the AI analysis store.

---

## Convergence and internal signals – `convergence/**`

The `convergence` subfolder contains internal types and reducers that are used to derive higher-level “convergence” signals from raw telemetry and other inputs.

These signals:

- influence parts of the extension UI and dashboards
- may contribute to internal decision engines and visualizations

However:

- The math and thresholds in these modules are **not** part of the public interface.
- When extending the system, use their exported functions and types rather than duplicating or documenting their internal behavior.

---

## GitHub rich metrics script – `github_rich_profile_metrics_v1.1.js`

This file is a standalone Node.js script used to experiment with enriched GitHub metrics.

Characteristics:

- Uses Octokit and the GitHub GraphQL API.
- Reads configuration from environment variables (see [`configuration.md`](configuration.md) → “GitHub ingestion script”).
- Applies various sampling limits and heuristics to keep API usage under control.
- Writes a richer metrics payload that can be fed into sploink’s internal pipelines.

This script is **optional** and is not required to run the normal web app. It is primarily useful for:

- offline experimentation with new metrics
- debugging ingestion behavior outside of Next.js

---

## How frontend code uses `backend/`

Because `frontend/next.config.ts` sets `experimental.externalDir = true`, code in `frontend/` can import from `backend/` as if it were part of the same project.

For example (simplified):

- `frontend/src/app/api/snapshot/generate/route.ts`:
  - fetches recent repos from the GitHub API using the logged-in user’s access token
  - calls `generateSnapshotFromSelection(...)` from `backend/src/lib/githubSnapshot.ts`
  - persists the snapshot using `saveSnapshot(...)` and stores AI analysis via `frontend/src/lib/ai.ts`

This separation keeps heavy snapshot/scoring logic out of the Next.js `src/app` tree while preserving a single deployable app.

---

## Troubleshooting and extension points

- If **snapshot generation** fails with a GitHub API error:
  - Check that the user has granted the `repo` scope to the GitHub OAuth app.
  - Verify that the GitHub access token is present in the NextAuth session.

- If **snapshot history** appears empty:
  - Ensure that `backend/src/lib/snapshotStore.ts` has write access to the process working directory.
  - For deployment environments with read-only filesystems, consider redirecting the `.data` directory to a writable volume or adapting the store to use your database instead.

- When adding new features that depend on BuildScore or snapshots:
  - Reuse existing snapshot and sub-score types from `snapshotTypes.ts`.
  - Keep any new heuristics inside `backend/src/lib/**` (or `frontend/src/lib/**`) and export only stable functions/types.

For API-level documentation that depends on these modules (e.g. `/api/snapshot/*`), see [`api-reference.md`](api-reference.md).

