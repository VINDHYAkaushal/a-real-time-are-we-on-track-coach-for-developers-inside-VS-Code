# Contributing to sploink

This document describes how to contribute to **sploink**: development workflow, coding conventions, and how to add features “the sploink way”.

Consult the root `CONTRIBUTING.md` for any project-wide policies; this file focuses on practical guidance specific to this repo.

---

## Development workflow

1. **Fork and clone**
   - Fork the repository on GitHub.
   - Clone your fork and create a feature branch:

   ```bash
   git clone <your-fork-url>
   cd sploinkrecruiter
   git checkout -b feature/my-change
   ```

2. **Set up the environment**
   - Follow [`getting-started.md`](getting-started.md) to:
     - install dependencies in `frontend/`
     - configure `.env`
     - run Prisma migrations

3. **Run the app**

   ```bash
   cd frontend
   npm run dev
   ```

   Visit `http://localhost:3000` and verify that:
   - you can sign in with GitHub
   - your profile page at `/{username}` loads

4. **Run checks (if applicable)**
   - When scripts such as `npm run lint`, `npm run test`, or `npm run typecheck` are added to `frontend/package.json`, run them before opening a PR.

5. **Open a pull request**
   - Keep changes focused and include:
     - a clear description
     - screenshots or curl examples when touching UI or APIs
     - documentation updates under `docs/` where appropriate

---

## Coding conventions

### TypeScript & React

- Prefer **TypeScript** for new files.
- Use functional React components and hooks.
- Keep components focused; extract reusable UI into `frontend/src/components/**`.
- When working on server-rendered pages, keep data fetching on the server where possible; use client components only for interactivity or animations.

### Next.js routing

- Place routes under `frontend/src/app/**` using the App Router conventions:
  - `page.tsx` and `layout.tsx` for pages.
  - `route.ts` for API endpoints.
- For new HTTP endpoints:
  - co-locate them under `src/app/api/<area>/<name>/route.ts`
  - add entries to [`api-reference.md`](api-reference.md) describing their public interface.

### Database access

- Use the Prisma client from `frontend/src/lib/db.ts`.
- Prefer small, query-focused functions rather than large, generic “repository” classes.
- Keep migrations additive and reversible; avoid destructive schema changes without a clear data migration plan.

### Internal vs public logic

- Treat modules under:
  - `backend/src/lib/**`
  - `frontend/src/lib/**`
  - parts of `supabase/`

  as **internal decision engines**. They may contain proprietary logic for scoring, ranking, or signal computation.

- When adding or changing such logic:
  - focus documentation on inputs/outputs and expectations (e.g. “returns a sub-score object with fields X/Y/Z”)
  - avoid documenting exact formulas, thresholds, or heuristics.

---

## Adding a new feature “the sploink way”

When adding a feature, aim to:

1. **Expose a clear interface**
   - Default to HTTP APIs under `/api/*` or well-defined React components.
   - Avoid leaking internal implementation details into public request/response shapes.

2. **Reuse existing primitives**
   - Use existing snapshot, score, and telemetry types where possible.
   - If you need new database fields, extend `frontend/prisma/schema.prisma` and run `npx prisma migrate dev`.

3. **Wire up UI + API together**
   - For user-facing flows:
     - add or update a page/component under `frontend/src/app/**` / `frontend/src/components/**`
     - implement or extend corresponding API routes under `frontend/src/app/api/**`

4. **Update docs**
   - For user- or operator-visible changes:
     - update or add entries in:
       - `docs/frontend.md`
       - `docs/backend.md`
       - `docs/database.md`
       - `docs/api-reference.md`
       - `docs/deployment.md`
       - `docs/troubleshooting.md`
   - Make sure links and examples reference real routes and files.

5. **Keep algorithms opaque**
   - If your feature depends on new scoring or ranking logic:
     - keep the logic in `backend/src/lib/**` or `frontend/src/lib/**`
     - export functions/types that describe the **shape** of the result, not the steps to compute it.

---

## Documentation guidelines

- Use Markdown headings consistently:
  - **Overview** — what the thing is
  - **How to use** — concrete steps or workflows
  - **Reference** — tables of parameters/options
  - **Examples** — short, copyable snippets
  - **Errors / Edge cases** — symptom → cause → fix
- When documenting APIs:
  - keep request/response examples in sync with actual implementation
  - avoid exposing internal-only fields
  - include authentication requirements

If you add a new top-level area (e.g. `/api/foo/*` or a new page under `/bar`), add a corresponding doc under `docs/` and link it from `docs/index.md` when appropriate.

---

## Security and secrets in contributions

- Never commit `.env*` files or real secrets.
- Do not log full tokens, secrets, or connection strings in new code; prefer high-level error messages and request IDs.
- If your change introduces new environment variables:
  - add them to `docs/configuration.md` with clear descriptions and placeholders
  - note whether they are required or optional, and for which environments.

Keeping secrets and proprietary logic out of the public interface is part of the contribution quality bar for sploink.

