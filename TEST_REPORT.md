# EdgeBook Test Report

**Date:** 2026-08-10  
**Branch:** `cursor/edgebook-strategy-automation-99b2`

## Commands run

| Check | Result |
|-------|--------|
| `npm test` (Vitest) | Pass — 52 tests / 6 files |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm run build` | Pass — includes `/dashboard`, auth, `/forgot-password`, `/reset-password`, strategies/bots |

## Auth / onboarding (this polish pass)

Implemented and wired:

- Signup with email-confirm path (`needsConfirmation` messaging)
- Duplicate-account messaging (empty identities / already registered)
- Sign-in → onboarding redirect when incomplete
- Auth callback exchanges code, routes to onboarding or dashboard / reset-password
- Password reset request + update password pages
- Middleware protects strategies/bots + auth-page bounce when already signed in
- Multi-step onboarding (equity, currency, risk, leverage, daily loss, experience, disclosure)
- Account upsert on re-onboarding

## Dashboard command center

- KPI strip, active setups, bot health, recent trades, performance snapshot, edge insights
- Dark institutional shell; green/red only for P&L / side semantics
- Soft-fails when automation tables not yet migrated

## Automated coverage (retained)

- Risk / decision / analytics / strategy engine / LIVE rejection / RLS assumptions

## Deploy verification

- Vercel project: `edge-book` (`prj_eGBq253wOgq2WGAFfHCvmihctqyU`)
- Latest polish deploy: `dpl_7L7KFhFzcXzH3GQ7JSqWLisQgMom` (READY)
- Preview: `https://edge-book-io4kxo6zw-unisoldevs-projects.vercel.app`
- Branch alias: `edge-book-git-cursor-edgebook-strate-2811e3-unisoldevs-projects.vercel.app`
- Production domain: `edge-book-three.vercel.app` (still on older main until promote)

### Preview UI checks (share-bypass browser)

| Route | Result |
|-------|--------|
| `/` landing | Pass — dark UI, Plan/Risk/Automate/Journal/Learn/Improve, accurate CTA copy |
| `/sign-up` | Pass |
| `/sign-in` + Forgot password link | Pass |
| `/forgot-password` | Pass |
| `/dashboard` unauthenticated | Shows “missing Supabase env” — **Vercel project lacks EdgeBook Supabase env vars** |

### Blocker for full live auth E2E

Owner must set on Vercel `edge-book` (EdgeBook Supabase only):

- `NEXT_PUBLIC_SUPABASE_URL=https://xpwwxzqcpsytdwhfzspv.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=…`
- `NEXT_PUBLIC_SITE_URL=https://edge-book-three.vercel.app` (or preview URL)
- Optional: `SUPABASE_SERVICE_ROLE_KEY` (server-only)

Also add Auth redirect URLs in Supabase for `/auth/callback`.

After env is set and redeployed:

1. Sign up → confirm email (if enabled) → onboarding → dashboard
2. Sign out → `/dashboard` redirects to sign-in
3. Failed login / duplicate signup messaging
4. Forgot password → `/reset-password`
5. Dashboard command center panels render

## Known limitations

- Automation schema must be applied on EdgeBook Supabase if not already
- Worker still required for live strategy state (`npm run worker:strategy`)
- BloFin DEMO credentials env-only (single-owner DEV)
- Full dual-user RLS runtime probe still manual
