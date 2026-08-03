# EdgeBook Test Report

**Date:** 2026-08-03  
**Branch:** `cursor/edgebook-v1-foundation-99b2`

## Commands run

| Check | Result |
|-------|--------|
| `npm test` (Vitest) | Pass — 29 tests / 4 files |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass (unused-import warnings fixed) |
| `npm run build` | Pass — Next.js 15.5.22 |

## Automated coverage

### Risk math (`lib/risk/calculate.test.ts`)

- Worked example: balance $294.54, short 73.46 / stop 74.60 / target 71.20, margin $45, 10× → **$450 notional**
- Long/short P&L geometry and invalid stops
- Leverage/margin derivation; sizing from account-risk %
- Fees, funding, break-even, multi-target R:R
- R-multiple and max drawdown
- Edge cases: zero/negative, missing size, high-precision, leverage ceiling, approximate liquidation labeling

### Decision engine (`lib/decision/engine.test.ts`)

- Block ready without stop
- Block above hard max risk (worked example ~2.37% > 2%)
- Cross-margin + missing thesis warnings
- Daily loss limit block
- Explanations avoid certainty/guarantee language

### Analytics (`lib/analytics/metrics.test.ts`)

- Win rate, profit factor, drawdown, rule-following %, mistake aggregation, small-sample caveat

### Authorization assumptions (`lib/security/rls-assumptions.test.ts`)

- Migration enables RLS on all user-owned tables
- Policies reference `auth.uid()`
- No UPDATE/DELETE policies on `audit_events`
- Private `trade-screenshots` bucket

## Not automated yet (manual)

- Live dual-user RLS probe against EdgeBook Supabase
- End-to-end signup → onboarding → plan → journal → analytics in browser
- Screenshot upload against Storage with signed URL fetch
- Vercel preview smoke test after project creation

## Fixed human-readable fixture

```
Account balance: $294.54
Short entry: $73.46
Stop: $74.60
Target: $71.20
Margin: $45
Leverage: 10x
→ Notional ≈ $450 (distinct from margin)
```
