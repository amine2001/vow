# VOW

Personal-discipline web app (French UI): tasks, weekly planning, habits, goals, certifications, money, journal, focus timer, a fair leaderboard and an AI coach, Olivia. Full reference: `DOCUMENTATION.md`. Product brief: `PRODUCT.md`. Design system: `DESIGN.md`.

## Stack (verified)
- Static site, no build, no package manager, no test suite: vanilla HTML, CSS and JS in `public/`.
- CDN only: supabase-js 2.120.0 and Chart.js 4.4.1, pinned with SRI hashes in `public/app.html`.
- Supabase: Auth (email + password, 6-digit OTP code), Postgres with RLS, RPC functions, Edge Function `coach` (Deno, `supabase/functions/coach/index.ts`).
- Groq for the AI, reached only through the `coach` function. Brevo SMTP sends the sign-up codes.
- Hosting: Render Static Site, Publish Directory = `public`, auto-deploy on push to `main` (github.com/amine2001/vow).

## Structure
- `public/index.html` is the landing page, `public/app.html` the app. Each has its own CSS in `public/css/` and JS in `public/js/`.
- `public/js/app/*.js` are classic `<script>` tags sharing one global scope (`S` state, `user`, `sb`, `$`, `$$`, `esc`, `ic`, `toast`, `openModal`, `ask`, `render`). **Load order in `app.html` matters**: a file can only use at load time what earlier files declared. Add new files in the right place.
- One page = one file in `public/js/app/views/`, registered as `VIEWS.<name> = () => {...}`, which writes `#main`.
- Olivia: `coach-agent.js` (tools `TOOLS`/`TOOL_IMPL`, data `snapshot()`, system prompt `coachPrompt()`), `coach-chat.js` (chat UI, voice input).
- Database: `supabase_schema.sql` (covers up to v5) then `migration_v6.sql` … `migration_v9.sql`, run by hand in the Supabase SQL Editor. `verify_migrations.sql` (migrations, RLS) and `verify_policies.sql` (policies, function rights) check the live state read-only; both were clean on 2026-12-13. Never assume a migration has been run.
- Only `public/` is meant to be online. Old files from root-publish deploys were served by Render until a "Clear build cache & deploy" on 2026-12-13 (DOCUMENTATION.md §13); re-check if they reappear. `Ascend-devperso/devperso/` is a snapshot of the original app, the root `index.html` an obsolete redirect: do not edit, move or delete them without the owner's decision.

## Commands
- Run locally: `cd public && python -m http.server 8000`, then open http://localhost:8000/app.html (uses the real Supabase project).
- Syntax check a JS file: `node --check public/js/app/<file>.js`.
- Deploy the function, **from the repository root**: `npx supabase functions deploy coach --no-verify-jwt --remote=ieuniombabjkoinwhroj` (the function verifies the user itself).
- Deploy the site: `git push origin main` (Render picks it up in 1-2 min; users may need Ctrl+F5).

## Conventions
- Render user text with `esc()`; links with `esc(safeUrl(url))`. Never inject raw data into `innerHTML`.
- No inline `<script>` or `on*=` attributes: the CSP in both pages forbids them. Bind events in JS after rendering. A new external origin must be added to the CSP `<meta>`.
- Data access: `await q(sb.from('table')...select().single())` (`q` throws and toasts on error), then update `S` and call `render()`.
- Destructive actions: either `await ask(...)` first, or delete then `toast(msg, '', { label:'Annuler', fn })` that re-inserts the copy.
- Brand: black #0E0F12, lime #C6F432, dark green #5F7D00 in light theme, red only for alerts. Use the CSS variables (`--accent`, `--text`, `--bg2`, `--sep`…) and support both themes (`body.light`).
- UI copy in French with correct plurals; accessible (labels, `aria-*`, keyboard). Motion: short ease-out, respect `prefers-reduced-motion`.
- Commit each change separately; end messages with the Co-Authored-By line.

## Critical constraints
- **Never delete or overwrite existing user data** (the owner's standing rule). Migrations must be additive and re-runnable (`if not exists`, `drop policy if exists`); never `drop table` or delete rows. Write a new `migration_vN.sql`; never edit one already run.
- **Every table needs RLS** with `auth.uid() = user_id` and explicit grants to `authenticated`. Leaderboard scores and `done_at` dates are set by the server (v7) so nobody can cheat: do not let the client write them.
- **The Groq key must never reach the browser or the repo.** It is the `GROQ_API_KEY` secret of the `coach` function (Supabase, not Render). The function enforces a per-user daily cap through `vow_ai_hit()` (`ai_usage`, `COACH_DAILY_LIMIT`).
- Olivia executes requests without asking, so new tools need validation of their arguments and, for deletions, an undo toast. Prompt rules live in `coachPrompt()`; the model sees only what `snapshot()` sends.
- Planning semantics: green blocks are **occupations**; free time = waking hours (onboarding wake/sleep, default 7:00-23:00) − occupations − timed tasks. A planning day runs 20:00 → 20:00.
- Changing a CDN script version requires a new SRI hash (`openssl dgst -sha384 -binary | openssl base64 -A`).
- Never commit `.env`, `.claude/settings.local.json`, or Supabase/Brevo/Groq secrets.

## Working instructions
- Read the code a change touches, and grep every caller, before editing; reuse the existing helpers above instead of new patterns or dependencies.
- No test suite exists, so verify changes yourself: `node --check`, then load the page (local server + browser) and check for console errors, in both themes for UI changes. Say plainly what was and was not tested.
- Database changes: test the SQL before handing it over; the owner runs migrations by hand, so give the file path and the order.
- Reply in the owner's language (usually French). Explain trade-offs briefly; ask only questions that change what you build.
- Pushing to `main` deploys the site: get the owner's permission before pushing, deploying the function or touching any dashboard. Never run migrations or write to the production database yourself.

## Documentation
- Read the relevant section of `DOCUMENTATION.md` before changing a feature.
- In the same commit, update `DOCUMENTATION.md` when a change alters documented behaviour, schema, tools, deployment or security (its §15 lists the triggers). Update this file only when a permanent rule or constraint changes.
- Document only what is implemented and verified; mark the rest as unknown. Never say a document was updated unless it was.
