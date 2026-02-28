# Introduction

## What is the framework?

The framework is a web application that provides developer identity profiles. Developers connect their GitHub account and receive a shareable profile page. The profile is available at a stable URL and can be used to showcase identity and score data.

## What can developers do with it?

- **Create and share a profile** — Sign in with GitHub, generate a profile, and share the link (`/{username}`).
- **Fetch score data** — Use the public Score API to retrieve score and sub-scores for any username (e.g. for embeds or dashboards).
- **Capture leads** — Send emails to the lead capture endpoint for waitlists or signups.
- **Customize authentication** — Configure GitHub OAuth (client ID, secret, scopes) and session behavior via environment variables and NextAuth options.

## Benefits

- **Public profile URLs** — Each user gets a canonical profile URL suitable for sharing.
- **REST API** — Score and lead endpoints are HTTP-based and can be called from any client.
- **GitHub-backed** — Profiles are tied to GitHub identity and repository selection.
- **Configurable** — Run the application with your own GitHub OAuth app and PostgreSQL database (see [Quickstart](quickstart.md)).
