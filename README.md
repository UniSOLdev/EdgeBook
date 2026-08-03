# EdgeBook

**Plan the trade. Know the risk. Learn from every move.**

EdgeBook is a trading education, planning, risk-management, journaling, and (future) paper-execution platform.  
V1 is **manual only** — no live brokerage, no order placement, no profit guarantees.

This repository is an isolated product. It does **not** modify LINKR, PBPP, or any sibling UniSOLdev apps.

## Stack

- Next.js App Router + TypeScript (strict)
- Supabase Auth + Postgres + Storage (dedicated **EdgeBook** project)
- Tailwind CSS
- Zod validation
- `decimal.js` for risk math
- Vitest

## Planning docs

1. `EDGEBOOK_ARCHITECTURE.md`
2. `EDGEBOOK_REUSE_PLAN.md` (includes LINKR GitHub unavailability)
3. `EDGEBOOK_DATABASE_PLAN.md`
4. `EDGEBOOK_IMPLEMENTATION_PLAN.md`
5. `EDGEBOOK_RISK_MATH_SPEC.md`
6. `EDGEBOOK_SECURITY_PLAN.md`

Also: `SECURITY_REVIEW.md`, `TEST_REPORT.md`, `FUTURE_PAPER_TRADING_PLAN.md`.

## Local setup

```bash
npm install
cp .env.example .env.local
# Fill EdgeBook Supabase URL + anon/publishable key (never LINKR keys)
npm run dev
```

Scripts:

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local app |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (risk, decision, analytics, RLS assumptions) |
| `npm run build` | Production build |

## Supabase setup (EdgeBook only)

1. Create a **new** Supabase project named `EdgeBook` (already provisioned for this effort: ref `xpwwxzqcpsytdwhfzspv`).
2. **Do not** use or migrate against LINKR (`quyjxnnvfkilukwmdrcd`).
3. Apply migrations from `supabase/migrations/` via Supabase SQL editor, CLI, or MCP `apply_migration` targeting the EdgeBook project only.
4. Enable Email auth in Supabase Auth settings.
5. Set site URL / redirect URLs to your local or Vercel URL (`/auth/callback`).
6. Confirm Storage bucket `trade-screenshots` is **private**.

Seed notes: `supabase/seed.sql` (no LINKR data).

## Vercel deployment (new project)

1. In Vercel, **Import** `UniSOLdev/EdgeBook` as a **new** project named `edgebook` (do not reuse the `linkr` project).
2. Framework: Next.js (auto-detect).
3. Environment variables (EdgeBook project only):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or publishable key)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; optional for V1 user-scoped flows)
   - `NEXT_PUBLIC_SITE_URL` = your Vercel URL
4. Deploy preview, then production after manual verification.

## Product surface (V1)

- Auth + onboarding (balance, currency, 1% / 2% risk defaults, leverage, daily loss, disclosure)
- Trade planner with decimal-safe risk metrics + decision engine
- Journal with plan snapshots + audit events
- Analytics with small-sample caveats
- Learn topics (education ≠ advice)
- Private screenshot upload + manual confirmation

## Isolation rules

- No LINKR branding, CRM, workplace, customer data, or secrets
- No writes to LINKR/PBPP Supabase or Vercel projects
- No broker API credentials in V1

## License / disclaimer

Educational software. Not investment advice. Markets involve risk of loss.
