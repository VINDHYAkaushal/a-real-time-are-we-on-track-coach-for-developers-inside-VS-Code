# Getting started with sploink

This guide walks through running **sploink** locally using the Next.js app in `frontend/` and a PostgreSQL database.

---

## Requirements

- **Node.js**: 18+ (20+ recommended)
- **npm**: 9+
- **PostgreSQL**: any recent version (local or hosted)
- **GitHub OAuth app**: for sign-in  
  Configure the Authorization callback URL as:

```text
{NEXTAUTH_URL}/api/auth/callback/github
```

For local development this is typically:

```text
http://localhost:3000/api/auth/callback/github
```

Optionally:

- An **OpenAI API key** for AI-generated summaries and the LLM gateway
- A **Supabase project** if you want to run the Prompt Leverage telemetry stack locally (see `supabase/`)

---

## 1. Clone the repo

```bash
git clone <repository-url>
cd sploinkrecruiter
```

---

## 2. Install frontend dependencies

All HTTP endpoints and the UI live in the Next.js app under `frontend/`:

```bash
cd frontend
npm install
```

This also installs `prisma` and the `@prisma/client` runtime used by the app.

---

## 3. Configure environment variables

The frontend loads environment variables from a **root-level** `.env` file in development via `frontend/next.config.ts`. You can also use `frontend/.env.local`; values there override the root file for the frontend.

From the repo root:

```bash
cd sploinkrecruiter
type NUL > .env  # or create manually on Windows/macOS/Linux
```

Minimum configuration for a local run:

```bash
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=YOUR_NEXTAUTH_SECRET_HERE
GITHUB_CLIENT_ID=YOUR_GITHUB_CLIENT_ID_HERE
GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET_HERE
DATABASE_URL=YOUR_POSTGRES_URL_HERE
```

Where:

- `NEXTAUTH_URL` *(string, required)* — Base URL of your app (for local dev, `http://localhost:3000`).
- `NEXTAUTH_SECRET` *(string, required)* — Random secret used by NextAuth (e.g. `openssl rand -base64 32`).
- `GITHUB_CLIENT_ID` *(string, required)* — Client ID from your GitHub OAuth app.
- `GITHUB_CLIENT_SECRET` *(string, required)* — Client secret from your GitHub OAuth app.
- `DATABASE_URL` *(string, required)* — PostgreSQL connection string.

The database helper in `frontend/src/lib/db.ts` will also accept any of:

- `POSTGRES_PRISMA_URL`
- `POSTGRES_URL`
- `POSTGRES_URL_NON_POOLING`
- `DATABASE_DIRECT_URL`

The first non-empty value is used as the effective `DATABASE_URL`.

Optional but recommended for full functionality:

- `OPENAI_API_KEY` — Required for AI profile summaries and for the LLM gateway.
- `OPENAI_MODEL` — Upstream model name (default in code is `gpt-4o`).
- `OPENAI_BASE_URL` — Upstream base URL (default `https://api.openai.com`).
- `ADMIN_GITHUB_LOGINS` — Comma-separated GitHub usernames with access to `/admin`.
- `AI_TOKEN_PRICE_PER_1K_USD` — Price per 1k tokens (used in the extension dashboard).
- `DEV_TELEMETRY_BYPASS` / `DEV_TELEMETRY_BYPASS_LOGIN` — Local-development-only overrides for telemetry endpoints.

See [`configuration.md`](configuration.md) for a complete, categorized list.

---

## 4. Set up the database

Point `DATABASE_URL` (or one of the supported aliases) at an empty PostgreSQL database and then run Prisma migrations from `frontend/`:

```bash
cd frontend
npx prisma migrate dev
```

This uses `frontend/prisma/schema.prisma` as the source of truth and will:

- create all tables and indexes if the database is empty
- apply any pending migrations
- regenerate the Prisma client

If you prefer to only regenerate the client without applying migrations, you can run:

```bash
npx prisma generate
```

> **Note**  
> `npm install` in `frontend/` also runs `prisma generate` via the `postinstall` script, so you usually only need to run `migrate dev` explicitly.

---

## 5. Run sploink locally

From `frontend/`:

```bash
cd frontend
npm run dev
```

This starts the Next.js dev server (default: `http://localhost:3000`).

Then:

1. Visit `http://localhost:3000` in your browser.
2. Sign in with GitHub.
3. After onboarding, your profile will be available at `/{your-github-username}`.

To run a production-style server locally:

```bash
cd frontend
npm run build
npm run start
```

---

## 6. Optional: Prompt Leverage extension

The Prompt Leverage extension in `extension/` can send telemetry back to sploink via `/api/telemetry/*`.

Basic dev flow (see `extension/README.md` for details):

```bash
cd extension
npm install
npm run compile
```

Then open the `extension/` folder in VS Code or Cursor and press **F5** to launch an Extension Development Host. With the web app running (`npm run dev` in `frontend/`), you can visit `/extension` to mint a telemetry token and configure the extension.

---

## 7. Optional: Supabase for telemetry

If you want to run the full telemetry stack locally, the `supabase/` directory contains:

- `config.toml` — Supabase CLI project configuration.
- `migrations/20260224220000_init_devpulse.sql` — Core tables for users, profiles, scores, and telemetry.
- `seed.sql` — Example seed data for local testing.

Use the Supabase CLI with this directory as your project root to start and manage the local Supabase services. Refer to the official Supabase CLI docs for commands and operational details.

---

## Common setup errors and fixes

- **`DATABASE_URL is not set` (from `frontend/src/lib/db.ts`)**  
  Ensure that at least one of `DATABASE_URL`, `POSTGRES_PRISMA_URL`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, or `DATABASE_DIRECT_URL` is set in your environment or `.env` file, and restart the dev server.

- **Prisma cannot connect to the database**  
  Check that your PostgreSQL instance is running, your `DATABASE_URL` has the correct host/port/database name, and that the user has permission to create tables. For example:
  `postgresql://user:password@localhost:5432/sploink?schema=public`

- **`NEXTAUTH_SECRET is not set` when hitting `/api/telemetry/token`**  
  Set `NEXTAUTH_SECRET` in your `.env`, restart the dev server, and re-run the request. This value must be stable across restarts for existing sessions to remain valid.

- **`OPENAI_API_KEY is not set` when generating a snapshot**  
  Snapshot generation itself will still complete, but AI analysis may fail and log an error. To enable AI summaries, set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL` / `OPENAI_BASE_URL`) and trigger snapshot generation again.

If you run into something not covered here, check [`troubleshooting.md`](troubleshooting.md) for additional scenarios.

