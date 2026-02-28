# DevPulse

**AI-powered developer identity platform.** Connect GitHub, get an AI-generated profile and BuildScore, and share it. The share is the growth engine.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Scripts](#scripts)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

DevPulse lets developers connect a GitHub account and obtain a shareable profile. Profiles are available at a public URL (`/{username}`) and display identity, BuildScore (0–1000), sub-scores, and AI-generated summary. The app supports snapshot generation from selected repositories, lead capture, and optional Cursor/VS Code extension telemetry plus an OpenAI-compatible LLM gateway for usage tracking.

---

## Features

| Feature | Description |
|--------|-------------|
| **Public profile pages** | Each user has a profile at `/{username}` suitable for sharing. |
| **Score API** | Fetch score and sub-score data for any username via `GET /api/score/{username}`. |
| **GitHub sign-in** | NextAuth with GitHub OAuth. |
| **Snapshot generation** | Authenticated users generate or refresh their profile from selected repositories. |
| **Lead capture** | Submit an email via `POST /api/leads`. |
| **Embed card** | Dynamic SVG at `/api/card/{username}` for README/badges (`?skin=terminal\|minimal\|gradient`). |
| **LLM gateway** | OpenAI-compatible proxy for Cursor to track token usage (see [LLM Gateway](docs/llm-gateway.md)). |
| **Extension** | VS Code/Cursor "Prompt Leverage" extension for telemetry (see [extension/README.md](extension/README.md)). |

---

## Architecture

- **Frontend** (`frontend/`) — Next.js 15 (App Router), React 19, NextAuth, Prisma, Tailwind. Serves the web app and all API routes.
- **Backend** (`backend/`) — Shared server-only logic (GitHub snapshot generation, snapshot persistence) used by frontend API routes via Next.js `externalDir`.
- **Extension** (`extension/`) — VS Code/Cursor extension that sends telemetry to the app's `/api/telemetry/*` endpoints.
- **Database** — PostgreSQL via Prisma (main app). Extension telemetry may use Supabase (see `extension/` and `supabase/`).

The frontend loads environment variables from the **repository root** `.env` when present (see [Quickstart](docs/quickstart.md)).

---

## Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** 9+
- **PostgreSQL** (local or hosted; e.g. Vercel Postgres, Neon, Railway)
- **GitHub OAuth App** for sign-in ([create one](https://github.com/settings/developers))

---

## Quick Start

1. **Clone and install**

   ```bash
   git clone <repository-url>
   cd <repository>
   cd frontend
   npm install
   ```

2. **Environment**

   From the **repository root**, copy the example env and edit (the frontend loads root `.env` in development):

   ```bash
   cd <repository>
   cp .env.example .env
   ```

   Minimum for local run: `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `DATABASE_URL`. See [Quickstart](docs/quickstart.md) and [.env.example](.env.example).

3. **Database**

   From `frontend/`:

   ```bash
   cd frontend
   npx prisma migrate dev
   ```

4. **Run**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
├── frontend/          # Next.js app (App Router, API routes, Prisma)
│   ├── src/app/       # Routes and API handlers
│   ├── src/lib/       # Shared logic (auth, DB, AI, snapshot, etc.)
│   ├── src/components/
│   └── prisma/        # Schema and migrations
├── backend/           # Shared server-only modules (snapshot, store)
├── extension/         # VS Code/Cursor "Prompt Leverage" extension
├── docs/              # User and developer documentation
├── supabase/          # Supabase assets (e.g. extension telemetry)
└── .env.example       # Example environment variables
```

---

## Scripts

Run from `frontend/` unless noted.

| Command | Description |
|--------|-------------|
| `npm run dev` | Start Next.js dev server. |
| `npm run build` | Production build. |
| `npm run start` | Run production server (after `build`). |
| `npx prisma migrate dev` | Apply migrations and regenerate client. |
| `npx prisma generate` | Regenerate Prisma client (run automatically postinstall). |

---

## Documentation

| Document | Description |
|----------|-------------|
| [Introduction](docs/introduction.md) | What DevPulse is and what you can do with it. |
| [Quickstart](docs/quickstart.md) | Installation, environment variables, and first run. |
| [Usage](docs/usage.md) | Common workflows and usage patterns. |
| [API Reference](docs/api-reference.md) | Public and authenticated endpoints, request/response shapes. |
| [LLM Gateway](docs/llm-gateway.md) | Cursor OpenAI-compatible gateway setup. |
| [Backend](backend/README.md) | Role of the backend package. |
| [Extension](extension/README.md) | Prompt Leverage extension setup. |

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, code style, and how to submit changes.

---

## License

See [LICENSE](LICENSE) for license terms.
