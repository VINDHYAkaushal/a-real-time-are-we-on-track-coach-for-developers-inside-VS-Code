# Framework

## Overview

The framework is a web application that lets developers connect a GitHub account and obtain a shareable profile. Profiles are available at a public URL and can be used to display identity and score data.

## Features

- **Public profile pages** — Each user has a profile at `/{username}` that can be shared.
- **Score API** — Fetch score and sub-score data for any username via a public HTTP endpoint.
- **GitHub sign-in** — Authentication using NextAuth with the GitHub provider.
- **Snapshot generation** — Authenticated users can generate or refresh their profile from selected repositories.
- **Lead capture** — Submit an email via a public API endpoint.

## Installation

```bash
git clone <repository-url>
cd <repository>/frontend
npm install
```

Create a `.env.local` in the `frontend` directory with the required environment variables (see [Quickstart](docs/quickstart.md)).

```bash
npm run dev
```

The application runs at `http://localhost:3000` by default.

## Quick Example

**Fetch score data for a username**

```bash
curl "https://your-domain.com/api/score/octocat"
```

**Submit a lead**

```bash
curl -X POST "https://your-domain.com/api/leads" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'
```

## Documentation

| Document | Description |
|----------|-------------|
| [Introduction](docs/introduction.md) | What the framework is and what you can do with it |
| [Quickstart](docs/quickstart.md) | Installation and basic setup |
| [Usage](docs/usage.md) | Common usage patterns and workflows |
| [API Reference](docs/api-reference.md) | Public endpoints, request/response shapes, and configuration |
