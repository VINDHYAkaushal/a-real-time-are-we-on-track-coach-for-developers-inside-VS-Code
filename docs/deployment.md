# Deployment

This document outlines how to deploy **sploink** based on the tooling present in this repo. It focuses on the Next.js app in `frontend/` and the PostgreSQL database; Supabase and the Prompt Leverage extension are optional extras.

---

## Deployment targets

sploink is a standard Next.js App Router app with server components and API routes. It can be deployed to any environment that supports:

- Node.js 18+ runtime
- A persistent PostgreSQL database reachable via `DATABASE_URL`
- Environment variables for auth, database, and AI providers

Common options include:

- Vercel (Next.js native)
- Node.js server on a VM/container (Docker, Kubernetes, etc.)

The repo itself does **not** include Dockerfiles or CI workflows, so deployment is configured directly in your hosting platform.

---

## Build and start commands

From `frontend/`:

```bash
npm install          # on deployment build image
npm run build        # Next.js production build
npm run start        # start the server
```

On platforms like Vercel, configure:

- **Install command**: `npm install` (or let the platform manage it)
- **Build command**: `npm run build`
- **Start command**: `npm run start` (used when not using serverless/Edge)

The `postinstall` script in `frontend/package.json` also runs `prisma generate` so the Prisma client is always in sync with the schema.

---

## Environment configuration per environment

You must set at least the following for every environment (dev, staging, prod):

| Variable | Description |
|----------|-------------|
| `NEXTAUTH_URL` | Public URL of the deployment (e.g. `https://app.example.com`). |
| `NEXTAUTH_SECRET` | Strong random secret used by NextAuth. |
| `GITHUB_CLIENT_ID` | GitHub OAuth client ID for this environment. |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth client secret. |
| `DATABASE_URL` | Postgres connection string (or one of the supported aliases; see `configuration.md`). |

For AI and telemetry features:

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Upstream key for AI analysis and the LLM gateway. |
| `OPENAI_MODEL` | Upstream model identifier; defaults to `gpt-4o` in code if unset. |
| `OPENAI_BASE_URL` | Upstream base URL; defaults to `https://api.openai.com`. |
| `AI_TOKEN_PRICE_PER_1K_USD` | Optional; used for cost estimates in the extension dashboard. |

Admin-related:

| Variable | Description |
|----------|-------------|
| `ADMIN_GITHUB_LOGINS` | Comma-/whitespace-separated list of GitHub usernames with admin access. |

Telemetry-only dev helpers (should **not** be enabled in production):

| Variable | Description |
|----------|-------------|
| `DEV_TELEMETRY_BYPASS` | When `1`, bypasses normal auth for certain telemetry flows (local dev only). |
| `DEV_TELEMETRY_BYPASS_LOGIN` | Username associated with bypassed telemetry sessions. |

See [`configuration.md`](configuration.md) for a full matrix.

---

## Database migrations in deployment

In most setups you will:

1. Run Prisma migrations as part of your release process:

   ```bash
   cd frontend
   npx prisma migrate deploy
   ```

   (On local/dev you may continue using `npx prisma migrate dev`.)

2. Ensure that migrations run **before** the app starts handling requests.

On platforms where you cannot easily run one-off commands, consider:

- A separate CI/CD job that runs `npx prisma migrate deploy` against the production database.
- A pre-deploy hook or “release command” that runs migrations once per deployment.

---

## Supabase and telemetry (optional)

The `supabase/` directory describes a Supabase project (config, migrations, seed) that mirrors sploink’s core tables and telemetry schema. It is primarily useful for:

- Running the Prompt Leverage telemetry stack locally with the Supabase CLI.
- Experimenting with analytics queries outside of the production database.

In production you can:

- Use your main Postgres instance directly with Prisma (no Supabase required), or
- Run Supabase-managed Postgres and connect via `DATABASE_URL`.

The app does not assume a specific Postgres provider as long as the schema matches `frontend/prisma/schema.prisma`.

---

## Observability

The repo does not ship with pre-wired metrics or log aggregation, but you should consider:

- Capturing application logs from the Node.js process (stdout/stderr) into a centralized system.
- Adding HTTP-level logging at your load balancer or edge proxy (status codes, latencies).
- Monitoring database health (connections, slow queries, disk usage).

Internally, sploink’s telemetry endpoints (`/api/telemetry/*`) expose rich per-session data for the Prompt Leverage extension; this is separate from infrastructure-level observability.

---

## Security considerations

- **Secrets management**
  - Use your platform’s secret manager for all environment variables containing credentials.
  - Ensure `.env*` files never leave your secure environment (local dev machine, CI secret store).

- **GitHub OAuth app**
  - Use separate GitHub apps for staging and production where possible.
  - Restrict callback URLs to the relevant environment’s `NEXTAUTH_URL`.

- **LLM gateway**
  - Treat `OPENAI_API_KEY` as highly sensitive.
  - Consider restricting the gateway to trusted clients (e.g. via additional auth) if exposing beyond Cursor.

---

## Deployment checklist

Before pointing real users at a deployment:

- [ ] `npm run build` succeeds in CI for the commit you are deploying.
- [ ] `npx prisma migrate deploy` has been run against the target database.
- [ ] `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, GitHub OAuth credentials, and `DATABASE_URL` are set.
- [ ] (If using AI features) `OPENAI_API_KEY` is configured and valid.
- [ ] `DEV_TELEMETRY_BYPASS` is **not** set in production.
- [ ] You have at least basic logging and monitoring for the app and database.

