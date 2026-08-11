# Future Paper Trading Plan

Manual V1 shipped adapter **interfaces**. Strategy automation now implements three execution modes on top of those boundaries:

| Mode | Behavior |
|------|----------|
| `DRY_RUN` | Signals only — no simulated or exchange order |
| `PAPER` | EdgeBook-internal simulation (`PaperExecutionProvider`) |
| `BLOFIN_DEMO` | Official BloFin **demo** API only |

There is **no LIVE mode**. Production BloFin hosts are rejected in code.

## Existing interfaces (kept)

`lib/paper/types.ts`:

- `PaperTradingAdapter` — balance, place/cancel paper orders
- `MarketDataProvider` — quotes
- `UnimplementedPaperAdapter` — legacy stub

## New provider layer (extends, does not replace)

- `lib/providers/market-data.ts` — `MarketDataProviderV2`
- `lib/providers/execution.ts` — `ExecutionProvider`
- `lib/providers/paper-execution.ts` — internal PAPER simulator
- `lib/providers/dry-run-execution.ts` — DRY_RUN no-op
- `lib/providers/blofin/*` — DEMO market + execution adapters

## Candidate venues (later)

| Venue | Use | Notes |
|-------|-----|-------|
| BloFin demo | Crypto perps automation | **Implemented for DEMO only** |
| Alpaca paper | US equities paper | Not started; same safety rules |
| Generic market data | Pricing for planning | Optional |

## Integration rules

1. Credentials only in server env (`BLOFIN_DEMO_*`); never `NEXT_PUBLIC_`.
2. Never accept withdrawal-capable or live-trading master keys.
3. Map fills into `automation_*` + journal bridge without rewriting historical config snapshots.
4. Keep venue SDK code behind adapter boundaries.
5. Label paper/demo clearly in UI and DB.
6. Rate-limit venue API calls; fail closed on repeated errors / stale data.
7. No autonomous **live** trading, copy trading, or production endpoints.
8. Background monitoring requires `npm run worker:strategy` (or equivalent durable host) — not a browser tab / Vercel serverless WS.

## Suggested remaining rollout

1. Optional private WebSocket candle stream in the worker (REST polling works today)
2. Fill reconciliation loop + partial fills
3. Break-even / trailing stop (post-V1 automation)
4. Multi-user encrypted credential vault (replace single-owner env limitation)
