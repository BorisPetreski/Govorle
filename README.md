# Говорле · Govorle

A Macedonian word game built with React, TypeScript, Vite, and Supabase. Guess a five-letter Cyrillic word in six attempts, play a daily puzzle, or keep going in unranked practice mode.

Govorle is an independent project inspired by Wordle. It is not affiliated with The New York Times or the official Macedonian dictionary.

## Features

- **Daily puzzle:** the same answer for everyone, changing at midnight in `Europe/Skopje`.
- **Practice mode:** unlimited rounds, shuffled targets, and a separate locally saved session. Practice does not affect daily statistics, streaks, rankings, or milestones.
- **Macedonian input:** all 31 Cyrillic letters, an on-screen keyboard, physical keyboard input, and Unicode NFC normalization for letters such as Ѓ and Ќ. Repeated letters are scored according to their occurrence count.
- **Word explanations:** a short Macedonian meaning and usage example after completing a puzzle, with a link to the official dictionary.
- **Accounts:** email/password signup, email confirmation, sign-in, password recovery, and a profile with a корисничко име.
- **Cloud progress:** account-specific saved daily games, with local caching and retry controls. Guest progress remains separate.
- **Global leaderboard:** daily, weekly, and all-time rankings, with optional public participation.
- **Personal milestones:** eight achievements covering wins, consecutive-day streaks, and quick solves.
- **Sharing and accessibility:** spoiler-free emoji results, dark theme, high-contrast colors, reduced-motion support, and labeled controls.

## Word lists: 13,267 guesses, 579 answers

These are deliberately separate lists:

| Data | Current size | Purpose |
| --- | ---: | --- |
| `MK-dict.txt` | 261,460 source entries | Original downloaded word list |
| `words-5-mk.txt` | 13,267 unique entries | Accepted five-letter guesses |
| `answerCandidates` in `src/game.ts` | 579 words | Targets for daily and practice games |
| `src/definitions.ts` + `src/expandedDefinitions.ts` | All 579 answers covered | Editorial meanings and examples |

**All 13,267 entries are accepted as guesses; 579 can currently be answers.** The 492 added answers are individually authored entries with a meaning, grammatical label, and example. Automated checks require every target to have exactly five normalized Macedonian Cyrillic letters, appear in the source list, be unique, and have an explanation. This is a curated selection, not the complete Macedonian vocabulary or a professionally certified dictionary.

The original first 87 daily puzzles are preserved through **March 3, 2027**. The first added word follows on **March 4, 2027**; the complete 579-word cycle runs before repeating. Practice immediately uses the larger pool, excluding the current daily answer (578 eligible targets). Older saved practice queues refresh to include the new words while preserving the active round.

The source list comes from [whoeverest/macedonian-words](https://github.com/whoeverest/macedonian-words). It is **not an export from the official Macedonian dictionary** and can include names, inflected forms, rare words, and mistakes. Further linguistic review and vocabulary expansion are ongoing work.

Explanations are original Govorle editorial text, not quotations from the official dictionary or exhaustive definitions. The [official dictionary](https://makedonski.gov.mk/) is linked as an external reference.

To regenerate the accepted-guess list with Python 3:

```sh
python extract_words.py
```

The extractor normalizes text, keeps exactly five Macedonian Cyrillic letters, removes duplicates, and sorts in Macedonian alphabetical order.

## Run locally

Use **Node.js 22 or newer** and npm. Python is only needed to regenerate the word list.

```sh
git clone git@github.com:BorisPetreski/Govorle.git
cd Govorle
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. The project works as a guest-only game without Supabase configuration.

Use a Macedonian keyboard layout or the on-screen keyboard. Latin transliteration is not automatically converted to Cyrillic.

## Use on a phone

The layout supports narrow portrait screens and landscape play, including all 31 touch keyboard letters, a larger Enter key, safe-area spacing for notches, and scrollable dialogs that follow the visible viewport. Very small screens can scroll rather than clipping controls. Practice and daily games keep separate progress when switching modes.

For local testing, connect the phone and computer to the same Wi-Fi network and run:

```sh
npm run dev:lan
```

Open the **Network** URL printed by Vite on the phone, such as `http://192.168.1.20:5173`. A phone's `localhost` points to the phone itself, so use the computer's network address. For login confirmation and password recovery during LAN testing, add that exact origin/path to the Supabase redirect allowlist. Production should use HTTPS.

On supported mobile browsers, sharing opens the system share sheet. Otherwise it copies the result, or provides selectable text if clipboard access is unavailable, including on an HTTP LAN connection.

## Configure Supabase

### 1. Add the public project configuration

Create `.env.local` in the project root using `.env.example`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Find these values in your Supabase project's Connect dialog. The client also accepts `VITE_SUPABASE_ANON_KEY` for a legacy anonymous key.

Vite exposes `VITE_` variables to the browser. Use a **publishable or anonymous key**, never a secret key, service-role key, or database password. `.env.local` is ignored by Git. Restart the development server after changing it.

### 2. Create the database tables and functions

Run these migrations **once, in order**, in Supabase's SQL Editor:

1. [`202612070001_accounts.sql`](supabase/migrations/202612070001_accounts.sql) — profiles, private daily progress, signup trigger, ownership policies, and the progress-saving function.
2. [`202612070002_community.sql`](supabase/migrations/202612070002_community.sql) — leaderboard opt-in, private word data, server scoring, immutable daily ranked results, and the leaderboard function.
3. [`202612070003_expanded_answers.sql`](supabase/migrations/202612070003_expanded_answers.sql) - expanded answer pool and date-based server schedule matching the client.

If earlier migrations are already applied, run only the remaining ones in order. These migrations are not designed to be rerun after success. You can also apply them with the Supabase CLI after linking the project.

The expanded practice pool and explanations work locally. Apply migration 003 before March 4, 2027, to keep daily cloud scoring aligned with the expanded client schedule.

### 3. Configure authentication

In the Supabase dashboard:

- Enable the Email provider and keep email confirmation enabled.
- Set a minimum password length of at least eight characters.
- Under URL Configuration, set the production Site URL and allow the exact confirmation/recovery redirect URLs. For local development, add `http://127.0.0.1:5173/`; add `http://localhost:5173/` if you use that hostname.
- Configure custom SMTP before a public launch; the default email service has testing restrictions.

Register an account, confirm its email, and sign in. To appear in rankings, enable public participation in **Мој профил** and save the profile.

See [`supabase/README.md`](supabase/README.md) for the data model and live verification checklist.

## Progress, privacy, and scoring

### Saved games

Guest daily history is saved in `govorle-history-v1` in browser storage. Each signed-in account uses a separate local cache and retrieves its own Supabase history. Guest history is not automatically imported into an account.

Cloud writes can only extend an existing matching guess sequence. A conflicting device cannot shorten or replace it. Failed writes stay in the local cache; use the retry control to sync again. Cloud progress is loaded on sign-in and explicit retry, rather than continuously across devices.

Practice uses `govorle-practice-v1`, stays on the current device, and is never submitted as daily progress. Settings are also saved locally. Clearing browser data removes local-only history and settings.

### Leaderboard

| Outcome | Points |
| --- | ---: |
| Win in 1 attempt | 6 |
| Win in 2 attempts | 5 |
| Win in 3 attempts | 4 |
| Win in 4 attempts | 3 |
| Win in 5 attempts | 2 |
| Win in 6 attempts | 1 |
| Loss | 0 |

Only games completed on their puzzle date, after ranking is enabled in the database, create ranked results. Historical games are not backfilled. Each user has at most one immutable ranked result per day.

Periods use Skopje time; weeks start on Monday. Rankings sort by total points, then wins, then fewer total attempts. Identical totals share a rank. The board returns the top 50 entries plus your own position if you are below them.

Public participation is off by default. The board exposes only opted-in display names and aggregate results, not email addresses, account IDs, answers, or guess history. Turning participation off hides the profile from the board.

Personal milestones use saved personal games, including older games: first win, 10/50/100 wins, 3/7/30-day winning streaks, and a solve in at most two attempts.

## Development and testing

```sh
npm test             # Game, history, vocabulary, practice, and database checks
npm run build        # TypeScript checking and production build
npm run preview      # Serve the production build locally
npm run test:mobile  # Mobile viewport, touch input, dialog, and sharing checks
```

The test suite includes an isolated PostgreSQL engine through PGlite. It applies all three migrations and checks scoring, ties, date filters, public opt-in, private-table access, row-level ownership, immutable results, and client/server schedule parity across two complete cycles. It does not modify the live Supabase project.

Playwright checks the game in an actual Chromium browser at 320, 375, 390, and 412-pixel phone widths, landscape, and desktop sizes. The suite defaults to the installed Microsoft Edge browser; set `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome instead. Tests run a separate guest-mode server on port 5174 and do not contact Supabase. Authentication emails, redirect configuration, deployed database permissions, and physical-device Safari behavior still need live verification.

To use Chrome for browser tests from PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = "chrome"
npm run test:mobile
```

The current verification includes 30 logic/database tests and 24 browser checks across six viewport configurations. Browser checks cover horizontal overflow, touch targets, Cyrillic input, saved daily progress, mode switching, dialog boundaries, and manual sharing fallback.

## Project layout

```text
src/
  main.tsx                Game interface and mode switching
  game.ts                 Cyrillic normalization, scoring, dates, answer candidates
  practice.ts             Practice-round selection and restored-state validation
  usePractice.ts          Separate local practice session
  definitions.ts          Original Macedonian explanations and examples
  expandedDefinitions.ts  Additional curated answers, explanations, and examples
  schedule.ts             Date-based daily schedule with a frozen legacy period
  mobile.css              Phone/landscape layouts and safe-area handling
  WordExplanation.tsx     Post-game explanation card
  Account.tsx             Authentication and profile interface
  useAccount.ts           Supabase session lifecycle
  useHistory.ts           Per-account local caching and cloud sync
  history.ts              History validation and conflict merging
  Community.tsx           Leaderboard and milestone interface
  achievements.ts         Personal milestone and streak calculations
  supabase.ts             Optional Supabase client configuration
  *.test.ts               Regression tests
supabase/
  migrations/             Accounts and community SQL migrations
  README.md               Database setup and live checks
tests/mobile/             Playwright viewport and touch-input checks
playwright.config.ts      Browser test configuration and isolated dev server
extract_words.py          Five-letter word extraction script
MK-dict.txt               Upstream source list
words-5-mk.txt            Accepted guesses
```

## Deployment

Build with `npm ci` followed by `npm run build`, and serve the generated `dist/` directory on a static host. Supply the public Supabase environment variables at build time and add the deployed URL to Supabase's allowed authentication redirects. Environment changes require a rebuild.

No application server is required for the current interface. Supabase provides authentication and the database functions.

## Current limitations and contribution notes

- **Vocabulary review:** the 579-target pool has complete editorial explanations but still benefits from Macedonian-language review. The broader accepted-guess list also needs cleaning.
- **Schedule consistency:** preserve the frozen legacy pool, and keep `schedule.ts`, the expanded answer order, and the private database schedule aligned. Future vocabulary changes require a date-safe schedule update and a database migration; changing array length alone can change future puzzles.
- **Explanation coverage:** add an explanation and example for each new target; a test checks that all answer words have one.
- **Competitive integrity:** points are calculated on the server and duplicate results are prevented, but the static frontend still contains the answer pool. This is a casual leaderboard, not a cheat-proof competition. Stronger controls require server-delivered puzzles and per-attempt submission.
- **Content provenance:** links to the official dictionary do not make the imported word list or Govorle explanations official.
- **Licensing:** this repository does not currently declare a project-wide license. Check the upstream word-list rights before redistribution or public release; do not assume public availability grants unrestricted reuse.

Keep private keys, `.env.local`, generated builds, dependencies, and Git metadata backups out of commits.
