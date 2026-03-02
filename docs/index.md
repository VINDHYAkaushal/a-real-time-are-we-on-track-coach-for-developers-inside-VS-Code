# sploink docs

Welcome to the documentation for **sploink**, an AI-powered developer identity platform built around shareable GitHub-backed profiles and a small, well-defined HTTP API.

Use this page as a starting point to find the guide you need.

---

## I want to…

- **Run sploink locally**
  - Start with [`getting-started.md`](getting-started.md) for prerequisites, environment setup, and local run.
  - If you prefer the original walkthrough, see [`quickstart.md`](quickstart.md).

- **Configure environment variables and secrets**
  - See [`configuration.md`](configuration.md) for all required and optional env vars, where they are read from, and safe templates.

- **Understand the repo layout**
  - Read [`repo-structure.md`](repo-structure.md) for a folder-by-folder map of the monorepo.

- **Work on the Next.js app**
  - See [`frontend.md`](frontend.md) for routes, data flow, and scripts in `frontend/`.

- **Work on shared backend logic**
  - See [`backend.md`](backend.md) for how server-only modules in `backend/` plug into the app.

- **Understand the database schema**
  - See [`database.md`](database.md) for models and relationships defined in `frontend/prisma/schema.prisma`.

- **Integrate with the HTTP API**
  - Use [`api-reference.md`](api-reference.md) for endpoint details, request/response shapes, and auth requirements.

- **Deploy sploink**
  - See [`deployment.md`](deployment.md) for deployment patterns, build commands, and environment considerations.

- **Contribute features or fixes**
  - Read [`contributing.md`](contributing.md) for development workflow and coding conventions.

- **Debug common issues**
  - Start with [`troubleshooting.md`](troubleshooting.md) for symptom → cause → fix guidance.

For additional background, the original docs (`introduction.md`, `usage.md`, `llm-gateway.md`) remain available and are linked from the sidebar in the in-app `/docs` view.

---

## Security and proprietary logic

- **Secrets**: Real credentials must live only in local or hosted `.env*` files (for example, a root `.env` and optionally `frontend/.env.local`) and must not be committed. This repo’s `.gitignore` already ignores `.env*` and `backend/.env`.
- **Proprietary logic**: sploink’s internal scoring, analysis, and signal computation live in modules under `backend/src/lib/**` and `frontend/src/lib/**`. These docs describe only the public interfaces (APIs, models, and configuration), not the internal formulas, thresholds, or heuristics.

