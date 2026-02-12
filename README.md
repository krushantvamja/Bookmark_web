# Smart Bookmark App

Private bookmark manager built with:
- Next.js (App Router)
- Supabase Auth (Google OAuth only)
- Supabase Postgres + Realtime
- Tailwind CSS

## Submission Links
- Live Vercel URL: `ADD_YOUR_VERCEL_URL_HERE`
- GitHub Repo: `ADD_YOUR_GITHUB_REPO_URL_HERE`

## Features
- Google OAuth login only (no email/password forms)
- Add bookmarks (`title` + `url`)
- Bookmarks are private per user (RLS enforced)
- Realtime updates across tabs without refresh
- Delete your own bookmarks

## Local Setup
1. Install dependencies:
```bash
npm install
```

2. Create `.env.local` from `.env.example` and fill values:
```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

3. In Supabase SQL Editor, run:
- `supabase/schema.sql`

4. In Supabase dashboard:
- Enable Google provider: Auth -> Providers -> Google
- Add Site URL:
  - `http://localhost:3000`
  - your Vercel production URL
- Add Redirect URLs:
  - `http://localhost:3000/auth/callback`
  - `https://YOUR_VERCEL_DOMAIN/auth/callback`

5. Run locally:
```bash
npm run dev
```

## Deploy to Vercel
1. Push this project to a public GitHub repo.
2. Import that repo in Vercel.
3. Set environment variables in Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy.
5. Add your Vercel URL in Supabase Auth settings (Site URL + Redirect URL).

## Database Security
`supabase/schema.sql` enables Row Level Security and policies so each user can only:
- `SELECT` their own rows
- `INSERT` rows where `user_id = auth.uid()`
- `DELETE` their own rows

This ensures User A cannot read or delete User B bookmarks.

## Problems Faced and Solutions
1. OAuth redirect/session handling in Next.js App Router:
   - Problem: after Google login, session cookies were not reliably finalized without explicit callback handling.
   - Solution: implemented `/auth/callback` route and used `exchangeCodeForSession`.

2. Realtime duplicate entries in same tab:
   - Problem: local insert + realtime INSERT event can both add the same row.
   - Solution: dedupe bookmarks in state by `id` before adding.

3. TypeScript env var type errors:
   - Problem: `process.env.*` values are `string | undefined` and broke Supabase client type checks.
   - Solution: added strict `requireEnv` helper that validates and returns `string`.
