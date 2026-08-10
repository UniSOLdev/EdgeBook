# EdgeBook Test Report

**Date:** 2026-08-10  
**Branch:** `cursor/edgebook-strategy-automation-99b2`

## Commands run

| Check | Result |
|-------|--------|
| `npm test` (Vitest) | Pass — 52 tests / 6 files |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass (warnings only for unused args where applicable) |
| `npm run build` | Pass — Next.js 15; routes include `/strategies`, `/bots` |

## Automated coverage

### Risk / decision / analytics (V1, retained)

- Decimal-safe sizing including $400 / 1% / $10 stop → **0.4 ETH**, notional **748**
- Decision blocks without stop, hard max risk, daily loss
- Analytics win rate / PF / drawdown / rule-following

### Strategy engine (`lib/strategy/engine.test.ts`)

- Touch does **not** enter
- Support reclaim long → SIGNAL_READY
- Support breakdown / resistance rejection / breakout paths
- Break without retest does not signal
- No lookahead in replay
- Kill switch blocks pipeline entries
- DRY_RUN → `signal_only`; PAPER → `order_placed`
- BloFin production host rejected; signing shape stable

### Validation / RLS

- LIVE execution mode rejected (Zod + assert)
- Automation migration enables RLS; no LIVE in CHECK; provider locked to `blofin_demo`

## Manual verification remaining

1. Apply automation migration to EdgeBook Supabase if MCP timed out
2. Create ETH-USDT strategy in UI; run `npm run worker:strategy`
3. Confirm DRY_RUN / PAPER / BLOFIN_DEMO paths end-to-end with demo keys
4. Confirm kill switch blocks new orders
5. Confirm no production BloFin URL can be configured

## Known limitations

- Worker uses REST polling (not persistent WS) for reliability on simple hosts
- Vercel serverless cannot host the long-running worker
- BloFin credentials are env-based (single-owner DEV), not encrypted multi-tenant vault
- Indicator filters (RSI/MA/VWAP) are schema-ready as OFF by default; not mandatory for V1 correctness
