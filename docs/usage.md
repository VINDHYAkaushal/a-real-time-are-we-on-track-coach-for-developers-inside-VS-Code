# Usage

## Developer workflows

### Viewing a public profile

Profiles are served at `/{username}` where `username` is the GitHub login. Open the URL in a browser or embed it in an iframe. No authentication is required.

### Fetching score data

Use the Score API to get score and sub-scores for any username. Useful for dashboards, badges, or third-party integrations.

```bash
curl "https://your-domain.com/api/score/octocat"
```

Response includes `username`, `avatarUrl`, `buildScore` (total, max, percentile), `subScores` (consistency, velocity, depth, breadth, community with score, max, weight, percentile), and `calculatedAt`. See [API Reference](api-reference.md) for the full response shape.

### Submitting a lead

Send a POST request with a valid email to capture a lead (e.g. waitlist).

```bash
curl -X POST "https://your-domain.com/api/leads" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'
```

Success response: `{"ok":true}`. Errors return an appropriate HTTP status and message.

### Generating a snapshot (authenticated)

After signing in with GitHub, you can generate or refresh your profile data:

1. **Automatic (top repos)** — POST to `/api/snapshot/generate` with no body (uses the top 12 most recently updated repos).
2. **With repo selection** — GET `/api/github/repos` to list repos, then POST to `/api/github/selection` with `{"repos":["owner/repo1","owner/repo2",...]}`.

All of these require a valid session cookie. After a successful run, the response includes `profileUrl` (e.g. `/{username}`).

### Checking snapshot status (authenticated)

GET `/api/snapshot/status` returns whether the current user has a snapshot, the profile URL, and when it was last computed. Requires a valid session.

## Common usage patterns

### Embedding score in another site

Call the Score API from your backend or frontend and render the returned `buildScore` and `subScores` as you like (e.g. badge, card).

### Linking to a profile

Link users to `https://your-domain.com/{username}` so they can view the full profile page.

### Custom auth pages

The framework uses NextAuth. You can point `authOptions.pages.signIn` and `authOptions.pages.error` to your own routes so sign-in and errors use your UI.

## Public interfaces

When integrating with the API, you can rely on these response shapes:

- **Score API** — `username`, `avatarUrl`, `buildScore` (total, max, percentile), `subScores` (per dimension: score, max, weight, percentile), `calculatedAt`.
- **Snapshot status** — `hasSnapshot`, `profileUrl`, `latestComputedAt`.
- **Snapshot generate / selection** — `ok`, `profileUrl`.
- **GitHub repos** — `repos` array of `{ id, name, full_name, private, html_url, description, updated_at }`.

See [API Reference](api-reference.md) for exact types and status codes.
