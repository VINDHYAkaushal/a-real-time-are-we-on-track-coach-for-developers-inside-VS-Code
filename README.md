DevPulse / Sploink MVP — a **one-page, monochrome builder card** powered by **verified GitHub telemetry**.

## Getting Started

### 1) Configure env

Copy `.env.example` → `.env` and fill in values.

### 2) Set up the database

```bash
npx prisma migrate dev
```

### 3) Run the dev server

```bash
npm run dev
```

Open `http://localhost:3000`, connect GitHub, then click **Generate / Update card**.

Your public card renders at:
- `/u/<github-username>`

```bash
npm run dev
```

## Notes

- **GitHub data**: fetched via OAuth token + GitHub GraphQL API (no scraping).
- **BuildScore**: transparent weights live on the `/u/<username>` page.
