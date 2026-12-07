# Supabase setup

1. Create a Supabase project. In SQL Editor, run `migrations/202612070001_accounts.sql` once. Alternatively, link this directory with the Supabase CLI and run `supabase db push`.
2. Copy `.env.example` to `.env.local` in the project root and fill in the project URL and **publishable** key from the project's Connect dialog. Never put a secret/service-role key into a Vite variable.
3. In Authentication → Providers, enable Email. Keep email confirmation enabled. Set a minimum password length of at least 8 in the password settings.
4. In Authentication → URL Configuration, set the production Site URL and add `http://127.0.0.1:5173/` (and `http://localhost:5173/` if used) to Redirect URLs. Add the exact production URL before deployment. This app redirects confirmations and recovery links to its current origin/path.
5. Restart `npm run dev`. Register an account, confirm the email, and sign in. Configure custom SMTP before public launch; the default email service is intended for testing and has restrictions.

## Data model

- `auth.users`: Supabase manages passwords, email verification, and sessions.
- `public.profiles`: one private profile per user, created by a signup trigger. Only the owner can read it or change `display_name` (up to 40 Unicode characters).
- `public.game_progress`: private progress by user, puzzle date, and schedule version. Progress is written through `save_game_progress`, which derives user ownership from `auth.uid()` and only permits an identical attempt sequence to be extended. The RPC validates dates, the 31-letter lowercase Macedonian alphabet, five-letter guesses, and the six-attempt limit.

Guest history remains in its original browser storage. Each account has a separate local cache and retrieves cloud history after sign-in. Guest history is not automatically attributed to an account. Failed writes remain cached, with a retry control. A cloud conflict prefers the first saved attempt sequence; reload/retry to retrieve the canonical history. Synchronization happens on login, local progress changes, and explicit retry, rather than in real time.

The starter schedule is `v1`. Keep its answer order stable. These are personal saved games, not competitive verified scores: dictionary membership and wins are calculated in the client. A future leaderboard should validate submissions server-side.

## Verify against a real project

- Register and confirm a user; check a corresponding profile exists.
- Sign in, play a valid guess, reload, and confirm the guess persists.
- Sign in on a second device and confirm progress loads.
- Sign out, then sign in as a different user: no history or profile from the first account should appear.
- Request a password reset; follow its email link and set a new password.
- With user A's authenticated JWT, attempt to select user B's profiles/progress via the API: no rows should be returned. An attempt to update B's profile must not change it.
- Direct table inserts/updates to `game_progress` should be denied. RPC writes must use the caller's user ID automatically; shortened/conflicting sequences must leave the saved sequence intact.

Run the local logic tests with `npm test`. Live authentication, RLS, and email delivery require the configured project and migration.


## Global leaderboard and personal milestones

Run `migrations/202612070002_community.sql` in SQL Editor after the accounts migration. It is a one-time migration: do not rerun it after it has succeeded. It seeds all 13,267 accepted guesses and the original 87-word v1 answer order into a private schema. Migration 003 extends the schedule as described below.

The global board has daily, Monday-based weekly, and all-time filters using Europe/Skopje dates. Win points are `7 - attempts`; losses score zero. Ties are ordered by points, wins, then fewer total attempts, with identical totals sharing a rank. The top 50 entries plus the caller's own position are returned. Only explicitly opted-in profiles appear; change the checkbox under My Profile and save. Public data includes display names and aggregate statistics, not email addresses, IDs, answers, or guess history.

Private triggers validate dictionary membership, reject guesses following a solve, and compute scores from the server's frozen answer schedule. Ranked results are immutable and only recorded for games completed on their puzzle date. Existing historical progress is not backfilled into rankings. Personal milestones are derived from all saved personal games, including older games. Milestones cover 1/10/50/100 wins, 3/7/30-day streaks, and a solve in at most two attempts.

This remains a casual leaderboard: the static frontend still contains the answer pool, and clients can automate valid submissions. Server-calculated scores prevent arbitrary points and duplicate results, but do not prove a player solved without assistance. Stronger competition would require server-delivered puzzles and per-attempt submission, rate limits, and abuse controls.

`npm test` includes isolated PostgreSQL tests using PGlite; these apply all migrations to an in-memory database and check scoring, immutable daily results, ties, date filters, top-50/self rankings, profile opt-in, private table permissions, and row-level ownership. No live Supabase data is used. Authentication emails and the deployed database still require live checks after the migration is applied.


## Expanded answer pool (migration 003)

After migrations 001 and 002, run `migrations/202612070003_expanded_answers.sql` once. The migration leaves the legacy 87-word table intact and creates a private 579-word expanded pool. A private date-based resolver keeps the original daily answers through 2027-03-03, then uses the expanded order beginning 2027-03-04. The existing progress validator and scoring trigger call this resolver, preserving the `v1` history format and all prior results.

Apply this migration before 2027-03-04 to avoid client/server disagreement for new daily puzzles. Practice uses all 579 explained targets immediately and does not call the database. Database regression tests compare every answer in two full cycles against the client resolver and check the legacy schedule is unchanged. Future pool changes must preserve prior dates and update both the client and database schedule explicitly.
