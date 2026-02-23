# Backend

This folder contains server-side logic that is shared by API routes and other server processes.

Today, the app’s HTTP endpoints live in the Next.js app (`frontend/src/app/api/**`), but the
heavyweight server-only logic (GitHub snapshot generation + snapshot persistence) lives here to
keep a clean separation between frontend UI and backend computation.

