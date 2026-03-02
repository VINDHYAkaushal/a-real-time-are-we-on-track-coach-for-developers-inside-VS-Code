# Frontend (Next.js app)

The `frontend/` directory contains the main **sploink** web application: all pages, API routes, and the Prisma-backed data layer.

This guide explains how it is structured, how it fetches data, and how to run and troubleshoot it.

---

## Overview

- **Framework**: Next.js 15 (App Router) with React 19
- **Entry point**: `frontend/src/app/layout.tsx` and `frontend/src/app/page.tsx`
- **Database**: PostgreSQL via Prisma (`frontend/prisma/schema.prisma`)
- **Auth**: NextAuth.js with GitHub provider (`frontend/src/auth.ts`)
- **APIs**: Implemented as route handlers under `frontend/src/app/api/**/route.ts`
- **Docs**: Rendered via `/docs` using markdown files from the root `docs/` directory

The app is configured to import shared server-only logic from `backend/` using the `externalDir` flag in `frontend/next.config.ts`.

---

## Routes and pages

Key routes are implemented under `frontend/src/app/`:

- **Home (`/`)**
  - File: `src/app/page.tsx`
  - Purpose: Marketing-style landing page showing what sploink does, with sample visuals and CTAs.

- **Profile pages (`/[username]`)**
  - File: `src/app/[username]/page.tsx`
  - Purpose: Public profile for each GitHub login.  
    Displays:
    - identity (avatar, name, username)
    - BuildScore and sub-score breakdown
    - contribution heatmap
    - AI analysis (when available)
    - additional visuals derived from internal signals
  - Data comes from snapshot history (`readLatestSnapshot`) and AI analysis (`readAIAnalysis`) in `frontend/src/lib/snapshotStore.ts`.

- **Docs (`/docs` and `/docs/[slug]`)**
  - Files:
    - `src/app/docs/page.tsx` — docs index, lists all markdown files in `docs/`.
    - `src/app/docs/[slug]/page.tsx` — renders a specific markdown file.
  - Uses `frontend/src/lib/docs.ts` to:
    - read Markdown from `../docs/*.md`
    - compute a table of contents from `##`/`###` headings
    - show helpful navigation and “view/edit on GitHub” links.

- **Extension dashboard (`/extension`)**
  - File: `src/app/extension/page.tsx`
  - Purpose: Connects the Prompt Leverage extension to sploink:
    - mints a telemetry token via `/api/telemetry/token`
    - shows recent telemetry and LLM usage
    - highlights data freshness for the logged-in user.

- **Signal Hub (`/signal-hub`)**
  - Files: `src/app/signal-hub/page.tsx` and `src/app/signal-hub/SignalHubClient.tsx`
  - Purpose: UI for community “signal” proposals, voting, and comments.
  - Backed by API routes under `/api/signal-hub/*` and Prisma models defined in `schema.prisma`.

- **Admin (`/admin`)**
  - File: `src/app/admin/page.tsx`
  - Purpose: Admin-only view to manage users, proposals, and comments.
  - Access is controlled via `ADMIN_GITHUB_LOGINS` (see `frontend/src/lib/admin.ts` and `frontend/src/auth.ts`).

- **Gate & auth helpers**
  - `/gate` (`src/app/gate/page.tsx`) and `/api/auth/[...nextauth]/route.ts` provide auth UX and cookie gating, using `authOptions` from `frontend/src/auth.ts`.

---

## API routes

All public and internal HTTP APIs are implemented as Next.js route handlers under `frontend/src/app/api/**/route.ts`.

Highlights (see [`api-reference.md`](api-reference.md) for full details):

- **Score & profile**
  - `GET /api/score/[username]` — public score + sub-score data for any user.
  - `GET /api/og-data/[username]` — metadata for OG/social image rendering.
  - `GET /api/card/[username]` — dynamic SVG card for embedding.

- **Snapshot generation**
  - `GET /api/snapshot/status` — snapshot status for the current user.
  - `POST /api/snapshot/generate` — generate/update snapshot from recent repos.
  - `GET /api/github/repos` — list GitHub repos for the authenticated user.
  - `POST /api/github/selection` — generate snapshot from a specific repo list.

- **Lead capture**
  - `POST /api/leads` — email capture for waitlists or onboarding.

- **Telemetry + extension**
  - `POST /api/telemetry/events` — ingest Prompt Leverage telemetry events.
  - `GET /api/telemetry/token` — mint telemetry access tokens.
  - `GET /api/telemetry/recent` / `dashboard` / `leverage` / `cognitive` / `cognitive/timeseries` — internal dashboards backing `/extension`.

- **LLM gateway**
  - `GET /api/llm/v1/models` — exposes an OpenAI-compatible model list.
  - `POST /api/llm/v1/chat/completions` — proxies chat completions to the upstream provider and logs usage.
  - `ALL /api/llm` — gateway root (see `docs/llm-gateway.md`).

- **Signal Hub + Admin**
  - `/api/signal-hub/proposals`, `/api/signal-hub/proposals/[id]`, `/comments`, `/upvote`
  - `/api/admin/users/*`, `/api/admin/signal-hub/*`

Authentication and authorization are enforced via NextAuth sessions and admin allowlists; the internal checks are encapsulated in helpers (e.g. `frontend/src/lib/admin.ts`, `authOptions` callbacks) rather than documented in detail here.

---

## Data fetching and state

- **Server-side rendering by default**
  - Most pages are server components that fetch data using:
    - Prisma through `frontend/src/lib/db.ts`
    - snapshot helpers (`readLatestSnapshot`, `readAIAnalysis`)
    - NextAuth’s `getServerSession`.

- **Client components where needed**
  - Interactive charts, heatmaps, and dashboards live in client components under `frontend/src/components/**`.

- **No client-side global state for core flows**
  - Session and user identity are taken from the NextAuth session on the server.
  - Snapshot and score data come from the database and snapshot store; there is no parallel client-side cache to keep in sync.

---

## Environment & configuration impact

The frontend is sensitive to several environment variables (see [`configuration.md`](configuration.md) for full tables):

- `NEXTAUTH_URL`, `NEXTAUTH_SECRET` — required for all auth flows.
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` — GitHub OAuth configuration.
- `DATABASE_URL` (or Postgres aliases) — required for Prisma to connect.
- `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` — required for AI analysis and the LLM gateway.
- `ADMIN_GITHUB_LOGINS` — controls who can access `/admin`.
- `DEV_TELEMETRY_BYPASS`, `DEV_TELEMETRY_BYPASS_LOGIN` — optional, enable local-only telemetry testing.

The root `.env` file is loaded by `frontend/next.config.ts` in development, so configuration shared across `frontend/` and `backend/` should live there.

---

## Commands

From `frontend/`:

| Command | Description |
|--------|-------------|
| `npm run dev` | Start the Next.js dev server. |
| `npm run build` | Build the app for production. |
| `npm run start` | Start the production server (after `npm run build`). |
| `npx prisma migrate dev` | Apply all pending migrations and regenerate the Prisma client. |
| `npx prisma generate` | Regenerate the Prisma client from `schema.prisma`. |

These commands are defined in `frontend/package.json` and the Prisma CLI.

---

## Troubleshooting

- **App fails with `DATABASE_URL is not set`**  
  Ensure `DATABASE_URL` (or one of the accepted aliases) is set and accessible in the environment where `npm run dev`/`npm run start` is executed.

- **Sign-in redirect loops or callback errors**  
  Check that:
  - `NEXTAUTH_URL` matches the URL you are accessing in the browser, and
  - your GitHub OAuth app’s callback URL is `{NEXTAUTH_URL}/api/auth/callback/github`.

- **`OPENAI_API_KEY is not set` when generating snapshots**  
  AI analysis will fail, but snapshot generation itself is allowed to complete. Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL` / `OPENAI_BASE_URL`) and try again.

- **Admin routes inaccessible for expected users**  
  Confirm that the user’s GitHub login is included (case-insensitively) in `ADMIN_GITHUB_LOGINS`, and that they have re-authenticated since the variable was updated.

For more general issues (migrations, deployment, auth), see [`deployment.md`](deployment.md) and [`troubleshooting.md`](troubleshooting.md).

