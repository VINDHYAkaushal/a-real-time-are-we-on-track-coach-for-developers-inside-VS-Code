# Configuration

This document describes how **sploink** is configured: which environment variables and config files exist, where they are read from, and how to manage them safely.

All examples use placeholders like `YOUR_VALUE_HERE` and avoid real secrets.

---

## Where configuration is loaded

- **Root `.env` file**  
  - Loaded by `frontend/next.config.ts` using `dotenv`.  
  - Path: one level above `frontend/`, typically `<repo-root>/.env`.  
  - Convenient for sharing a single OAuth + database configuration across all packages.

- **`frontend/.env.local` (optional)**  
  - Standard Next.js override for frontend-only variables.  
  - Values here take precedence over the root `.env` for the Next.js app.

- **Runtime environment**  
  - Server code reads from `process.env` at runtime (`frontend/src/lib/db.ts`, `frontend/src/auth.ts`, API route handlers, and backend scripts under `backend/src/lib/**`).

- **Supabase config**  
  - `supabase/config.toml` controls local Supabase services when using the Supabase CLI.  
  - `supabase/migrations/*.sql` and `supabase/seed.sql` define/store telemetry schema and seed data.

No `.env*` files are committed to this repo; create them locally or via your deployment platform.

---

## App core (auth, base URL)

These variables are required for any environment where users sign in.

| Name | Scope | Required | Example | Description |
|------|-------|----------|---------|-------------|
| `NEXTAUTH_URL` | App | Yes | `http://localhost:3000` | Base URL of the app, used by NextAuth for callbacks and redirects. |
| `NEXTAUTH_SECRET` | App | Yes | `YOUR_NEXTAUTH_SECRET_HERE` | Random secret used by NextAuth to sign cookies and tokens. Must be stable across restarts. |
| `GITHUB_CLIENT_ID` | App | Yes | `YOUR_GITHUB_CLIENT_ID_HERE` | Client ID of your GitHub OAuth app. |
| `GITHUB_CLIENT_SECRET` | App | Yes | `YOUR_GITHUB_CLIENT_SECRET_HERE` | Client secret of your GitHub OAuth app. |

Template snippet for `.env`:

```bash
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=YOUR_NEXTAUTH_SECRET_HERE
GITHUB_CLIENT_ID=YOUR_GITHUB_CLIENT_ID_HERE
GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET_HERE
```

---

## Database

Prisma and the app use PostgreSQL via `frontend/src/lib/db.ts` and `frontend/prisma/schema.prisma`.

Primary URL:

| Name | Required | Example | Notes |
|------|----------|---------|-------|
| `DATABASE_URL` | Yes (prod) | `postgresql://user:password@host:5432/sploink?schema=public` | Canonical Postgres connection string used by Prisma and the app. |

The database helper accepts several aliases; the first non-empty value is used:

| Name | Required | Description |
|------|----------|-------------|
| `POSTGRES_PRISMA_URL` | No | Alternative Postgres URL (commonly provided by managed Postgres on Vercel/Railway/Neon). |
| `POSTGRES_URL` | No | Generic Postgres URL used by some providers. |
| `POSTGRES_URL_NON_POOLING` | No | Non-pooled Postgres URL provided by some hosts. |
| `DATABASE_DIRECT_URL` | No | Direct connection URL for migration tooling. |

If none of the above are set in development, `frontend/src/lib/db.ts` falls back to a local Postgres URL on port `5433`. In production environments you should **always** provide an explicit URL.

---

## AI and LLM gateway

AI-generated profile summaries and the OpenAI-compatible gateway use the following variables:

| Name | Required | Example | Description |
|------|----------|---------|-------------|
| `OPENAI_API_KEY` | Required for AI features | `sk-your-key-here` | Upstream API key used by `frontend/src/lib/ai.ts` and `/api/llm/*`. |
| `OPENAI_MODEL` | No | `gpt-4o` | Upstream model identifier. Defaults to `gpt-4o` in code if not set. |
| `OPENAI_BASE_URL` | No | `https://api.openai.com` | Base URL for the upstream OpenAI-compatible API. |
| `AI_TOKEN_PRICE_PER_1K_USD` | No | `0.002` | Price per 1k tokens; used to estimate cost in the extension dashboard. |

Example snippet:

```bash
OPENAI_API_KEY=YOUR_OPENAI_KEY_HERE
OPENAI_MODEL=gpt-4o
OPENAI_BASE_URL=https://api.openai.com
AI_TOKEN_PRICE_PER_1K_USD=0.002
```

---

## Admin and gating

These variables control admin access and some UX behavior.

| Name | Required | Example | Description |
|------|----------|---------|-------------|
| `ADMIN_GITHUB_LOGINS` | No | `alice,bob` | Comma-/whitespace-separated GitHub usernames that are treated as admins (see `frontend/src/lib/admin.ts` and `frontend/src/auth.ts`). |

The `/api/gate` route in `frontend/src/app/api/gate/route.ts` also uses `NODE_ENV` to decide whether to set secure cookies.

---

## Telemetry and Prompt Leverage

The Prompt Leverage extension and its telemetry endpoints (`/api/telemetry/*`) use:

| Name | Required | Example | Description |
|------|----------|---------|-------------|
| `DEV_TELEMETRY_BYPASS` | No (dev only) | `1` | When set to `1`, allows minting telemetry tokens without a normal sign-in flow for local testing. |
| `DEV_TELEMETRY_BYPASS_LOGIN` | No (dev only) | `dev` | GitHub-like username to associate with bypassed telemetry sessions. |

Internally, telemetry and token endpoints also depend on:

| Name | Required | Example | Description |
|------|----------|---------|-------------|
| `NEXTAUTH_SECRET` | Yes | `YOUR_NEXTAUTH_SECRET_HERE` | Used by `/api/telemetry/token` to derive encryption keys for tokens. |
| `DATABASE_URL` / aliases | Yes | `postgresql://…` | Used by Prisma to store extension tokens, sessions, and events. |

Supabase configuration for telemetry lives under `supabase/` and is managed by the Supabase CLI; it does **not** introduce additional Node.js environment variables beyond those above.

---

## GitHub ingestion script (optional)

The standalone script `backend/src/lib/github_rich_profile_metrics_v1.1.js` is an experimental GitHub ingestion/metrics tool. It is not required for normal app operation but can be used offline.

It reads:

| Name | Required | Example | Description |
|------|----------|---------|-------------|
| `GITHUB_TOKEN` | Yes (for the script) | `ghp_…` | GitHub personal access token with appropriate scopes for reading repos, PRs, and issues. |
| `MAX_REPOS` | No | `40` | Upper bound for how many repos to inspect. |
| `MAX_PRS` | No | `80` | Upper bound for how many PRs to inspect. |
| `MAX_ISSUES` | No | `80` | Upper bound for how many issues to inspect. |
| `MAX_REPOS_COMMIT` | No | `12` | Upper bound for repos to analyze commit history for. |
| `MAX_COMMITS_PER_REPO` | No | `10` | Upper bound for commits per repo when sampling. |
| `MAX_COMMIT_DETAILS` | No | `80` | Upper bound for total commit-detail records. |
| `MAX_REPOS_DEEP` | No | `8` | Upper bound for deep signal analysis across repos. |
| `MAX_CODE_FILES_PER_REPO` | No | `24` | Upper bound for code files per repo when scanning. |
| `MAX_DEP_FILES_PER_REPO` | No | `16` | Upper bound for dependency files per repo. |
| `MAX_ISSUES_COMMENT_SAMPLE` | No | `25` | Upper bound for issues to sample comments from. |
| `MAX_CONCURRENCY` | No | `4` | Concurrency for outbound GitHub API requests. |

These are treated as operational limits only; the internal scoring and heuristics they feed are intentionally not documented here.

---

## Environment examples (dev vs prod)

### Development `.env` (minimal)

```bash
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=dev-secret-change-me
GITHUB_CLIENT_ID=YOUR_GITHUB_CLIENT_ID_HERE
GITHUB_CLIENT_SECRET=YOUR_GITHUB_CLIENT_SECRET_HERE
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/sploink?schema=public

OPENAI_API_KEY=YOUR_OPENAI_KEY_HERE          # optional but recommended
AI_TOKEN_PRICE_PER_1K_USD=0.002              # optional
DEV_TELEMETRY_BYPASS=1                       # optional, local only
DEV_TELEMETRY_BYPASS_LOGIN=dev               # optional, local only
```

### Production secrets (high level)

- Use your hosting platform’s **secret manager** (Vercel, Railway, etc.) to define the same variables.
- Use a strong, unique `NEXTAUTH_SECRET`.
- Do **not** enable `DEV_TELEMETRY_BYPASS` in production.
- Point `DATABASE_URL` at a production-grade Postgres instance with automated backups.

---

## Secrets & `.env*` safety

- `.gitignore` already includes `.env*` and `backend/.env`. Keep this intact to avoid accidentally committing secrets.
- Never commit `.env`, `.env.local`, or any file containing real secrets to version control.
- When logging errors, avoid logging full connection strings, OAuth tokens, or API keys. Prefer generic messages and identifiers.
- If a credential leaks:
  1. Revoke or rotate it at the provider.
  2. Update all deployment environments and `.env*` files with the new value.
  3. Redeploy the app.
  4. Invalidate any long-lived tokens that may have been derived from the old secret where feasible.

