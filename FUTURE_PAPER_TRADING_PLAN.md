# Future Paper Trading Plan

V1 ships **interfaces only**. No broker or exchange connections are active.

## Adapter interfaces

Implemented stubs in `lib/paper/types.ts`:

- `PaperTradingAdapter` — balance, place/cancel paper orders
- `MarketDataProvider` — quotes
- `UnimplementedPaperAdapter` — throws until approved

## Candidate venues (later)

| Venue | Use | Notes |
|-------|-----|-------|
| BloFin demo | Crypto perps paper | Isolate credentials; never withdrawal-capable keys |
| Alpaca paper | US equities paper | OAuth/app keys in server env only |
| Generic market data | Pricing for planning | Separate from execution adapter |

## Integration rules

1. Complete and approve manual V1 (this release) first.
2. Store credentials only in server env; never `NEXT_PUBLIC_`.
3. Never accept withdrawal-capable or live-trading master keys.
4. Map fills back into `trade_executions` + journal without mutating `plan_snapshot`.
5. Keep venue SDK code behind adapter boundaries under `lib/paper/<venue>/`.
6. Label every synced position as **paper** in UI and DB (`is_paper` / status).
7. Rate-limit venue API calls; circuit-break on repeated errors.
8. Do not auto-trade, copy signals, or place autonomous orders.

## Suggested rollout order

1. Read-only market data provider (optional aids to planning)
2. Paper account balance sync
3. Manual “submit paper order” from an approved plan (explicit user click)
4. Fill reconciliation + journal helpers
5. Venue-specific liquidation formulas (replace generic estimates where known)
