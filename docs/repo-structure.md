# Repository structure

This document explains the structure of the **sploink** repository and the purpose of each major folder.

The app is a small monorepo: the main web app lives in `frontend/`, shared server-only code in `backend/`, the Prompt Leverage extension in `extension/`, and telemetry SQL/config in `supabase/`.

---

## Top-level layout

```text
.
├── backend/
├── docs/
├── extension/
├── frontend/
├── supabase/
├── prompt_leverage_mock/
├── CLAUDE.md
├── CONTRIBUTING.md
├── LICENSE
├── README.md
└── .gitignore
```

### `frontend/` – Next.js app

**Purpose:** Main web application for sploink. Hosts:

- the public marketing page (`/`)
- public profile pages (`/[username]`)
- documentation (`/docs`)
- the extension dashboard (`/extension`)
- all HTTP API routes under `/api/*`

**Key subfolders:**

- `frontend/src/app/`  
  - Next.js App Router entry (`layout.tsx`, `page.tsx`).  
  - Routes such as:
    - `src/app/[username]/page.tsx` — profile page for each GitHub username.
    - `src/app/docs/**` — docs index and markdown viewer.
    - `src/app/extension/page.tsx` — telemetry dashboard + token minting for the extension.
    - `src/app/signal-hub/**` — community signal hub experience.
    - `src/app/admin/**` — admin-only pages.
    - `src/app/api/**/route.ts` — all HTTP endpoints (score, leads, snapshot, GitHub selection, telemetry, LLM gateway, etc.).

- `frontend/src/lib/`  
  - Server-side helpers and internal services:
    - `db.ts` — Prisma client + database URL resolution.
    - `auth.ts` (imported as `@/auth`) — NextAuth configuration.
    - `ai.ts` — AI analysis interface (wraps an OpenAI-compatible client).
    - `githubSnapshot.ts` / `snapshotStore.ts` — snapshot pipeline interfaces (frontend-side wrappers calling into backend logic).
    - `archetype.ts`, `cognitiveInfra.ts`, `signals/*` — internal decision/visualization engines used by the UI.  
      These modules implement proprietary logic; treat them as black boxes from a documentation standpoint.

- `frontend/src/components/`  
  - Reusable UI components (profile sections, charts, docs shell, admin UIs, etc.).

- `frontend/prisma/`  
  - `schema.prisma` — authoritative database schema for the main app.
  - `migrations/**` — Prisma migration history and `migration_lock.toml`.

- `frontend/scripts/`  
  - Utility scripts such as `seed-dummy-users.js` for local development.

- `frontend/next.config.ts`  
  - Next.js configuration, including:
    - `externalDir: true` to allow importing from `backend/`.
    - Loading of the root `.env` file in development.

### `backend/` – shared server-only modules

**Purpose:** Shared computation and data pipeline modules that run on the server only and are imported by Next.js API routes.

**Key files:**

- `backend/src/lib/githubSnapshot.ts`  
  - Interfaces with the GitHub API to collect repository metadata and activity.  
  - Computes an internal snapshot and sub-score representation used by sploink’s features.  
  - The internal weighting and heuristics here are proprietary; treat this as an input/output boundary.

- `backend/src/lib/snapshotStore.ts`  
  - Filesystem-backed storage for historical snapshots under a `.data/` folder.  
  - Provides functions to append and read snapshots by GitHub login.

- `backend/src/lib/snapshotTypes.ts`  
  - Type definitions for snapshots and sub-score structures shared between frontend and backend code.

- `backend/src/lib/convergence/**`  
  - Internal state and type definitions for convergence-related signals used by the extension and telemetry dashboards.  
  - This logic powers some of the visualizations and detectors but is not exposed directly as a public API.

- `backend/src/lib/github_rich_profile_metrics_v1.1.js`  
  - Standalone GitHub ingestion/metrics script that uses Octokit and GraphQL.  
  - Reads configuration from the environment (see `configuration.md`) and writes enriched metrics for internal use.

There is no separate `backend` server process; these modules are loaded by Next.js API routes thanks to `externalDir: true`.

### `extension/` – Prompt Leverage extension

**Purpose:** VS Code/Cursor extension that sends telemetry events to the sploink server, enabling detailed session-level analytics.

**Key files:**

- `extension/package.json` — Extension manifest and build scripts:
  - `npm run compile` — builds the extension (including a webview bundle).
  - `npm run watch` — incremental build for development.
  - `npm run package` — packages the extension for distribution.
- `extension/README.md` — Developer instructions for running and connecting the extension.
- `extension/src/**` — Core extension implementation (entrypoint, panel views, telemetry client).
- `extension/scripts/build-webview.mjs` — Builds the React-based webview UI used inside the panel.
- `extension/extension_sandbox/**` — A collection of smoke tests and experimental scenarios for the extension, not part of the core product.

At runtime, the extension sends events to the app’s `/api/telemetry/events` endpoint using a bearer token generated from `/extension` in the web app.

### `docs/` – Markdown documentation

**Purpose:** Human-readable documentation that is rendered by the in-app `/docs` routes.

Key files:

- `index.md` — Docs home and navigation (“I want to…” index).
- `getting-started.md` — End-to-end local setup for sploink.
- `configuration.md` — Environment variables and config files.
- `repo-structure.md` — This file.
- `frontend.md`, `backend.md`, `database.md`, `deployment.md`, `contributing.md`, `troubleshooting.md` — Additional detailed guides.
- `introduction.md`, `quickstart.md`, `usage.md`, `api-reference.md`, `llm-gateway.md` — Original docs, still rendered via `/docs/*`.
- `README.md` — Table of contents style index.

The docs loader lives in `frontend/src/lib/docs.ts`.

### `supabase/` – telemetry database (optional)

**Purpose:** Defines a Supabase project for running telemetry tables (and related infrastructure) locally via the Supabase CLI.

Contents:

- `config.toml` — Supabase project configuration (ports, services, seed behavior).
- `migrations/20260224220000_init_devpulse.sql` — SQL schema for users, profiles, scores, and extension telemetry tables.
- `seed.sql` — Seed data for local testing.
- `.gitignore` — Ignores local Supabase state.

The main app does **not** depend on a Supabase deployment in production; this folder is primarily for extension telemetry experiments and local development.

### `prompt_leverage_mock/`

UI prototype and design assets for the Prompt Leverage panel (HTML/CSS/React mocks). This directory is not required to run sploink; treat it as design reference only.

### Other root files

- `CLAUDE.md` — Internal engineering and product notes for the sploink team.
- `CONTRIBUTING.md` — Contribution guidelines and development workflow.
- `LICENSE` — Project license.
- `.gitignore` — Ignores dependencies, build artifacts, `.env*`, and extension build outputs.

---

## Ownership and boundaries

- The **public interface surface** of sploink is:
  - HTTP APIs in `frontend/src/app/api/**`
  - the Next.js pages in `frontend/src/app/**`
  - the Prompt Leverage extension in `extension/`
  - the database schema in `frontend/prisma/schema.prisma`
- Folders such as `backend/src/lib/**`, `frontend/src/lib/**`, and parts of `supabase/` contain **internal decision engines and scoring logic**. These should be treated as implementation details; new features should consume their exported functions and types rather than re-implementing or documenting their internals.

