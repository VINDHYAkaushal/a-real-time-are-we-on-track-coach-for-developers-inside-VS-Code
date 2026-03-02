# sploink

**AI-powered developer identity profiles.** sploink connects to a developer’s GitHub account, computes a shareable BuildScore and AI-generated profile, and exposes both a beautiful profile page and a small, well-defined HTTP API for integrations.

---

## Overview

sploink gives each developer a canonical profile at `/{username}` that surfaces:

- identity (name, avatar, GitHub login)
- an overall BuildScore (0–1000) with sub-scores
- an AI-generated summary paragraph
- contribution and repo visuals

Profiles can be generated and refreshed from real GitHub activity and are designed to be shared directly or embedded via the SVG card API.

---

## Key features

| Feature | Description |
|--------|-------------|
| **Public profile pages** | Each user has a profile at `/{username}` suitable for sharing without authentication. |
| **BuildScore + breakdown** | Profiles surface a total BuildScore and sub-scores (consistency, velocity, depth, breadth, community). |
| **Score API** | Fetch score and sub-score data for any username via `GET /api/score/{username}`. |
| **Snapshot generation** | Authenticated users can trigger GitHub data ingestion and BuildScore recomputation from their repositories. |
| **Lead capture** | Simple waitlist-style email capture via `POST /api/leads`. |
| **Embed card API** | Dynamic SVG card at `/api/card/{username}` for README badges and embeds. |
| **LLM gateway** | OpenAI-compatible `/api/llm/*` gateway for Cursor so you can track usage without changing client code. |
| **Prompt Leverage extension** | VS Code/Cursor extension that sends telemetry to `/api/telemetry/*` for richer session analytics. |

All proprietary scoring and analysis logic is encapsulated behind these surfaces; the documentation focuses on how to use them, not how they are computed.

---

## Quickstart

### 1. Clone and install

```bash
git clone <repository-url>
cd sploinkrecruiter
cd frontend
npm install
```

### 2. Configure environment

Create a `.env` file at the **repository root** (the Next.js app loads this in development via `frontend/next.config.ts`):

```bash
cd sploinkrecruiter
type NUL > .env  # or create manually on Windows
```

Populate it with at least:

```bash
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=YOUR_NEXTAUTH_SECRET_HERE
GITHUB_CLIENT_ID=YOUR_GITHUB_CLIENT_ID_HERE
GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET_HERE
DATABASE_URL=YOUR_POSTGRES_URL_HERE
```

You can also use `frontend/.env.local`; values there override root `.env` for the frontend.

### 3. Set up the database

From `frontend/`, run Prisma migrations (this uses `frontend/prisma/schema.prisma` as the source of truth):

```bash
cd frontend
npx prisma migrate dev
```

This will create/update the PostgreSQL schema and regenerate the Prisma client.

### 4. Run the app

```bash
cd frontend
npm run dev
```

Then open `http://localhost:3000` in your browser, sign in with GitHub, and visit `/{your-github-username}` to see your profile.

---

## Project structure

```text
├── frontend/          # Next.js 15 app (App Router, API routes, Prisma)
│   ├── src/app/       # Routes and API handlers (including /api/*)
│   ├── src/lib/       # Auth, database, AI, snapshot, telemetry helpers
│   ├── src/components/# Shared UI components and visuals
│   └── prisma/        # Prisma schema and migrations
├── backend/           # Shared server-only modules (snapshot + scoring pipeline)
├── extension/         # Prompt Leverage VS Code/Cursor extension
├── docs/              # Markdown docs rendered by /docs in the app
├── supabase/          # Supabase config and SQL for extension telemetry
├── CLAUDE.md          # Internal engineering notes
└── .gitignore         # Includes .env* and build artifacts
```

The frontend is configured to import from `backend/` via `externalDir` in `frontend/next.config.ts`.

---

## Tech stack

- **Framework**: Next.js 15 (App Router) + React 19 (`frontend/`)
- **Auth**: NextAuth.js with GitHub OAuth (`frontend/src/auth.ts`)
- **Database**: PostgreSQL via Prisma (`frontend/prisma/schema.prisma`, `frontend/src/lib/db.ts`)
- **AI analysis**: External LLM provider (OpenAI-compatible client in `frontend/src/lib/ai.ts`)
- **Background ingestion**: GitHub snapshot + scoring pipeline in `backend/src/lib/**` and `frontend/src/app/api/snapshot/*`
- **Telemetry & LLM gateway**: `/api/telemetry/*` and `/api/llm/*` routes in `frontend/src/app/api/**`
- **Extension**: TypeScript-based VS Code/Cursor extension in `extension/`
- **Styling**: Tailwind CSS + custom components in `frontend/src/components/**`

---

## Security & secrets

- **Environment files**: This repo tracks no `.env*` files. Create them locally (for example, `.env` at the repo root and optionally `frontend/.env.local`) and **never commit real credentials**.
- **Ignored by default**: `.gitignore` already includes `.env*` and `backend/.env`; keep it that way in all branches.
- **What to keep out of logs**: Avoid logging OAuth secrets, database URLs, API keys, or raw GitHub tokens. Log high-level error messages and request IDs instead of raw payloads.
- **If a secret leaks**: Rotate it at the upstream provider (GitHub / database / LLM), update your local and hosted `.env` files with the new value, redeploy, and invalidate old tokens where supported.

All documentation in this repo intentionally avoids printing real secret values or describing the internal scoring and analysis algorithms.

---

## Documentation

The canonical docs live in `docs/` and are rendered at `/docs` in the app:

| Document | Description |
|----------|-------------|
| [`docs/index.md`](docs/index.md) | Docs home and navigation (“I want to…” index). |
| [`docs/getting-started.md`](docs/getting-started.md) | End-to-end local setup for sploink. |
| [`docs/configuration.md`](docs/configuration.md) | Environment variables, config files, and templates. |
| [`docs/repo-structure.md`](docs/repo-structure.md) | Folder-by-folder overview of the monorepo. |
| [`docs/frontend.md`](docs/frontend.md) | Next.js app structure, routes, and commands. |
| [`docs/backend.md`](docs/backend.md) | Shared backend modules and how they are used. |
| [`docs/database.md`](docs/database.md) | Prisma models, relationships, and migrations. |
| [`docs/api-reference.md`](docs/api-reference.md) | HTTP API surface, request/response shapes. |
| [`docs/deployment.md`](docs/deployment.md) | Deployment guidance based on this repo’s tooling. |
| [`docs/contributing.md`](docs/contributing.md) | How to add features and make changes “the sploink way”. |
| [`docs/troubleshooting.md`](docs/troubleshooting.md) | Common issues and their fixes. |

Existing docs such as `docs/introduction.md`, `docs/quickstart.md`, `docs/usage.md`, and `docs/llm-gateway.md` remain available and are referenced from the new index where appropriate.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development workflow, code style, and how to propose changes. New features should include or update docs under `docs/` as part of the same change.

---

## License

See [LICENSE](LICENSE) for license terms.
