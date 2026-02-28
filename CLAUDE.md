# DevPulse — Claude Instructions

## Repository layout

The codebase is a **monorepo**:

- **`frontend/`** — Next.js 15 app (App Router). All HTTP endpoints and UI live here. Uses **Prisma + PostgreSQL** (not Supabase) for the main app.
- **`backend/`** — Shared server-only modules (GitHub snapshot generation, snapshot store) imported by frontend via Next.js `externalDir`.
- **`extension/`** — VS Code/Cursor "Prompt Leverage" extension; telemetry tables may use Supabase (see `supabase/` and extension README).

Paths in this file (e.g. `/lib/score.ts`) are relative to **`frontend/`** unless stated otherwise.

---

## What We're Building

DevPulse is an AI-powered developer identity platform. A developer connects their GitHub, the AI reads their actual code and generates a profile that feels more accurate than anything they'd write themselves, and they share it. That share is the growth engine.

**The one metric that determines if this works: ≥30% of developers who create a profile share the link within 24 hours.**

---

## Tech Stack

- **Framework:** Next.js 14+ (App Router; repo uses Next.js 15)
- **Auth:** NextAuth.js with GitHub OAuth provider
- **Database:** PostgreSQL via Prisma (main app). Supabase referenced for extension telemetry tables.
- **GitHub data:** Octokit REST client
- **AI:** Anthropic Claude API (`claude-sonnet-4-5`) or OpenAI GPT-4o — model is configurable via `AI_PROVIDER` env var
- **Background jobs:** Inngest
- **Email:** Resend
- **OG images:** `@vercel/og`
- **Analytics:** Posthog
- **Styling:** Tailwind CSS + shadcn/ui
- **Deployment:** Vercel

---


## Database Schema

```sql
users (
  id uuid primary key,
  github_id text unique,
  username text unique,
  email text,
  avatar_url text,
  created_at timestamp
)

profiles (
  id uuid primary key,
  user_id uuid references users,
  ai_summary text,           -- The AI engineering character paragraph
  leetcode_username text,
  school text,
  role text,
  updated_at timestamp
)

github_data (
  id uuid primary key,
  user_id uuid references users,
  raw_repos jsonb,
  raw_commits jsonb,
  raw_languages jsonb,
  raw_prs jsonb,
  ingested_at timestamp
)

scores (
  id uuid primary key,
  user_id uuid references users,
  total integer,             -- 0-1000
  consistency integer,       -- 0-300
  velocity integer,          -- 0-250
  depth integer,             -- 0-200
  breadth integer,           -- 0-150
  community integer,         -- 0-100
  calculated_at timestamp
)
```

---

## BuildScore Engine

Located in `/lib/score.ts`. Scores are 0–1000 total.

| Sub-score | Weight | What it measures |
|-----------|--------|-----------------|
| Consistency | 30% | Commit frequency and streaks over 90 days |
| Velocity | 25% | PRs merged, issues closed, shipping cadence |
| Depth | 20% | Repo complexity, code review activity, commit size |
| Breadth | 15% | Language variety, domain variety across repos |
| Community | 10% | Stars received, forks, contributions to others' repos |

Rules:
- Always recalculate from raw `github_data`, never mutate stored scores directly
- Expose the full breakdown, not just the total — developers need to know what to improve
- Include percentile rank per sub-score (compare against all users in DB)

---

## AI Analysis — The Core Product

Located in `/lib/ai.ts`. This is the most important code in the codebase.

### What to feed the model

```typescript
const prompt = {
  repos: top5Repos.map(r => ({
    name: r.name,
    description: r.description,
    languages: r.languages,
    fileStructure: r.topLevelFiles,
    readme: r.readme?.slice(0, 500)
  })),
  commits: last90DaysCommitTitles,      // titles only, no diffs
  prDescriptions: recentPRBodies,        // PRs the user wrote
  reviewComments: recentReviewComments   // comments they left on others' code
}
```

### What to ask the model

Prompt the model to identify:
1. Engineering biases — correctness vs speed, breadth vs depth, build vs buy
2. Communication style — how they describe tradeoffs, level of detail in PRs
3. Problem domain gravitation — systems, product, data, infra, tooling
4. Working patterns — solo vs collaborative signals, commit timing patterns
5. One non-obvious insight that the developer probably hasn't articulated themselves

### Output format

```typescript
interface AIAnalysis {
  summary: string        // 3-4 sentences, the shareable paragraph
  strengths: string[]    // 3 specific strengths with evidence
  workStyle: string      // 1 sentence on how they work
}
```

### Quality bar

The summary paragraph must feel accurate AND surprising. Generic outputs like "you are an experienced developer who contributes to open source" are failures. A good output sounds like: "Your commit patterns show a strong bias toward correctness over shipping speed — your PRs average significantly more review cycles than typical, and your commit messages consistently document the why behind decisions, not just the what. This suggests you'd thrive in high-stakes infrastructure or platform work where correctness genuinely matters more than velocity."

When iterating on prompts, test against at least 10 real developer profiles. Target: 8/10 say it feels accurate and surprising.

---

## Public Profile Page (`/[username]`)

This page gets shared. It must:
- Load in under 800ms for unauthenticated viewers (use SSR + caching)
- Render beautifully without JavaScript (SSR, not client-side fetch)
- Have a stunning OG image for social previews (built with `@vercel/og`)
- Be fully responsive on mobile

Page structure (top to bottom):
1. Developer name, avatar, role/school
2. AI engineering character paragraph — the headline
3. BuildScore ring (animated on first load) with sub-score bars
4. GitHub contribution heatmap (last 52 weeks)
5. Top 3 repos with language breakdown
6. LeetCode stats if connected
7. Share button + embed card code snippet

---

## SVG Card (`/api/card/[username]`)

Returns a dynamic SVG. Used as a GitHub README embed:
```
![DevPulse](https://devpulse.io/api/card/username)
```

Must support a `?skin=` query param with three options:
- `terminal` — dark background, monospace font, green accent (default)
- `minimal` — white background, clean sans-serif
- `gradient` — dark gradient background, colourful accents

Card contents: username, BuildScore, top 3 languages, consistency streak, last active.

Cache aggressively — 1 hour CDN cache. Regenerate on score update via Inngest.

---

## Onboarding Flow

The experience from OAuth to profile creation must feel like a reveal, not a form:

1. GitHub OAuth connect
2. Show live progress: "Fetching 847 commits... Analysing 23 repositories... Reading your code review history..."
3. BuildScore appears with a counter animation from 0 to final value
4. AI paragraph fades in
5. "Your profile is ready" — big share button

Never show a loading spinner. Show specific progress with real numbers.

---

## Key Behaviours

**Always show the score breakdown.** Never show just the total BuildScore without the sub-scores. Developers need to know what to work on.

**Fail gracefully on missing data.** If a developer has no PRs, no LeetCode, or a sparse GitHub history, still show a profile — just with honest caveats on the data-sparse sections. Never show empty states without explanation.

**Respect API rate limits.** GitHub API: 5,000 requests/hour per OAuth token. Use Upstash Redis to cache raw API responses for 24 hours. Never re-fetch data that's less than 24 hours old unless the user explicitly triggers a refresh.

**Background ingestion.** Never make the user wait for ingestion to complete. Use Inngest to handle ingestion async. Show a "Refreshing your data..." banner if data is stale, but always show the last known state immediately.

---

## Environment Variables

See **`.env.example`** at the repository root for a full list. Main variables:

```bash
# Auth
NEXTAUTH_URL=
NEXTAUTH_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

# Database (Prisma / PostgreSQL)
DATABASE_URL=
# Or: POSTGRES_PRISMA_URL, POSTGRES_URL, POSTGRES_URL_NON_POOLING, DATABASE_DIRECT_URL

# AI
AI_PROVIDER=anthropic                  # or "openai"
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
OPENAI_MODEL=
OPENAI_BASE_URL=

# Background jobs
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=

# Email
RESEND_API_KEY=

# Analytics
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=

# Cache
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Admin (optional)
ADMIN_GITHUB_LOGINS=

# Extension / telemetry (optional)
AI_TOKEN_PRICE_PER_1K_USD=
DEV_TELEMETRY_BYPASS=
DEV_TELEMETRY_BYPASS_LOGIN=
```

Supabase vars (`NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY`) are used only if the extension or other features rely on Supabase.

---

## What Not to Build (MVP)

Do not build any of the following until after launch with real users:

- Pods / sprint accountability groups
- GitLab OAuth (week 2 at earliest)
- Replit integration (no official API, legal risk)
- Email notification campaigns
- Paid plans or Stripe integration
- Mobile app

If you find yourself reaching for one of these, stop and ask whether the share rate metric is above 30% first.

---

## Commands

Run from **`frontend/`** unless noted.

```bash
# Dev
npm run dev

# Type check (if script exists)
npm run typecheck

# Lint (if script exists)
npm run lint

# DB migrations (from frontend/)
npx prisma migrate dev
npx prisma generate

# Trigger ingestion locally (with Inngest dev server, if used)
npx inngest-cli@latest dev
```