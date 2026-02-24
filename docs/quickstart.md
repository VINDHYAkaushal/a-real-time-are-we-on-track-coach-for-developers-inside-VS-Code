# Quickstart

## Installation

1. Clone the repository and go to the application directory:

   ```bash
   git clone <repository-url>
   cd <repository>/frontend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env.local` file in the `frontend` directory.

## Environment variables

Set these in `.env.local` before running the application:

| Variable | Description |
|----------|-------------|
| `NEXTAUTH_URL` | Full URL of the app (e.g. `http://localhost:3000` for local dev). |
| `NEXTAUTH_SECRET` | Secret used to sign cookies and tokens. |
| `GITHUB_CLIENT_ID` | GitHub OAuth app Client ID. |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app Client Secret. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key. |

### GitHub OAuth app

Create a GitHub OAuth App and set the Authorization callback URL to:

`{NEXTAUTH_URL}/api/auth/callback/github`

Use the app’s Client ID and Client Secret for `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

## Run the application

```bash
npm run dev
```

The app is available at `http://localhost:3000` (or the port shown in the terminal).

## Basic usage

1. **Sign in** — Open the app and sign in with GitHub. After sign-in you are redirected to the welcome flow and then to your profile.
2. **View your profile** — Your profile is at `/{your-github-username}`.
3. **Generate or refresh profile** — Use the snapshot endpoints (see [API Reference](api-reference.md)) with a valid session to generate or update your profile from selected repositories.
4. **Fetch score data** — Call `GET /api/score/{username}` to get score and sub-scores for any user (no authentication required).

Example:

```bash
curl "http://localhost:3000/api/score/your-username"
```
