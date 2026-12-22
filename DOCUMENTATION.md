# VOW — Technical documentation

Central technical and functional reference. Everything here was checked against the code on 2026-12-13. Items that could not be verified are marked **Unknown**. Instructions for Claude Code live in `CLAUDE.md`; product positioning in `PRODUCT.md`; the design system in `DESIGN.md`.

- Live site: https://vow-unlf.onrender.com (landing) and https://vow-unlf.onrender.com/vow (app; a Render rewrite serves `app.html`, which also stays reachable directly)
- Repository: https://github.com/amine2001/vow, branch `main`

---

## 1. Overview and objectives

VOW is a personal-discipline app, in French, for people who want to keep their commitments. It brings together daily tasks and routines, a weekly planning, habits, SMART goals, online certifications, a budget, a journal, a focus timer and a "Discipline" tracker, plus an AI coach called Olivia that can act on the user's data.

Product commitments that shape the code (from `PRODUCT.md`):
- **Fair leaderboard**: the most consistent person wins, not the one who logs the most. Scores are computed by the server, with daily caps.
- **All-in-one**: one place for the day, the week, goals and money.
- **No fake evidence**: no invented testimonials or numbers.

## 2. Architecture

```
Browser (public/)                    Supabase project ieuniombabjkoinwhroj          Groq
─────────────────                    ─────────────────────────────────────          ────
index.html  landing page
app.html    the app ───────────────▶ Auth: email + password, 6-digit code (OTP)
  js/app/*.js ─────────────────────▶ Postgres + Row Level Security, RPC functions
              ─────────────────────▶ Edge Function "coach" ────────────────────────▶ chat models, model list
                                       (secret GROQ_API_KEY, daily cap)
                                     SMTP: Brevo (sign-up codes)
CDN (jsDelivr): supabase-js 2.120.0, Chart.js 4.4.1, pinned with SRI hashes
```

- There is **no application server**. Render serves static files; all logic runs in the browser.
- The browser talks to Supabase directly with the user's session. Access control is done by **RLS** in Postgres, not by the client.
- Groq is reached **only** through the `coach` Edge Function, so the key never reaches the browser.
- No build step, no package manager, no framework, no test suite, no linter.

## 3. Repository layout

| Path | Served? | Purpose |
|---|---|---|
| `public/index.html`, `public/css/landing.css`, `public/js/landing.js` | yes | Landing page (English by default, French via `data-fr` attributes) |
| `public/app.html`, `public/css/app.css` | yes | App shell and styles |
| `public/js/app/` | yes | App code (§4) |
| `public/landing/img/`, `public/brand/` | yes | Images, app icons |
| `supabase_schema.sql`, `migration_v2.sql` … `migration_v9.sql` | no* | Database setup (§6, §11) |
| `verify_migrations.sql` | no* | Read-only check of the live database state (§11) |
| `verify_policies.sql` | no | Read-only check of RLS, policies and function rights (§11) |
| `supabase/functions/coach/index.ts` | no (deployed to Supabase) | AI relay (§8) |
| `emails/confirm-signup.html` | no* | Sign-up email template, pasted into Supabase |
| `ascend-sync/` | no* | Chrome extension (Manifest V3) that imports Coursera programs |
| `design-demos/` | no* | Static design explorations |
| `.claude/skills/`, `.impeccable/` | no* | Design tooling for Claude Code (Impeccable, Emil Kowalski skills) |

\* Was reachable on the live site from old root-publish deploys until the 2026-12-13 cleanup; now 404 (§13).

## 4. Front end

### 4.1 Script loading order

`public/app.html` loads, in this order: supabase-js and Chart.js (CDN), then

```
config → icons → utils → supabase → auth → onboarding → progress → shell →
views/today → views/stats → views/goals → views/habits → views/journal → views/learn →
views/money → views/focus → views/gym → coach-agent → views/planning → coach-chat → views/settings → boot
```

They are classic scripts sharing **one global scope**. A function declared in a later file can be called at run time, but not at load time. Top-level code runs only in `boot.js` (`boot()`), after everything is loaded. **Keep this order** when adding files.

### 4.2 Files

| File | Responsibility |
|---|---|
| `config.js` | `CONFIG`: Supabase URL, publishable key (public by design), default AI model |
| `icons.js` | Line icon set `I` and `ic(name, size, stroke)` |
| `utils.js` | `$`, `$$`, `esc`, `safeUrl`, `md` (safe mini-markdown), dates (`localDate`, `addDays`, `toMin`, `fromMin`, `fmtTime`), `toast` |
| `supabase.js` | `q()` query wrapper (toasts and throws on error), `boot()`, auth state listener |
| `auth.js` | Login, detailed sign-up (name, country, birth date, gender), OTP code screen, resend countdown, error messages |
| `onboarding.js` | `obState()`, onboarding questionnaire, `loadAll()`, `start()` |
| `progress.js` | Habit schedules, skips, streaks; goal progress and pace; client XP mirror; ranks; badges |
| `shell.js` | Sidebar and tabs, `render()`, modals and sheets, `ask()` confirm dialog, icon picker |
| `views/*.js` | One page each, registered as `VIEWS.<name> = () => {...}` rendering into `#main` |
| `coach-agent.js` | Groq calls through the `coach` function, model fallback, tools, `snapshot()`, `coachPrompt()`, `runAgent()` |
| `coach-chat.js` | Chat bubble and panel, message rendering, voice input, sending |
| `boot.js` | Minute timer (day change, refresh of Aujourd'hui), timer resume, calls `boot()` |

### 4.3 State and data access

- `S` holds all user data in memory: `profile`, `goals`, `milestones`, `habits`, `logs`, `tasks`, `journal`, `focus`, `programs`, `courses`, `lessons`, `money`, `recurring`, `chat`, `rhythm` (wake and sleep times).
- `loadAll()` reads 14 tables at start (`profiles`, `goals`, `milestones`, `habits`, `habit_logs`, `journal_entries`, `focus_sessions`, `ai_messages` (last 200), `tasks`, `programs`, `courses`, `lessons`, `money_tx`, `money_recurring`).
- Writes follow one pattern: `await q(sb.from(table).insert|update|delete(...).select().single())`, then update `S`, then `render()`.
- Navigation uses the URL hash with French routes (`#aujourdhui`, `#planning`, `#statistiques`, `#argent`, `#reglages`…), mapped in `shell.js` (`ROUTES`, `ROUTE_ALIASES`).
- Local browser storage (`ls`) keeps UI preferences only: theme, timer, chosen model `groq_model`, some toggles.

### 4.4 Rendering and security conventions

- HTML is built with template strings and `innerHTML`. Every user value goes through `esc()`; links through `esc(safeUrl(url))`.
- The Content-Security-Policy `<meta>` of both pages forbids inline scripts and `on*=` attributes: events are bound in JS after rendering.
- Inline `style=""` attributes are allowed (`style-src 'unsafe-inline'`).

## 5. Features and business rules

| Page | View | Main rules |
|---|---|---|
| Aujourd'hui | `today` | Tasks and habits of the day grouped by moment (matin, après-midi, soir); one "À faire maintenant" item; quick-add field parses a task ("Réunion 14h 1h") or money ("45 dh café", "+3000 salaire"); overdue tasks can be moved to today |
| Planning | `planning` | Week grid. Green blocks are **occupations**. Free time = waking hours (onboarding wake/sleep, default 7:00–23:00) − occupations − timed tasks. A column runs 20:00 the evening before → 20:00. Tasks during an occupation are flagged. Stored in `profiles.settings.planning` |
| Statistiques | `dashboard` | KPIs, charts (Chart.js), life wheel, badges, leaderboard |
| Objectifs | `goals` | SMART goals with milestones; progress = share of milestones done; pace vs target date |
| Habitudes | `habits` | Days of the week, moment of day, check-in, skip, streak and best streak, archive |
| Journal | `journal` | Mood, energy, gratitude, text; AI analysis of the last 14 days |
| Formations | `learn` | Programs → courses → lessons; weekly minutes target; pace; Coursera import via `ascend-sync` (dedup by `external_id`) |
| Argent | `money` | Expenses, income, fixed charges; month balance, remaining budget, daily budget, savings |
| Focus | `focus` | Pomodoro timer (focus/break), sessions saved to `focus_sessions`, optionally linked to a program |
| Discipline | `nofap` | Urge logging (`urge_logs`) and streak |
| Gym | `gym` | **Weight tracker** at the top: add a weigh-in for today or one of the last 30 days (one per date, 20–400 kg, a second entry on the same date replaces it; delete with undo). Shows the last weight, the change since the previous weigh-in in kg and %, green when it goes up and red when it goes down, and a line chart (1 mois / 3 mois / 1 an / Tout) coloured the same way over the period. Saved in `profiles.settings.weight` (`[{ d, kg }]`). Below it, the fixed 7-day plan, Monday → Sunday: muscle groups per day (Pectoraux, Dos, Épaules, Bras, Jambes, Abdos, Cardio, Full body, or Repos, which excludes the others) and a free note (600 characters max) for exercises; shown as a table (Jour, Séance, Heure, Durée, Exercices; Durée and Exercices hidden under 640 px; today marked in lime); a row or its pencil button opens an edit sheet (`gymEdit`). Saved in `profiles.settings.gym` (array of 7 `{ g, n }`), no migration. A training day can have a start time (05:00–23:45, 15-minute steps) and a duration (30 min – 3 h, default 1 h): `{ g, n, s:'HH:MM', d }`. On the Planning page a timed session is a read-only dashed block at that time, every week (`plGym()`); it removes that time from free time (`plFree`, so also from Olivia's slot search) and is listed as occupied in the coach's planning view (`plCoachView`). A session from 20:00 goes to the next column (planning days run 20:00 → 20:00). A day without a time, or a rest day, shows as a label under the day header. Clicking either opens Gym |
| Réglages | `settings` | Profile name, coach name and style, focus goal, theme, life wheel, JSON export, logout |

### Points, ranks and leaderboard
- XP is computed **on the server** by `vow_xp()` (migration v7), per day, with caps: habits 10 pts (max 5/day), tasks 15 (max 4/day, at least 15 min, done within ±1 day of their date), focus 1/min (max 120/day, 180 per session), urges 10 (max 3/day), journal 5 (1/day), milestones 20 (max 2/day), lessons 10 (max 3/day); 250 per day in total; +100 for a goal completed at least 7 days after creation (once per week).
- Completion dates (`done_at`, `completed_at`, `created_at`) are stamped by triggers with the server clock, so they cannot be back-dated.
- **Regularity** (`vow_regularity`) = commitments kept / commitments due this week (scheduled habits + planned tasks; today counts only what is done).
- `refresh_my_score()` writes the user's own leaderboard row. Users can read all rows and delete their own (leave), but cannot write scores.
- `progress.js` holds a client copy of the XP rules for instant display; the server value is the reference.

## 6. Database

### 6.1 Tables

| Table | Key columns | Added in |
|---|---|---|
| `profiles` | `id` (= auth user), `display_name`, `life_wheel`, `settings` (JSON: coach, focus goal, planning) | schema |
| `goals` | `title`, `description`, `why`, `category`, `priority`, `target_date`, `progress`, `status`, `completed_at` | schema |
| `milestones` | `goal_id`, `title`, `done`, `position`, `done_at` (v7) | schema |
| `habits` | `name`, `category`, `color`, `archived`, `icon`, `time_of_day`, `days` (v2) | schema |
| `habit_logs` | `habit_id`, `log_date`, `skipped` (v2) | schema |
| `journal_entries` | `entry_date`, `mood`, `energy`, `gratitude`, `content` | schema |
| `focus_sessions` | `minutes`, `label`, `program_id` (v3) | schema |
| `ai_messages` | `role`, `content` | schema |
| `tasks` | `title`, `task_date`, `start_time`, `duration`, `done`, `icon`, `color`, `done_at` (v7) | v2 |
| `programs`, `courses`, `lessons` | certifications; `external_id` on courses and lessons (v4) | v3 |
| `money_tx`, `money_recurring` | transactions, fixed charges | v5 |
| `leaderboard` | `display_name`, `xp`, `week_xp`, `kept`, `commitments`, `regularity` | v6, v7 |
| `urge_logs` | `created_at` | v7 |
| `member_info` | `first_name`, `last_name`, `country` (ISO 2), `birth_date`, `gender` | v8 |
| `onboarding` | `focus_areas`, `main_obstacle`, `discipline_level`, `wake_time`, `sleep_time`, `main_goal`, `heard_from`, `skipped` | v8 |
| `ai_usage` | `(user_id, day)`, `calls` | v9 |

All user tables have `user_id` referencing `auth.users` with `on delete cascade` (`profiles` uses `id`).

### 6.2 Server functions and triggers

| Name | Type | Purpose | Callable by users |
|---|---|---|---|
| `vow_stamp_done`, `vow_stamp_goal`, `vow_stamp_created` | triggers (v7) | Server-side completion and creation dates | no |
| `vow_xp`, `vow_regularity` | security definer (v7) | Scoring internals | no (execute revoked) |
| `vow_my_stats(tz)` | security definer (v7) | The caller's XP and regularity | yes |
| `refresh_my_score(tz, name)` | security definer (v7) | Upsert the caller's leaderboard row | yes |
| `vow_new_member` | trigger on `auth.users` (v8) | Copies sign-up metadata into `member_info`; errors never block sign-up | no |
| `vow_ai_hit()` | security definer (v9) | Increments and returns the caller's AI calls today (UTC) | yes (only affects own counter) |

### 6.3 Row Level Security

- Every user table: RLS on, policy `own_rows` (or `own_profile`) with `auth.uid() = user_id` for all operations, grants to `authenticated` only.
- `leaderboard`: everyone signed in can read; only the server functions write; users can delete their own row.
- `ai_usage`: users can read their own rows; only `vow_ai_hit()` writes.
- `member_info`, `onboarding`: select, insert, update own rows (no delete grant).

## 7. Authentication and onboarding workflow

1. **Sign-up** (`auth.js`, "green storm sky" screen: SVG fractal-noise clouds + glass card, Geist font, fixed colours in both themes; Google / Facebook / Apple buttons only show a "coming soon" toast, no provider is configured; the date field opens the wheel below it): first name, last name, country, birth date (swipeable day / month / year wheel, `dateWheel()` + `bindWheels()` in `auth.js`, also used by the onboarding "Toi" step; empty until all three are picked; 31 Feb snaps to the last valid day), gender (optional: two toggle buttons ♂ `homme` / ♀ `femme`; the onboarding step still offers the full list), email, password (6 characters minimum) → `signUp` with this data as user metadata. An existing email is detected (empty `identities`).
2. **Email code**: Supabase sends a 6-digit code through Brevo SMTP using `emails/confirm-signup.html` (`{{ .Token }}`). The user types it; `verifyOtp` with type `email`, falling back to `signup`. Resend allowed every 60 s.
3. **Trigger** `vow_new_member` stores the metadata in `member_info`.
4. **`start()`**: `obState()` makes sure `member_info` exists and the profile has a display name. If the `onboarding` row is missing, the questionnaire runs (steps: identity if incomplete, focus areas, obstacle, level, rhythm, goal, source; "Passer" saves `skipped`). The goal answer can create a `goals` row.
5. **App**: `loadAll()`, shell, page render, timer resume.

If the v8 tables are missing, `obState()` returns null and the app starts without onboarding.

## 8. Olivia (AI coach)

### 8.1 Request flow
1. `coachSend()` (chat) → `runAgent()` builds: system prompt `coachPrompt()` + JSON `snapshot()` of the user's data, the last 8 chat messages, the new message.
2. `groq()` posts `{ body }` to `https://<project>.supabase.co/functions/v1/coach` with the user's access token.
3. The function: rejects non-POST, checks `GROQ_API_KEY`, verifies the user with `auth.getUser()`, rejects bodies over 300 KB, calls `vow_ai_hit()` and refuses above `COACH_DAILY_LIMIT` (default 150) with `429 daily_limit`, forwards only `model`, `messages`, `temperature` (0–1), `max_tokens` (≤ 1500), `tools`, `response_format` to Groq.
4. If the model calls tools, the browser runs them with the user's own permissions and loops, up to 6 rounds.
5. The user message and reply are saved in `ai_messages`; tool results appear as green confirmation lines.

### 8.2 Tools

| Area | Tools |
|---|---|
| Tasks | `create_task`, `update_task`, `delete_task`, `find_free_slots` |
| Goals | `create_goal`, `update_goal`, `delete_goal`, `add_milestones`, `complete_milestone` |
| Habits | `create_habit`, `log_habit` |
| Other | `complete_lesson`, `add_transaction`, `add_journal_entry` |

Requests are executed immediately; deletions show an undo toast. Olivia cannot edit or delete habits, money entries or journal entries, and only sees tasks from today, the next 30 days and overdue ones.

### 8.3 Prompt rules (in `coachPrompt()`)
Reply in the language of the last message; act without asking; understand dictated corrections; short clean titles; relative dates from `date`, `weekday`, `now`; default durations (meeting 60 min, else 30); moving = editing; recurring activity = habit; never claim an action that did not run; money figures only from `money_this_month` with fixed definitions; planning semantics as in §5.

### 8.4 Models
Default `CONFIG.DEFAULT_MODEL` (`openai/gpt-oss-120b`). If Groq reports the model as missing or retired, the app fetches the model list through the function, picks a replacement by preference and remembers it in the browser. On a Groq rate limit it tries a backup model, then waits and retries if the wait is under 60 s. Daily-limit errors are shown without retrying.

### 8.5 Voice input
The mic uses the browser's speech recognition (Chrome, Edge, Safari; hidden in Firefox). The text field grows while you speak, the send button hides, 6 s of silence sends the message, tapping the mic stops without sending.

## 9. External services

| Service | Use | Configuration location |
|---|---|---|
| Supabase | Auth, database, Edge Function | Supabase dashboard; URL and publishable key in `config.js` and `ascend-sync/background.js` |
| Groq | Chat models | Secret `GROQ_API_KEY` on Supabase (not Render) |
| Brevo | SMTP for sign-up codes | Supabase → Auth → SMTP |
| jsDelivr | supabase-js, Chart.js | `public/app.html` (versions pinned, SRI) |
| Google Fonts | Inter, Space Grotesk | `<link>` in both pages |
| Render | Static hosting | Render dashboard (Publish Directory `public`) |
| Coursera | Source for the `ascend-sync` extension | Extension host permissions |

## 10. Deployment

- **Site**: pushing to `main` on GitHub triggers a Render deploy of `public/` (1–2 minutes). Responses are cached by the CDN for up to 5 minutes; users may need Ctrl+F5.
- **App address**: Render rewrite rule `/vow` → `/app.html` (Settings → Redirects/Rewrites, type Rewrite). The landing "Join us" buttons open a sign-in dialog (e-mail + password through supabase-js, loaded with SRI on first open; same session as the app, then `/vow`). Its "Sign in with Google" button only shows a "coming soon" note: the Google provider is not configured in Supabase. "Create an account" links to `/vow#signup`, which opens the app on the sign-up form. `/vow` must also be listed in Supabase Auth → URL Configuration → Redirect URLs, since sign-up sends the current page as the e-mail return link.
- **Edge Function**: from the repository root, `npx supabase login` once, then `npx supabase functions deploy coach --no-verify-jwt --remote=ieuniombabjkoinwhroj`. Secrets (`GROQ_API_KEY`, optional `COACH_DAILY_LIMIT`) are set in Supabase → Edge Functions → Secrets and apply without redeploy.
- **Database**: migrations are run by hand (§11).
- **Recommended Render headers** on `/*` (status **Unknown**, not verifiable from the repo): `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`.

## 11. Database migration procedure

- **New installation**: run `supabase_schema.sql` (contains everything up to v5), then `migration_v6.sql` to `migration_v9.sql` in order. Running v2–v5 again is harmless.
- **Existing installation**: run only the migrations not yet applied, in order.
- **Rules for new migrations**: a new file `migration_vN.sql`; additive only (`create … if not exists`, `add column if not exists`, `drop policy if exists` before `create policy`); never drop tables or delete rows; enable RLS and grants for every new table; revoke execute on internal functions; test the SQL before running it.
- **Checking the live state without changing anything**: run `verify_migrations.sql` in the SQL Editor. It only reads the catalog and returns one row per expected object (`ok = true/false`), grouped by migration, plus the RLS status of every table. A `false` line tells you which migration is missing. `verify_policies.sql`, also read-only, checks RLS, the owner-only policies of the 19 tables and function execute rights; each row is `OK`, `MISSING`, `REVIEW` or `INFO` (the three `vow_stamp_*` trigger functions are `INFO` by design). Run both after each migration.

## 12. Security

- No secrets in the repository or its history (checked). The Supabase key in `config.js` is the publishable key, meant to be public.
- RLS on every table; scores and completion dates are server-side.
- Output escaping (`esc`), `http(s)`-only links (`safeUrl`), CSP on both pages, SRI on CDN scripts.
- Login uses a bearer token in local storage, not cookies, so CSRF does not apply. Queries go through the Supabase client with typed parameters, so SQL injection does not apply.
- The Groq key is a server secret; each user's AI use is capped per day.
- **Unknown** (dashboard settings): CAPTCHA, password policy and leaked-password protection in Supabase Auth; Render headers; Brevo sender-domain authentication.

## 13. Known limitations and technical debt

- **Old files served by Render (resolved 2026-12-13)**: after the switch to `public/`, Render kept serving 134 files from earlier root-publish deploys (`.claude/`, `ascend-sync/`, SQL files, `README.md`, `DESIGN.md`, `landing.html`, `Ascend-devperso/devperso/`…). A secret scan of those copies found no secrets. Fixed by "Clear build cache & deploy" on 2026-12-13: all 134 paths now return 404; the 52 files of `public/` return 200, unchanged. Re-checked after the next deploy (commit 7bb169b, live 2026-12-13 02:32 UTC): still 134 × 404, `public/` files byte-identical, no JS or CSP error on `app.html`. If files outside `public/` ever reappear online, do the same and re-check.
- **Live database verified 2026-12-13** (owner ran both read-only checks in the SQL Editor): `verify_migrations.sql` returned `true` for every item from the base schema to v9 and RLS on for all 19 public tables, with no other table; `verify_policies.sql` returned no `REVIEW` or `MISSING` row (only the three `vow_stamp_*` trigger functions as `INFO`). Owner-only policies are the `own_rows`/`own_profile` "for all" policies on `auth.uid() = user_id` (or `id`); `leaderboard` has `lb_read` (all signed-in users) and `lb_delete` (own row) and no insert or update policy; `ai_usage` has `own_read` only. `refresh_my_score`, `vow_my_stats` and `vow_ai_hit` are executable by `authenticated` only; `vow_xp`, `vow_regularity` and `vow_new_member` by neither `anon` nor `authenticated`. Re-run both after each migration.
- Removed on 2026-12-13 with the owner's approval: the empty untracked `landing.html`, the `Ascend-devperso/supabase/` CLI cache, the root redirect `index.html` and the original app snapshot `Ascend-devperso/devperso/` (still in git history, e.g. `git show 4f54c8f:index.html`).
- No automated tests, linter or type checks. Verification is manual.
- Global-scope scripts depend on load order.
- `PRODUCT.md` and `.impeccable/surfaces/landing-html.md` still refer to `landing.html`, now `public/index.html`.
- No privacy page and no account deletion, while birth date, country and gender are stored.
- Users who entered a Groq key before v9 still have it in their browser storage (unused, not deleted).
- Voice input depends on the browser (none in Firefox; weak with mixed French/Darija/English).
- The AI daily cap counts days in UTC.
- Olivia's limits listed in §8.2.
- The project URL and key are hard-coded in two places (`config.js`, `ascend-sync/background.js`).

## 14. Unknowns

- Supabase Auth settings (CAPTCHA, password rules, rate limits), Brevo domain authentication, Render headers.
- The version of the `coach` function currently deployed (the repo has the latest; deploys are manual).
- Free-tier quotas of Supabase, Brevo and Groq at the current date; check each dashboard.

## 15. Maintaining this document

Update the relevant section in the same commit as any change to: a table, policy or server function (§6, §11); a file's role or the script order (§4); a page's business rules (§5); Olivia's tools, prompt or limits (§8); deployment or secrets (§9, §10); a security rule (§12). Mark anything not implemented or not verified as such.
