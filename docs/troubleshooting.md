# Troubleshooting

This guide lists common issues you might encounter when running or integrating with **sploink**, along with likely causes and fixes.

---

## Installation and setup issues

### Node / dependency problems

**Symptom:** `npm install` fails in `frontend/` with engine or syntax errors.  
**Likely cause:** Node.js version is too old.  
**Fix:**

- Ensure Node.js 18+ (20+ recommended).
- Re-run `npm install` in `frontend/` after upgrading Node.

---

### Database connection errors

**Symptom:** App or scripts fail with an error similar to:

> `DATABASE_URL is not set. Set it (or POSTGRES_URL/POSTGRES_PRISMA_URL) to a valid Postgres connection string.`

**Likely cause:** No Postgres connection URL is configured for the environment where `npm run dev` / `npm run start` is running.

**Fix:**

1. Set one of:
   - `DATABASE_URL`
   - `POSTGRES_PRISMA_URL`
   - `POSTGRES_URL`
   - `POSTGRES_URL_NON_POOLING`
   - `DATABASE_DIRECT_URL`
2. Restart the dev server.

If Prisma reports “database does not exist” or similar:

- Create the database manually (e.g. `createdb sploink`), or
- Adjust your `DATABASE_URL` to point at an existing database.

---

### Prisma migration failures

**Symptom:** `npx prisma migrate dev` fails with connection or migration errors.

**Likely causes:**

- `DATABASE_URL` points to a database the current user cannot modify.
- A previous manual schema change conflicts with Prisma’s expectations.

**Fix:**

- Verify that you can connect to the database using the same URL with a Postgres client.
- For local development, consider:
  - dropping and recreating the database, then
  - re-running `npx prisma migrate dev`.

Do **not** drop production databases without a full backup and migration plan.

---

## Auth and GitHub integration

### Sign-in fails or loops

**Symptom:** Attempting to sign in with GitHub fails or redirects repeatedly.

**Likely causes:**

- `NEXTAUTH_URL` does not match the URL you are actually visiting.
- GitHub OAuth app callback URL does not match `{NEXTAUTH_URL}/api/auth/callback/github`.

**Fix:**

1. Ensure `NEXTAUTH_URL` is set correctly for the environment (e.g. `http://localhost:3000`).
2. In your GitHub OAuth app settings, set the callback URL to:

   ```text
   {NEXTAUTH_URL}/api/auth/callback/github
   ```

3. Redeploy or restart the dev server after changing env vars.

---

### Admin access not working

**Symptom:** A user expected to have admin access cannot see `/admin` or receives unauthorized responses from admin APIs.

**Likely causes:**

- Their GitHub login is not included in `ADMIN_GITHUB_LOGINS`.
- They signed in before `ADMIN_GITHUB_LOGINS` was updated.

**Fix:**

1. Set `ADMIN_GITHUB_LOGINS` to a comma-/whitespace-separated list of GitHub usernames (lowercase is safest).
2. Have the user sign out and sign in again to refresh role assignment.

---

## Snapshot and score issues

### Snapshot generation returns 400 or 502

**Symptom:** `POST /api/snapshot/generate` fails with HTTP 400 or 502.

**Likely causes:**

- 400: GitHub account has no repositories or none visible with the current token.
- 502: GitHub API error or an internal error during snapshot computation.

**Fix:**

- Ensure the GitHub OAuth app has `repo` scope so private repos can be read if desired.
- Retry once; if the issue persists, inspect application logs for the underlying error message.

The internal scoring algorithm is not exposed; failures should be treated as operational (e.g. network, rate limiting).

---

### Profile page shows outdated data

**Symptom:** Visiting `/{username}` shows an older BuildScore or summary than expected.

**Likely causes:**

- Snapshot data is older than your recent activity.
- A fresh snapshot has not been generated since the last change.

**Fix:**

- Trigger snapshot generation again via:
  - `/api/snapshot/generate`, or
  - `/api/github/selection` with an updated list of repos.
- Check `/api/snapshot/status` for the `latestComputedAt` timestamp.

---

## Telemetry and extension

### Telemetry token endpoint complains about `NEXTAUTH_SECRET`

**Symptom:** `/api/telemetry/token` returns an error mentioning `NEXTAUTH_SECRET` being unset.

**Likely cause:** `NEXTAUTH_SECRET` is missing in the environment where the server is running.

**Fix:**

- Set `NEXTAUTH_SECRET` to a strong random value.
- Restart the server.

---

### Extension cannot send events

**Symptom:** The Prompt Leverage extension reports “unauthorized” when sending telemetry.

**Likely causes:**

- Telemetry token is missing, expired, or mistyped.
- The server environment is not using the same database as the token was issued against.

**Fix:**

1. Visit `/extension` in the web app.
2. Mint a new telemetry token.
3. Reconfigure the extension with the new token.

If the issue persists, check that:

- The extension is targeting the correct base URL for your sploink deployment.
- `/api/telemetry/events` is reachable and not blocked by a proxy or firewall.

---

## LLM gateway

### `OPENAI_API_KEY is not set`

**Symptom:** Hitting `/api/llm/v1/chat/completions` or using the gateway via Cursor results in an error about `OPENAI_API_KEY`.

**Likely cause:** The upstream API key is missing.

**Fix:**

- Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL` / `OPENAI_BASE_URL`) in your environment.
- Restart the server and retry.

---

## Ports and CORS

### Port conflicts

**Symptom:** `npm run dev` fails with a message about port 3000 being in use.

**Fix:**

- Stop any other process using port 3000, or
- Start Next.js on a different port:

  ```bash
  cd frontend
  PORT=3001 npm run dev
  ```

  Then set `NEXTAUTH_URL=http://localhost:3001` for that session.

### Cross-origin errors

**Symptom:** Browser or extension shows CORS-related errors when calling APIs.

**Likely cause:** The caller is using a different origin than the configured `NEXTAUTH_URL` or is bypassing standard browser cookies.

**Fix:**

- Ensure the extension or client uses the same base URL as configured in `NEXTAUTH_URL`.
- Prefer calling APIs from the same origin where possible; the built-in flows are designed for that.

---

## When in doubt

If an issue is not covered here:

- Check application logs around the time of the failure.
- Confirm environment variables against [`configuration.md`](configuration.md).
- Verify database connectivity and migrations.

Use this document as a starting point and extend it with new “symptom → cause → fix” entries when adding features.

