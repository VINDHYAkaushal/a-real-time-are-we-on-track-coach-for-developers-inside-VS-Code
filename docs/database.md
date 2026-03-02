# Database

The main **sploink** application uses PostgreSQL with Prisma. This document describes the database models at a high level, how they relate to each other, and how to work with migrations.

The authoritative schema lives in `frontend/prisma/schema.prisma`.

---

## Overview

- **ORM**: Prisma
- **Database**: PostgreSQL
- **Schema file**: `frontend/prisma/schema.prisma`
- **Migrations**: `frontend/prisma/migrations/**`
- **Client**: `@prisma/client`, configured in `frontend/src/lib/db.ts`

The schema models cover:

- Users and profiles
- Raw GitHub ingestion data
- BuildScore and sub-scores
- Extension telemetry tokens, sessions, and events
- Signal Hub proposals, votes, comments, and admin actions

---

## Models and relationships (high level)

The following summary is based on `frontend/prisma/schema.prisma`. Field-level details (indexes, column names, enums) are handled by Prisma and are not repeated exhaustively here.

### `User`

Represents an end user of sploink.

- Primary key: `id` (UUID)
- Unique fields:
  - `githubId` — GitHub numeric ID (mapped to `github_id`)
  - `username` — GitHub login
- Additional metadata: `name`, `email`, `avatarUrl`, `role` (enum `UserRole`), ban fields.
- Relationships:
  - `profile` → `Profile` (one-to-one)
  - `githubData` → `GitHubData` (one-to-one)
  - `score` → `Score` (one-to-one)
  - `extensionToken` → `IntentExtensionToken` (one-to-one)
  - `intentSessions` / `intentEvents` → telemetry records
  - `signalProposals`, `signalProposalUpvotes`, `signalProposalComments` → Signal Hub
  - `adminActions` / `adminActionsTarget` → admin moderation events

### `Profile`

Stores profile metadata that is safe to show publicly:

- `userId` — foreign key to `User`
- `aiSummary` — AI-generated profile summary paragraph
- `aiStrengths` — JSON array of strengths
- `aiWorkStyle` — one-sentence description of work style
- `leetcodeUsername`, `school`, `role` — optional metadata

There is exactly one `Profile` per `User`.

### `GitHubData`

Raw GitHub data associated with a `User`. This is the source from which BuildScore and AI analysis are derived.

- `userId` — foreign key to `User`
- JSON fields containing:
  - repositories
  - commits
  - languages
  - pull requests
  - review comments
  - commit messages
  - repo structures
  - README snippets
  - commit timing statistics
  - extended repo metadata
- `ingestedAt` — timestamp of last ingestion

This table is not meant to be queried directly by external consumers; use the existing APIs and snapshot/analysis helpers instead.

### `Score`

Represents BuildScore and its breakdown for a `User`:

- `userId` — foreign key to `User`
- `total` — overall score (0–1000)
- Sub-scores:
  - `consistency`
  - `velocity`
  - `depth`
  - `breadth`
  - `community`
- `calculatedAt` — timestamp when this score row was computed

The precise scoring algorithm and weightings are encapsulated in internal logic; only the shape above is considered public.

### Signal Hub models

The Signal Hub feature allows proposing, discussing, and voting on signals.

- **`SignalProposal`**
  - Identified by `id` (UUID).
  - Fields: `name`, `category` (enum `SignalCategory`), `status` (enum `SignalStatus`), `description`, `problemStatement`, `version`, `researchBacked`, timestamps.
  - Relationships:
    - `author` → `User`
    - `upvotes` → `SignalProposalUpvote[]`
    - `comments` → `SignalProposalComment[]`
    - `adminActions` → `AdminAction[]`

- **`SignalProposalUpvote`**
  - Many-to-one to `SignalProposal` and `User`.
  - Enforces a unique `(proposalId, userId)` combination.

- **`SignalProposalComment`**
  - Comment on a proposal.
  - Many-to-one to `SignalProposal` and `User`.
  - Can have associated `AdminAction` records.

- **`AdminAction`**
  - Moderation events performed by admins.
  - References:
    - `actor` (the admin user)
    - optional `targetUser`, `proposal`, or `comment`
  - Stores an `action` string, optional `reason`, and `meta` JSON payload.

### Telemetry models

These models back the Prompt Leverage extension telemetry and dashboards:

- **`IntentExtensionToken`**
  - One per `User`.
  - Stores:
    - `tokenHash` — hashed bearer token
    - `tokenEnc` — encrypted token payload (JSON)
    - optional `label`, `lastUsedAt`, `expiresAt`

- **`IntentSession`**
  - Session boundary for telemetry events.
  - Fields:
    - `id` — string session ID
    - `userId` — foreign key to `User`
    - `repoRoot` — local repo root path (string)
    - `startedAt` — session start timestamp

- **`IntentEvent`**
  - Individual telemetry events (e.g. actions, LLM usage).
  - Fields:
    - `id` — bigint autoincrement
    - `userId`, `sessionId` — foreign keys
    - `ts` — timestamp
    - `type` — event type string
    - `payload` — JSON payload (schema-free)

These tables are meant to be consumed via the `/api/telemetry/*` endpoints and the `/extension` UI rather than directly.

---

## Migrations

Migrations live in `frontend/prisma/migrations/**`.

- Use `npx prisma migrate dev` during development to:
  - apply all new migrations to the target database
  - generate a new migration when the schema changes
  - regenerate the Prisma client.
- Use `npx prisma generate` if you only changed generator options or need to re-sync the client without touching the DB.

Typical dev workflow from `frontend/`:

```bash
npx prisma migrate dev
npx prisma generate   # usually optional; migrate runs this for you
```

---

## Seeding

There is no Prisma-based seeding script in this repo, but `frontend/scripts/seed-dummy-users.js` can be used to populate some basic data for local testing.

- It depends on `DATABASE_URL` (or aliases) being configured.
- Run it from `frontend/` with Node:

```bash
cd frontend
node scripts/seed-dummy-users.js
```

Check the script before running it in non-development environments; it is intended for local-only use.

---

## Connection configuration

Prisma is configured in `frontend/src/lib/db.ts`:

- Picks the first non-empty value from:
  - `DATABASE_URL`
  - `POSTGRES_PRISMA_URL`
  - `POSTGRES_URL`
  - `POSTGRES_URL_NON_POOLING`
  - `DATABASE_DIRECT_URL`
- In development, if none are set, it falls back to a localhost Postgres URL on port `5433`.
- Creates a singleton `PrismaClient` and stores it on `globalThis` to avoid connection storms during dev reloads.

When deploying:

- Always set `DATABASE_URL` (or one of the accepted aliases) explicitly.
- Use connection pooling where appropriate for your hosting platform.

---

## Working with the schema

When adding new features:

1. Update `frontend/prisma/schema.prisma` with new models/fields.
2. Run `npx prisma migrate dev` to generate and apply a migration.
3. Regenerate the client if needed (`npx prisma generate`).
4. Update any affected code:
   - Prisma queries in `frontend/src/app/api/**`
   - types in `frontend/src/lib/**` and `backend/src/lib/**` where necessary.
5. Update docs:
   - this file (`database.md`) with new high-level entities and relationships
   - any API docs (`api-reference.md`) if response shapes change.

Keep business rules (e.g. how scores are computed) in application code, not as database constraints, so that migrations remain straightforward.

