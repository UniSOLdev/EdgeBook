# EdgeBook Implementation Plan

Living checklist. Update after each phase. Do not mark complete unless implemented and tested.

## Status legend

- `[ ]` pending
- `[~]` in progress
- `[x]` done (implemented + checks run)

---

## Phase 1 — Repository audit and documentation

- [x] Inspect available LINKR references (Supabase schema/RLS, Vercel metadata) **read-only**
- [x] Inspect PBPP generic Next.js/Supabase patterns **read-only**
- [x] Document LINKR GitHub unavailability
- [x] `EDGEBOOK_ARCHITECTURE.md`
- [x] `EDGEBOOK_REUSE_PLAN.md`
- [x] `EDGEBOOK_DATABASE_PLAN.md`
- [x] `EDGEBOOK_IMPLEMENTATION_PLAN.md` (this file)
- [x] `EDGEBOOK_RISK_MATH_SPEC.md`
- [x] `EDGEBOOK_SECURITY_PLAN.md`

**Notes:** LINKR app source private/unavailable. No writes to LINKR/PBPP projects.

## Phase 2 — EdgeBook project foundation

- [x] Next.js App Router + TypeScript strict + Tailwind
- [x] Package identity `edgebook`
- [x] `.env.example` placeholders only
- [x] Supabase client/server/middleware helpers (adapted pattern)
- [x] App shell navigation: Dashboard, Plan Trade, Journal, Analytics, Learn, Settings
- [x] Brand tokens + mobile-first layout
- [x] Lint + typecheck scripts

## Phase 3 — Database schema and RLS

- [x] Create **new** Supabase project `EdgeBook` (`xpwwxzqcpsytdwhfzspv`)
- [x] Migrations for all V1 tables + RLS + storage bucket
- [x] Seed/demo SQL (optional, no LINKR data)
- [x] Apply migrations only to EdgeBook project
- [x] Function privilege hardening migration

## Phase 4 — Authentication and onboarding

- [x] Sign up / sign in / sign out
- [x] Onboarding: balance, currency, risk defaults, leverage, daily loss, experience, disclosure
- [x] Defaults: 1% risk, 2% hard max

## Phase 5 — Risk calculation engine

- [x] `decimal.js` based calculators
- [x] Fixed human-readable examples (incl. $294.54 short case)
- [x] Unit tests for long/short, leverage, sizing, fees, funding, targets, R:R, R-multiple, drawdown, edge cases

## Phase 6 — Trade-planning interface

- [x] Form for stocks / crypto spot / crypto perp / options placeholder
- [x] Prominent Exposure, Margin, Risk, Account risk, Reward, R:R, Status
- [x] Server-side validation on save

## Phase 7 — Checklist and decision engine

- [x] Findings → ready | aggressive | wait | blocked
- [x] Explanations for each warning
- [x] Hard blocks: no stop for ready; hard max risk; leverage limit

## Phase 8 — Journal

- [x] Planned / open / closed / skipped / paper
- [x] Preserve plan snapshot + audit on material changes
- [x] Tags schema + emotions, lessons, rules followed (UI covers core fields)

## Phase 9 — Analytics

- [x] Win rate, PF, expectancy, drawdown, R-multiple, rule-following %
- [x] Breakdowns by asset/setup/timeframe/leverage
- [x] Small-sample caveats

## Phase 10 — Learning system

- [x] Topic explanations (margin, leverage, funding, options basics, etc.)
- [x] Clearly labeled education (not advice)
- [x] Progress tracking table + mark reviewed

## Phase 11 — Screenshot storage

- [x] Private bucket upload API
- [x] Signed URLs
- [x] Manual confirmation screen for values

## Phase 12 — Automated testing

- [x] Vitest suite for risk + decision + analytics
- [x] Authorization/RLS assumption tests (static migration review)
- [ ] Live dual-user RLS probe (manual remaining)

## Phase 13 — Accessibility and responsive review

- [x] Mobile bottom nav + desktop side nav
- [x] Form labels present; reduced-motion respected for key animations
- [~] Full a11y audit remaining for production polish

## Phase 14 — Deployment documentation

- [x] README local + Supabase + Vercel setup
- [x] New Vercel project instructions (do not reuse LINKR)
- [ ] Create/link Vercel `edgebook` project in dashboard (owner action if CLI import preferred)

## Phase 15 — Final security and architecture audit

- [x] `SECURITY_REVIEW.md`
- [x] `TEST_REPORT.md`
- [x] `FUTURE_PAPER_TRADING_PLAN.md`
- [x] Remaining risks + manual verification list

---

## Phase completion log

| Phase | Checks |
|-------|--------|
| 1–15 (core V1) | `npm test` 29 pass; `typecheck` pass; `lint` pass; `build` pass |
| EdgeBook Supabase | Schema + RLS applied; advisors hardened |
| LINKR/PBPP | Untouched (read-only) |
