# EdgeBook

**Plan the trade. Know the risk. Learn from every move.**

EdgeBook is a trading education, planning, risk-management, journaling, and strategy-automation platform.  
Automation supports **DRY_RUN**, **PAPER**, and **BloFin DEMO only** — never live-money execution.

This repository is an isolated product. It does **not** modify LINKR, PBPP, or any sibling UniSOLdev apps.

## Stack

- Next.js App Router + TypeScript (strict)
- Supabase Auth + Postgres + Storage (dedicated **EdgeBook** project)
- Dark institutional UI (IBM Plex / Newsreader)
- Zod validation · `decimal.js` risk math · Vitest
- Local strategy worker (`tsx`)

## Local setup

```bash
npm install
cp .env.example .env.local
# Fill EdgeBook Supabase URL + anon/publishable key (never LINKR keys)
# Set NEXT_PUBLIC_SITE_URL for auth redirects
npm run dev
```

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local app |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest |
| `npm run build` | Production build |
| `npm run worker:strategy` | Long-running strategy monitor |

## Auth flow

1. **Sign up** → Supabase email confirmation (if enabled) → `/auth/callback` → `/onboarding`
2. **Sign in** → incomplete onboarding → `/onboarding`, else `/dashboard`
3. **Forgot password** → email link → `/auth/callback?next=/reset-password` → set password
4. Protected routes (dashboard, plan, strategies, bots, journal, …) require session
5. Sign out from shell / settings

Configure Supabase Auth redirect URLs to include:

- `http://localhost:3000/auth/callback`
- `https://<your-vercel-domain>/auth/callback`

## Onboarding

Collects: display name, experience, currency, equity, default risk %, hard max risk %, max leverage, daily loss limit %, educational acknowledgement.

## Dashboard

Trading command center with KPI strip, active setups, bot health, recent trades, performance snapshot, and deterministic edge insights (no predictive AI claims).

## Strategy automation

See `EDGEBOOK_AUTOMATION_ARCHITECTURE.md` and `BLOFIN_DEMO_INTEGRATION_PLAN.md`.

```bash
# After enabling a strategy in the UI:
STRATEGY_USER_ID=<uuid> npm run worker:strategy
```

BloFin DEMO env (server-only):

```
BLOFIN_DEMO_BASE_URL=https://demo-trading-openapi.blofin.com
BLOFIN_DEMO_API_KEY=
BLOFIN_DEMO_API_SECRET=
BLOFIN_DEMO_API_PASSPHRASE=
```

Production `openapi.blofin.com` is **rejected in code**.

## Supabase (EdgeBook only)

- Project ref `xpwwxzqcpsytdwhfzspv`
- Never LINKR `quyjxnnvfkilukwmdrcd`
- Apply migrations in `supabase/migrations/` (V1 + automation)

## Vercel

Project name: `edge-book` (do not reuse `linkr`).

Required env (EdgeBook Supabase `xpwwxzqcpsytdwhfzspv` only):

```
NEXT_PUBLIC_SUPABASE_URL=https://xpwwxzqcpsytdwhfzspv.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<edgebook anon or publishable key>
NEXT_PUBLIC_SITE_URL=https://edge-book-three.vercel.app
SUPABASE_SERVICE_ROLE_KEY=<optional server-only>
```

Without these, marketing/auth pages render but the app shell shows a configuration prompt (auth E2E cannot complete).

## Isolation rules

- Never point env vars at LINKR Supabase
- Never commit real secrets
- Never add LIVE trading modes
