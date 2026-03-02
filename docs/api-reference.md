# API Reference

This document describes the public HTTP endpoints and configuration surface of the framework.

---

## Endpoints

### GET /api/score/[username]

Returns score and sub-score data for the given username. No authentication required.

**URL:** `GET /api/score/{username}`  

**Parameters:**  
- `username` (path) — GitHub username (URL-encoded if needed).

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Success. |
| 404   | User not found or no scores calculated yet. |

**Response body (200)**

| Field | Type | Description |
|-------|------|-------------|
| `username` | string | GitHub username. |
| `avatarUrl` | string \| null | Avatar URL. |
| `buildScore` | object | Total score and percentile. |
| `buildScore.total` | number | Total score (0–1000). |
| `buildScore.max` | number | Maximum score (1000). |
| `buildScore.percentile` | number | Percentile among users. |
| `subScores` | object | Sub-scores with display values and percentiles. |
| `subScores.consistency` | object | `score`, `max`, `weight`, `percentile`. |
| `subScores.velocity` | object | `score`, `max`, `weight`, `percentile`. |
| `subScores.depth` | object | `score`, `max`, `weight`, `percentile`. |
| `subScores.breadth` | object | `score`, `max`, `weight`, `percentile`. |
| `subScores.community` | object | `score`, `max`, `weight`, `percentile`. |
| `calculatedAt` | string | ISO 8601 timestamp of calculation. |

**Caching:** Responses may be cached with `Cache-Control: public, s-maxage=3600, stale-while-revalidate=1800`.

---

### POST /api/leads

Accepts an email and records it as a lead. No authentication required.

**URL:** `POST /api/leads`  

**Request body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `email` | string | Yes | Valid email address. |

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Lead recorded. |
| 400   | Invalid or missing email. |

**Response body (200):** `{ "ok": true }`

---

### GET /api/card/[username]

Returns a dynamic SVG card for the given username. Suitable for README badges, social sharing, or embed. No authentication required.

**URL:** `GET /api/card/{username}`  

**Parameters:**  
- `username` (path) — GitHub username (URL-encoded if needed).
- `platform` (query, optional) — Output size preset: `default`, `x`, `linkedin`, `instagram_square`, `instagram_story`. Default: `default` (1200×630).
- `download` (query, optional) — Set to `1` to return the SVG as an attachment.

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Success. SVG returned as `image/svg+xml`. |

**Caching:** `Cache-Control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400`.

**Example:** `GET /api/card/octocat?platform=linkedin`

---

### GET /api/og-data/[username]

Returns JSON used to build Open Graph / social previews for a profile. No authentication required.

**URL:** `GET /api/og-data/{username}`  

**Parameters:**  
- `username` (path) — GitHub username (URL-encoded if needed).

**Response body (200)**

| Field | Type | Description |
|-------|------|-------------|
| `ok` | boolean | Always `true` on success. |
| `username` | string | GitHub username. |
| `buildScore` | number | Total BuildScore (0–1000). |
| `tier` | string | Letter tier: `S`, `A`, `B`, or `C`. |
| `topLangs` | string[] | Top language names. |
| `summarySnippet` | string \| null | Short AI summary snippet. |
| `subScores` | object | Sub-score breakdown. |

**Caching:** `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`.

---

### GET /api/snapshot/status

Returns whether the current user has a snapshot and the profile URL. Requires an authenticated session.

**URL:** `GET /api/snapshot/status`  

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Success. |
| 401   | Not authenticated. |

**Response body (200)**

| Field | Type | Description |
|-------|------|-------------|
| `hasSnapshot` | boolean | Whether a snapshot exists. |
| `profileUrl` | string | Profile path (e.g. `/{username}`). |
| `latestComputedAt` | string \| null | ISO 8601 timestamp of last computation, or null. |

---

### POST /api/snapshot/generate

Generates a snapshot for the current user using the top 12 most recently updated repositories. Requires an authenticated session.

**URL:** `POST /api/snapshot/generate`  

**Request body:** Optional. A body with `email` is accepted but not required for snapshot generation.

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Snapshot generated. |
| 400   | No repos found for the account. |
| 401   | Not authenticated. |
| 502   | Snapshot generation failed. |

**Response body (200):** `{ "ok": true, "profileUrl": "/{username}" }`

---

### GET /api/github/repos

Returns the authenticated user’s GitHub repositories (paginated). Requires an authenticated session.

**URL:** `GET /api/github/repos`  

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Success. |
| 401   | Not authenticated. |
| 502   | GitHub API error. |

**Response body (200)**

| Field | Type | Description |
|-------|------|-------------|
| `repos` | array | List of repository objects. |

**Repository object**

| Field | Type | Description |
|-------|------|-------------|
| `id` | number | GitHub repo ID. |
| `name` | string | Repository name. |
| `full_name` | string | `owner/name`. |
| `private` | boolean | Whether the repo is private. |
| `html_url` | string | GitHub URL. |
| `description` | string \| null | Repo description. |
| `updated_at` | string | Last update time. |

---

### POST /api/github/selection

Generates a snapshot for the current user from the given list of repositories. Requires an authenticated session.

**URL:** `POST /api/github/selection`  

**Request body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `repos` | string[] | Yes | Array of repo full names (e.g. `["owner/repo1","owner/repo2"]`). Max 200. |

**Responses**

| Status | Description |
|--------|-------------|
| 200   | Snapshot generated. |
| 400   | No repos provided. |
| 401   | Not authenticated. |

**Response body (200):** `{ "ok": true, "profileUrl": "/{username}" }`

---

### Authentication (NextAuth)

The framework uses NextAuth with the GitHub provider. Auth routes are mounted at:

- `GET /api/auth/*`  
- `POST /api/auth/*`  

Standard NextAuth endpoints apply (e.g. sign-in, sign-out, callback). Configure the provider and session via environment variables and the exported `authOptions` (see Configuration).

**Session (when authenticated)**  
The session object can include:

- `accessToken` — GitHub OAuth access token.
- `githubLogin` — GitHub username.

These are used by authenticated API routes; you do not need to pass them manually when using the provided endpoints with session cookies.

---

## Configuration

### Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXTAUTH_URL` | Yes | Full URL of the application (e.g. `http://localhost:3000`). |
| `NEXTAUTH_SECRET` | Yes | Secret for signing cookies and tokens. |
| `GITHUB_CLIENT_ID` | Yes | GitHub OAuth Client ID. |
| `GITHUB_CLIENT_SECRET` | Yes | GitHub OAuth Client Secret. |
| `DATABASE_URL` | Yes | PostgreSQL connection string (or use `POSTGRES_PRISMA_URL`, `POSTGRES_URL`; see `frontend/src/lib/db.ts`). |
| `OPENAI_API_KEY` | For AI summary / LLM gateway | OpenAI API key for profile AI and gateway. |
| `OPENAI_MODEL` | No | Upstream model (default `gpt-4o`). |
| `OPENAI_BASE_URL` | No | Upstream base URL (default `https://api.openai.com`). |
| `ADMIN_GITHUB_LOGINS` | No | Comma-separated GitHub usernames allowed to access `/admin`. |
| `AI_TOKEN_PRICE_PER_1K_USD` | No | USD per 1k tokens for cost display (extension dashboard). |
| `DEV_TELEMETRY_BYPASS` | No | Set to `1` for local dev to mint telemetry tokens without sign-in. |
| `DEV_TELEMETRY_BYPASS_LOGIN` | No | Username when bypass is enabled. |

See [`configuration.md`](configuration.md) for a consolidated description of all configuration used by sploink.

### Auth configuration

The framework exports `authOptions` (NextAuth options). Public configuration surface:

- **Session:** JWT strategy.
- **Providers:** GitHub with scope `read:user user:email repo`.
- **Pages:** `signIn` and `error` can be set to custom paths (e.g. `"/"`).

Use these to customize sign-in URLs and provider settings. Other options are reserved for framework use.

---

## Types (for integration)

These types describe the shape of data returned by the API or used in public request bodies.

**Sub-score entry (within `subScores`):**

```ts
{
  score: number;   // 0–100
  max: number;     // 100
  weight: string;  // e.g. "30%"
  percentile: number;
}
```

**Repo (from GET /api/github/repos):**

```ts
{
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description: string | null;
  updated_at: string;
}
```

**Lead request body:**

```ts
{ email: string }
```

**Snapshot selection request body:**

```ts
{ repos: string[] }  // e.g. ["owner/repo1", "owner/repo2"]
```

---

## Other endpoints

The following groups of endpoints are used by the web app, extension, or admin tools. They are summarized here; implementation details live in the codebase.

| Area | Base path | Description |
|------|------------|-------------|
| **Auth** | `/api/auth/*` | NextAuth (sign-in, callback, sign-out). See [Configuration](#configuration). |
| **LLM gateway** | `/api/llm`, `/api/llm/v1/models`, `/api/llm/v1/chat/completions` | OpenAI-compatible proxy for Cursor; see [LLM Gateway](llm-gateway.md). |
| **Telemetry** | `/api/telemetry/events`, `/api/telemetry/token`, `/api/telemetry/recent`, `/api/telemetry/dashboard`, `/api/telemetry/leverage`, `/api/telemetry/cognitive`, `/api/telemetry/cognitive/timeseries` | Extension telemetry and dashboard; require session or telemetry token. |
| **Signal Hub** | `/api/signal-hub/proposals`, `/api/signal-hub/proposals/[id]`, comments, upvote | Community proposals and voting. |
| **Admin** | `/api/admin/users/search`, `/api/admin/users/[id]/ban`, unban, proposals, comments; `/api/admin/signal-hub/*` | Admin-only; require `ADMIN_GITHUB_LOGINS`. |
| **Gate** | `/api/gate` | Gate/cookie endpoint. |
