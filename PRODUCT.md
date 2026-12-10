# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

French-speaking people working on self-discipline: sport, study, habits, sleep, and resisting urges. It starts with the owner and a small group of friends or members who compare themselves on a shared leaderboard. It is meant to grow into a public product later.

## Product Purpose

VOW (formerly "Ascend") helps someone keep the promises they make to themselves, their "vows". They write goals, plan their day, check off habits and resist urges, and every kept day moves them up a rank. Success means steady regularity over weeks, not bursts of activity.

## Positioning

- **A fair leaderboard between members.** XP is computed server-side from timestamps the database records itself. Each action type has a daily cap (250 XP per day maximum). The default ranking is regularity, the % of weekly commitments kept, so someone consistent beats someone who spams.
- **All-in-one.** Today, planning, goals, habits, discipline, journal, focus and the AI coach live in one app, so one day's effort is tracked in one place.

## Operating Context

- Daily use on desktop and phone, installable as a web app.
- The planning day runs from 20:00 the evening before to 20:00, to match a "sleep, then morning" rhythm.
- The AI coach (Groq) reads the user's planning, habits and goals, and can create or plan items directly.
- There are 8 ranks with 3 tiers each, from Étincelle (0 XP) to Vœu éternel (20,000 XP).

## Capabilities and Constraints

- **Stack:** a single-file vanilla JS app (`index.html`) using Supabase (auth, Postgres with RLS, RPC) and Groq. There is no framework. For now it runs locally only.
- **Landing page:** `landing.html`, with its assets in `landing/img/`.
- **SQL migrations:** `migration_v*.sql`. The leaderboard requires `migration_v7.sql`.
- **Language:** the interface is in French.
- **Earlier owner rule:** changes must never delete existing user data.

## Brand Commitments

These are binding:

- Black `#0E0F12`.
- Lime `#C6F432`.
- Dark green `#5F7D00` in the light theme.
- Red only for alerts.
- Name: **VOW**, with a flame mark. The sidebar shows "VOW" when expanded and only the flame when collapsed.

Icons are in `brand/`.

## Evidence on Hand

- Real app screenshots in `landing/img/app-*.jpg`, using the demo account "Sami".
- Sport and discipline photos from Unsplash in `landing/img/`.
- There are no real testimonials, user counts or press. Do not invent any. Any leaderboard demo must say that its members are fictional.

## Product Principles

1. Regularity over volume: reward kept days, not raw activity.
2. Fairness that can be verified: scores come from the server and cannot be inflated from the browser.
3. One place for the whole day: avoid pushing the user to other tools.
4. Honest motivation: no invented proof or social pressure built on fake data.

## Accessibility & Inclusion

The owner's earlier spec requires:

- real buttons;
- aria labels;
- keyboard operation;
- respect for reduced motion.
