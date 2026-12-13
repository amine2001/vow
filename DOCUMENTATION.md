# VOW — Technical documentation

VOW is a personal-discipline web app: daily tasks and habits, a weekly planning, goals, certifications, money, journal, focus timer, a fair leaderboard and an AI coach (Olivia). It is a static site (no build step) backed by Supabase, with Groq for the AI.

- Live site: https://vow-unlf.onrender.com (landing) and https://vow-unlf.onrender.com/app.html (app)
- Repository: https://github.com/amine2001/vow (branch `main`, auto-deployed by Render)

---

## 1. Architecture

```
Browser (public/)                 Supabase                          Groq
─────────────────                 ────────                          ────
index.html  landing page
app.html    the app  ───────────▶ Auth (email + password, OTP code)
  js/app/*.js         ───────────▶ Postgres + Row Level Security
                      ───────────▶ Edge Function "coach" ─────────▶ Chat models + model list
                                     (holds GROQ_API_KEY)
                                   SMTP: Brevo (sign-up codes)
```

- **Render** only serves the files in `public/`. No server code runs there.
- **All app logic runs in the browser.** Data goes straight from the browser to Supabase; each user can only read and write their own rows (RLS).
- **The Groq key never reaches the browser.** The app calls the `coach` Edge Function, which checks the signed-in user, counts their daily calls and forwards the request to Groq.

## 2. Repository layout

| Path | Online? | What it is |
|---|---|---|
| `public/index.html`, `public/css/landing.css`, `public/js/landing.js` | yes | Landing page |
| `public/app.html`, `public/css/app.css` | yes | The app shell and styles |
| `public/js/app/*.js` | yes | App code (see §3) |
| `public/js/app/views/*.js` | yes | One file per page |
| `public/landing/img/`, `public/brand/` | yes | Images and icons |
| `supabase_schema.sql`, `migration_v2.sql` … `migration_v9.sql` | no | Database setup, run in order |
| `supabase/functions/coach/index.ts` | no (deployed to Supabase) | AI relay Edge Function |
| `emails/confirm-signup.html` | no | Sign-up email template (paste into Supabase) |
| `ascend-sync/` | no | Chrome extension that imports Coursera programs |
| `PRODUCT.md`, `DESIGN.md` | no | Product brief and design system |
| `index.html` (repo root) | no | Temporary redirect to `public/`; delete once Render publishes `public` |

## 3. App code (`public/js/app/`)

The files are classic `<script>` tags that share one global scope. **`app.html` loads them in a fixed order; keep that order when adding a file.**

| File | Role |
|---|---|
| `config.js` | Supabase URL and publishable key, default AI model |
| `icons.js` | Line icon set, `ic(name, size, stroke)` |
| `utils.js` | `$`, `$$`, `esc`, `safeUrl`, `md`, dates, `toast` |
| `supabase.js` | Client, data loading, profile |
| `auth.js` | Login, detailed sign-up, email code (OTP) |
| `onboarding.js` | First-run questionnaire, app start (`start()`) |
| `progress.js` | Habit logic, streaks, goal progress, XP and ranks |
| `shell.js` | Sidebar, navigation, modals, `ask()` confirm dialog |
| `views/today.js` | Aujourd'hui: tasks, routines, quick add |
| `views/planning.js` | Weekly planning (occupations and free time) |
| `views/stats.js` | Statistics and leaderboard |
| `views/goals.js`, `views/habits.js`, `views/journal.js` | Goals, habits, journal |
| `views/learn.js` | Certifications (programs, courses, lessons) |
| `views/money.js` | Budget, expenses, income, fixed charges |
| `views/focus.js` | Focus timer and Discipline page |
| `views/settings.js` | Profile, coach name and style, theme, export |
| `coach-agent.js` | Olivia: Groq calls, tools, context, system prompt |
| `coach-chat.js` | Chat bubble, voice input, message rendering |
| `boot.js` | Day-change refresh, starts the app |

Shared state lives in `S` (tasks, goals, habits, logs…), the signed-in user in `user`, the Supabase client in `sb`.

## 4. Database

Run in Supabase → SQL Editor, in this order: `supabase_schema.sql`, then `migration_v2.sql` to `migration_v9.sql`. Every migration is additive (it never deletes data) and safe to re-run.

| Migration | Adds |
|---|---|
| `supabase_schema.sql` | `profiles`, `goals`, `milestones`, `habits`, `habit_logs`, `journal_entries`, `focus_sessions`, `ai_messages` (+ later tables, consolidated) |
| v2 | Habit icons, routines, days, skips; `tasks` |
| v3 | `programs`, `courses`, `lessons` (certifications) |
| v4 | Coursera ids for the Ascend Sync extension (no duplicates) |
| v5 | `money_tx`, `money_recurring` |
| v6 | `leaderboard` |
| v7 | Server-side XP and regularity (`vow_my_stats`, `refresh_my_score`), server-stamped `done_at`, `urge_logs` |
| v8 | `member_info` (name, country, birth date, gender), `onboarding`; trigger `vow_new_member` copies sign-up data |
| v9 | `ai_usage` + `vow_ai_hit()`: per-user daily AI call counter |

**Security rules:** every user table has RLS with `auth.uid() = user_id`. The leaderboard is readable by all members, but only the server functions write scores. Internal functions (`vow_xp`, `vow_regularity`, `vow_new_member`) cannot be called by users.

The weekly planning is stored in `profiles.settings.planning` (one week of blocks per Monday).

## 5. Setting up a new environment

1. **Supabase project**: run the SQL files (§4).
2. **Auth → Providers → Email**: email + password on, "Confirm email" on.
3. **Auth → Email Templates → Confirm signup**: subject `Ton code VOW : {{ .Token }}`, body = `emails/confirm-signup.html`. The `{{ .Token }}` placeholder is the 6-digit code.
4. **Auth → SMTP** (Brevo): host `smtp-relay.brevo.com`, port `587`, username = the Brevo SMTP login (`…@smtp-brevo.com`, not your name), password = a Brevo SMTP key (`xsmtpsib-…`), sender = an address verified in Brevo.
5. **Auth → URL Configuration**: Site URL `https://vow-unlf.onrender.com`, add `https://vow-unlf.onrender.com/app.html` to Redirect URLs.
6. **Edge Function secrets** (Edge Functions → Secrets): `GROQ_API_KEY` = your Groq key; optional `COACH_DAILY_LIMIT` (default 150).
7. **Deploy the function**, from the repository root (the folder that contains `supabase/`):
   ```
   npx supabase login
   npx supabase functions deploy coach --no-verify-jwt --remote=ieuniombabjkoinwhroj
   ```
   `--no-verify-jwt` is intended: the function verifies the user itself with `auth.getUser()`.
8. **Render** (Static Site): Publish Directory = `public`. Optional headers on `/*`: `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`.

To run locally: `cd public && python -m http.server 8000`, then open http://localhost:8000/app.html.

## 6. Olivia, the AI coach

**Flow:** the chat sends the conversation, a system prompt and a JSON snapshot of the user's data to the `coach` function, which forwards it to Groq. When the model calls a tool, the browser runs it with the user's own permissions and sends the result back, up to a few rounds.

**Tools** (`TOOLS` / `TOOL_IMPL` in `coach-agent.js`):

| Area | Tools |
|---|---|
| Tasks | `create_task`, `update_task`, `delete_task`, `find_free_slots` |
| Goals | `create_goal`, `update_goal`, `delete_goal`, `add_milestones`, `complete_milestone` |
| Habits | `create_habit`, `log_habit` |
| Other | `complete_lesson`, `add_transaction`, `add_journal_entry` |

- Requests are executed immediately, without confirmation. Deletions show a toast with an **Annuler** button that restores the item.
- The snapshot includes today's date, weekday and current time, tasks for today, the next 30 days and overdue ones (with ids), goals, habits, journal, certifications, money and the planning.
- The prompt (`coachPrompt()`) covers: reply in the language of the last message, understand dictated corrections, short clean titles, relative dates and default durations, moving a task means editing it, recurring activity means a habit, never claim an action that did not run.
- Not available to Olivia: deleting or editing habits, expenses and journal entries; tasks more than 30 days ahead.

**Models:** the default is `CONFIG.DEFAULT_MODEL`. If Groq retires a model, the app picks another one from the live model list and remembers it in the browser (`groq_model`). On a rate limit it tries a backup model, then waits and retries if the wait is under a minute.

**Daily limit:** each Groq call counts in `ai_usage`. Above `COACH_DAILY_LIMIT` the function answers `429 daily_limit` and the chat shows "limite du jour atteinte"; the app does not retry. One message can use 1 to 4 calls when tools run.

**Voice input:** the mic button uses the browser's speech recognition (Chrome, Edge, Safari; hidden in Firefox). Text fills the field as you speak, the send button hides while listening, and 6 seconds of silence sends the message. Tapping the mic stops without sending. A possible upgrade is Groq Whisper through the `coach` function (better with mixed French, Darija and English).

## 7. Planning model

- Green blocks in Planning are **occupations** (work, classes…). Free time = waking hours − occupations − timed tasks.
- Waking hours come from the onboarding (`wake_time`, `sleep_time`), 7:00–23:00 by default. Sleep is hatched in the grid.
- A planning column runs from 20:00 the evening before to 20:00, so late evenings appear with the next day.
- A task placed during an occupation is flagged "pendant une occupation".

## 8. Security summary

- No secrets in the repository or its history. The Supabase key in `config.js` is the public publishable key.
- RLS on every table; the leaderboard is written only by server functions.
- All user text is escaped before display (`esc`); links must be `http(s)` (`safeUrl`).
- Content-Security-Policy in both pages: scripts only from the site and jsDelivr; the app may connect only to its Supabase project.
- CDN scripts pinned with integrity hashes: supabase-js 2.120.0, Chart.js 4.4.1. To upgrade, change the version and recompute the `sha384` hash.
- Login uses a bearer token, not cookies, so CSRF does not apply; queries go through the Supabase client, so SQL injection does not apply.
- Still recommended: CAPTCHA and leaked-password protection in Supabase Auth, the Render headers (§5), a privacy page and account deletion (birth date, country and gender are stored).

## 9. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "Anonymous sign-ins are disabled" | Sign-up sent with an empty email; the form now validates first |
| "L'e-mail n'a pas pu partir" / SMTP `535` | Wrong Brevo SMTP login or key in Supabase → Auth → SMTP |
| Email has a link instead of a code | The template still uses `{{ .ConfirmationURL }}`; paste `emails/confirm-signup.html` |
| "GROQ_API_KEY manquante" | The secret is missing in Supabase Edge Functions → Secrets (Render env vars are not used) |
| Deploy: "Entrypoint path does not exist" | Command run from the wrong folder; run it from the repository root |
| New feature not visible | Browser cache: reload with Ctrl + F5 |
| Olivia repeats an old answer | She rereads the chat history; click "Nouvelle conversation" |
| Site 404 after a Render change | Publish Directory must be exactly `public` |

## 10. Free-tier limits

- **Supabase Free:** 50,000 monthly active users, 500 MB database, about 5 GB egress; the project pauses after 7 days without activity; no automatic backups.
- **Brevo Free:** 300 emails per day, so at most about 300 sign-ups per day.
- **Groq Free:** requests per minute and per day are shared by all users, since there is one key. Check https://console.groq.com/settings/limits.
- **Render Static Site:** does not sleep; bandwidth is the only limit.

Figures change over time; check each dashboard.
