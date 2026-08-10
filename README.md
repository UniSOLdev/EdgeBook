# EdgeBook

**Plan the trade. Know the risk. Learn from every move.**

EdgeBook is a trading education, planning, risk-management, journaling, and strategy-automation platform.  
Automation supports **DRY_RUN**, **PAPER**, and **BloFin DEMO only** — never live-money execution.

This repository is an isolated product. It does **not** modify LINKR, PBPP, or any sibling UniSOLdev apps.

## Stack

- Next.js App Router + TypeScript (strict)
- Supabase Auth + Postgres + Storage (dedicated **EdgeBook** project)
- Tailwind CSS
- Zod validation
- `decimal.js` for risk math
- Vitest
- Local strategy worker (`tsx` + optional BloFin DEMO credentials)

## Planning docs

**V1:** `EDGEBOOK_ARCHITECTURE.md`, `EDGEBOOK_REUSE_PLAN.md`, `EDGEBOOK_DATABASE_PLAN.md`, `EDGEBOOK_RISK_MATH_SPEC.md`, `EDGEBOOK_SECURITY_PLAN.md`

**Automation:** `EDGEBOOK_AUTOMATION_ARCHITECTURE.md`, `EDGEBOOK_STRATEGY_ENGINE_SPEC.md`, `BLOFIN_DEMO_INTEGRATION_PLAN.md`, `EDGEBOOK_AUTOMATION_SECURITY.md`, `EDGEBOOK_AUTOMATION_TEST_PLAN.md`

Also: `EDGEBOOK_IMPLEMENTATION_PLAN.md`, `SECURITY_REVIEW.md`, `TEST_REPORT.md`, `FUTURE_PAPER_TRADING_PLAN.md`.

## Local setup

```bash
npm install
cp .env.example .env.local
# Fill EdgeBook Supabase URL + anon/publishable key (never LINKR keys)
npm run dev
```

| Command | Purpose |
|---------|---------|
| `npm run dev` | Local app |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest |
| `npm run build` | Production build |
| `npm run worker:strategy` | Long-running strategy monitor (required for live state transitions) |

## Supabase setup (EdgeBook only)

1. Project **EdgeBook** ref `xpwwxzqcpsytdwhfzspv` (never LINKR `quyjxnnvfkilukwmdrcd`).
2. Apply migrations in `supabase/migrations/` (V1 + `20260810220000_edgebook_automation_schema.sql`).
3. Enable Email auth; set redirect URLs to `/auth/callback`.
4. Confirm Storage bucket `trade-screenshots` is **private**.

## Strategy automation (quick start)

### DRY_RUN (recommended first)

1. Sign in → **Strategies** → **New strategy**
2. Symbol `ETH-USDT`, timeframe `3m` or `5m`
3. Support `1868`, Resistance `1880`, direction BOTH, execution **DRY_RUN**, risk 1%
4. Enable strategy
5. Set `STRATEGY_USER_ID` to your user UUID in `.env.local`
6. Run `npm run worker:strategy`
7. Watch **Bots** for state transitions; signals appear without orders

### PAPER

Same as DRY_RUN but execution mode **PAPER**. Worker simulates fills inside EdgeBook and journals them.

### BLOFIN_DEMO

1. Create BloFin **demo** API keys (trade permission only; no withdrawal)
2. Set server-only env:
   - `BLOFIN_DEMO_BASE_URL=https://demo-trading-openapi.blofin.com`
   - `BLOFIN_DEMO_API_KEY`
   - `BLOFIN_DEMO_API_SECRET`
   - `BLOFIN_DEMO_API_PASSPHRASE`
3. Strategy execution mode **BLOFIN_DEMO**
4. Run worker; confirm demo orders + SL/TP on BloFin demo + EdgeBook journal

Production host `openapi.blofin.com` is **rejected in code**.

### Kill switch

**Bots** page: Active / Pause / Emergency stop. Emergency stop blocks new entries and new orders; logs are preserved.

## Background execution note

Vercel serverless cannot hold persistent WebSockets. Use `npm run worker:strategy` locally or on a durable host (VM/container). The Next.js app is the control plane + journal UI.

## Isolation rules

- Never point env vars at LINKR Supabase
- Never commit real secrets
- Never add LIVE trading modes
