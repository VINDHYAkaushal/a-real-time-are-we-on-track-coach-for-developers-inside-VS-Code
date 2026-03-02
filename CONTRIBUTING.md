# Contributing to sploink

Thank you for your interest in contributing. This document explains how to set up your environment, run checks, and submit changes.

---

## Development setup

1. **Clone and install**

   ```bash
   git clone <repository-url>
   cd <repository>
   cd frontend
   npm install
   ```

2. **Environment**

   From the repository root, create a `.env` file and fill in required variables (see [Getting started](docs/getting-started.md) and [Configuration](docs/configuration.md)).

3. **Database**

   Ensure PostgreSQL is running and run migrations from `frontend/`:

   ```bash
   npx prisma migrate dev
   ```

4. **Run the app**

   ```bash
   npm run dev
   ```

---

## Code style and quality

- **TypeScript** — The project uses strict TypeScript. Fix type errors before submitting.
- **Formatting** — Use consistent indentation and line length. If the project uses a formatter (e.g. Prettier), run it before committing.
- **Linting** — Run the project linter (e.g. `npm run lint` in `frontend/`) and fix reported issues.

---

## Submitting changes

1. **Branch** — Create a branch from the default branch (e.g. `main` or `master`) for your feature or fix.
2. **Commit** — Use clear, descriptive commit messages. Prefer present tense (e.g. "Add card API to docs").
3. **Pull request** — Open a PR against the default branch. Describe what changed and why; reference any related issues.
4. **Review** — Address review feedback. Maintainers may request changes before merging.

---

## Project layout

- **`frontend/`** — Next.js app (App Router, API routes, Prisma). Most changes will be here.
- **`backend/`** — Shared server-only logic (snapshot generation, persistence) used by frontend API routes.
- **`extension/`** — VS Code/Cursor extension; see [extension/README.md](extension/README.md) for its setup.
- **`docs/`** — User and developer documentation. Update docs when you add or change APIs or behavior.

---

## Questions

If something is unclear, open an issue or reach out to the maintainers.
