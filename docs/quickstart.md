# Quickstart

Get sploink running locally in a few steps.

---

## Prerequisites

- **Node.js** 18+ (20+ recommended)
- **npm** 9+
- **PostgreSQL** (local or hosted)
- **GitHub OAuth App** — [Create one](https://github.com/settings/developers) and set the Authorization callback URL to `{NEXTAUTH_URL}/api/auth/callback/github`.

---

## Installation

1. **Clone and enter the repo**

   ```bash
   git clone <repository-url>
   cd <repository>
   ```

2. **Install frontend dependencies**

   ```bash
   cd frontend
   npm install
   ```

3. **Environment variables**

   From the **repository root**, create a `.env` file and edit it with your values:

   ```bash
   cd <repository>
   touch .env    # or create it manually on Windows
   ```

   The Next.js app loads `.env` from the repo root in development (see `frontend/next.config.ts`). You can also use `frontend/.env.local`; variables there take precedence over the root file for the frontend.

### Required variables

| Variable | Description |
|----------|-------------|
| `NEXTAUTH_URL` | Full URL of the app (e.g. `http://localhost:3000` for local dev). |
| `NEXTAUTH_SECRET` | Secret used to sign cookies and tokens. Generate with `openssl rand -base64 32`. |
| `GITHUB_CLIENT_ID` | GitHub OAuth app Client ID. |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app Client Secret. |
| `DATABASE_URL` | PostgreSQL connection string (e.g. `postgresql://user:pass@localhost:5432/devpulse?schema=public`). |

The app also accepts `POSTGRES_PRISMA_URL`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`, or `DATABASE_DIRECT_URL`; the first non-empty value is used as `DATABASE_URL` (see `frontend/src/lib/db.ts`). If none are set in development, it falls back to `postgresql://postgres:postgres@localhost:5433/devpulse?schema=public`.

### Optional variables

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Required for AI-generated profile summary and for the [LLM gateway](llm-gateway.md). |
| `OPENAI_MODEL` | Upstream model (default `gpt-4o`). |
| `OPENAI_BASE_URL` | Upstream API base URL (default `https://api.openai.com`). |
| `AI_TOKEN_PRICE_PER_1K_USD` | USD per 1k tokens for cost display on extension dashboard. |
| `ADMIN_GITHUB_LOGINS` | Comma-separated GitHub usernames allowed to access `/admin`. |
| `DEV_TELEMETRY_BYPASS` | Set to `1` to allow telemetry token minting without sign-in (local dev only). |
| `DEV_TELEMETRY_BYPASS_LOGIN` | Username used when `DEV_TELEMETRY_BYPASS=1`. |

For a consolidated view of all configuration options, see [`configuration.md`](configuration.md).

---

## Database setup

From the `frontend/` directory, run Prisma migrations:

```bash
cd frontend
npx prisma migrate dev
```

This creates or updates tables and regenerates the Prisma client. For a fresh database, the first run will apply all migrations.

---

## Run the application

From `frontend/`:

```bash
npm run dev
```

The app is available at [http://localhost:3000](http://localhost:3000) (or the port shown in the terminal).

---

## Basic usage

1. **Sign in** — Open the app and sign in with GitHub. You are redirected to the welcome flow and then to your profile.
2. **View your profile** — Your profile is at `/{your-github-username}`.
3. **Generate or refresh profile** — Use the snapshot endpoints (see [API Reference](api-reference.md)) with a valid session to generate or update your profile from selected repositories.
4. **Fetch score data** — Call `GET /api/score/{username}` for any user (no authentication required):

   ```bash
   curl "http://localhost:3000/api/score/your-username"
   ```

---

## Next steps

- [Usage](usage.md) — Workflows and patterns.
- [API Reference](api-reference.md) — Endpoints and request/response shapes.
- [LLM Gateway](llm-gateway.md) — Use sploink as an OpenAI-compatible proxy for Cursor.
