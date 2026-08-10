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
- Preview branch alias: `edge-book-git-cursor-edgebook-strate-2811e3-unisoldevs-projects.vercel.app`
- Production domain: `edge-book-three.vercel.app` (may lag until production promote)
- Deployment Protection may require share/SSO bypass for agent fetches

### Manual owner checks on preview

1. Sign up → confirm email (if enabled) → onboarding → dashboard
2. Sign out → protected `/dashboard` redirects to sign-in
3. Failed login shows safe error
4. Duplicate signup messaging
5. Forgot password → email → `/reset-password`
6. Dashboard panels render without casino styling

## Known limitations

- Automation schema must be applied on EdgeBook Supabase if not already
- Worker still required for live strategy state (`npm run worker:strategy`)
- BloFin DEMO credentials env-only (single-owner DEV)
- Full dual-user RLS runtime probe still manual
