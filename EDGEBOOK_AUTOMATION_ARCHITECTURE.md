# EdgeBook Automation Architecture

**Phase:** Strategy Automation + BloFin DEMO Execution  
**Product constraint:** DEMO / PAPER / DRY_RUN only — no live-money path.

## 1. Goals

Allow users to define support/resistance levels and deterministic strategy rules, monitor market prices, detect break/rejection/retest confirmation, generate explainable signals, optionally execute on BloFin **DEMO**, and journal every signal/order/fill into existing EdgeBook systems.

This is **not** an AI prediction engine.

## 2. What we reuse (do not rewrite)

| Existing | Path | Reuse |
|----------|------|-------|
| Risk engine | `lib/risk/calculate.ts` | Position sizing from account risk % + stop distance |
| Decision engine | `lib/decision/engine.ts` | Pre-trade gating (stop, hard max, leverage, daily loss, R:R) |
| Decimal helpers | `lib/risk/decimal.ts` | All monetary math |
| Paper adapter stubs | `lib/paper/types.ts` | Extended, not replaced |
| Trade plans / journal / audit / analytics | existing tables + `summarizeTrades` | Link automated trades |
| Auth + RLS patterns | Supabase SSR | Same ownership model |
| Server actions pattern | `lib/actions/*` | Human strategy CRUD |

## 3. New modules

```
lib/automation/
  types.ts                 # domain enums & DTOs
  errors.ts                # typed fail-closed errors
  kill-switch.ts           # global automation state
  idempotency.ts           # signal / order keys
  pipeline.ts              # signal → risk → decision → execute
  journal-bridge.ts        # write trade_plans / executions / journal
lib/strategy/
  state-machine.ts         # deterministic transitions
  setups.ts                # four V1 setup detectors
  engine.ts                # candle-driven strategy runner
  levels.ts                # zone helpers
  replay.ts                # historical candle harness (no lookahead)
lib/providers/
  market-data.ts           # MarketDataProvider interface
  execution.ts             # ExecutionProvider interface
  paper-execution.ts       # PAPER mode simulator
  dry-run-execution.ts     # DRY_RUN no-op
  blofin/
    config.ts              # DEMO URL hard-lock
    sign.ts                # HMAC signing
    rest.ts                # REST client
    market-data.ts         # BloFin demo market data
    execution.ts           # BloFin demo execution
    normalize.ts           # venue → domain types
scripts/run-strategy-worker.ts
```

## 4. Execution modes (exhaustive)

| Mode | Behavior |
|------|----------|
| `DRY_RUN` | Signal + audit only |
| `PAPER` | Internal simulated fills |
| `BLOFIN_DEMO` | Official demo REST only |

**No `LIVE` mode exists in types, Zod, DB checks, or UI.**  
Any configured base URL containing `openapi.blofin.com` without `demo-trading` is rejected at boot.

## 5. Runtime topology

```
Browser (Strategies / Bots UI)
        │ Server Actions (CRUD, enable/disable, kill switch)
        ▼
Supabase (strategies, levels, signals, orders, state, RLS)
        ▲
Local/Prod Worker (scripts/run-strategy-worker.ts)
        │ MarketDataProvider (WS/REST)
        │ StrategyEngine (state machine)
        │ Pipeline → ExecutionProvider
        ▼
BloFin DEMO API  OR  Paper simulator  OR  Dry-run sink
```

### Vercel limitation (documented)

Standard Vercel serverless functions **cannot** hold persistent WebSockets. Continuous monitoring runs via:

1. **Local/dev worker:** `npm run worker:strategy`
2. **Production:** a long-running Node worker (Fly/Render/VM) using the same script, service-role or user-scoped credentials as documented

The Next.js app remains the control plane + journal UI.

## 6. Signal → order pipeline

1. Strategy emits `SIGNAL_READY`
2. Freshness check (stale → fail closed)
3. Provider health check
4. Instrument metadata (tick/lot/min)
5. `calculateTrade` (existing risk engine)
6. `evaluateTradeDecision` (existing decision engine)
7. Automation guards (cooldown, max trades/day, concurrent, kill switch, duplicate)
8. Persist immutable `strategy_signals` (+ config snapshot)
9. Mode-specific execution
10. Confirm order/fill (never assume fill from HTTP 200)
11. Attach SL/TP; if protection fails → critical + kill new entries + attempt DEMO close
12. Journal bridge → `trade_plans` / `trade_executions` / `trade_journal_entries`
13. Analytics via existing summarizer

## 7. Safety boundaries

- Kill switch: `ACTIVE` | `PAUSED` | `EMERGENCY_STOP`
- Fail closed on stale data, offline provider, ambiguous order state
- Automation may tighten risk; never weaken EdgeBook hard max / stop rules
- Secrets: server env only for single-owner DEV (`BLOFIN_DEMO_*`); never client-exposed
- No withdrawal/transfer/deposit endpoints called

## 8. Schema additions

See `EDGEBOOK_DATABASE_PLAN` extension via migration  
`20260810220000_edgebook_automation_schema.sql` — strategies, levels, rules, runtime state, events, signals, orders, fills, positions, risk events, provider health, kill switch.

Link to existing `trade_plans` / `trade_executions` / `trade_journal_entries` / `audit_events` where appropriate.

## 9. Defaults (sensible)

| Setting | Default |
|---------|---------|
| Timeframe | `3m` |
| Direction | `BOTH` |
| Execution mode | `DRY_RUN` |
| Account risk % | user default (1%) |
| Leverage | `5` (capped by user max) |
| Margin mode | `isolated` |
| Zone tolerance | `0.10%` |
| Cooldown | `15` minutes |
| Max trades/day | `5` |
| Max concurrent | `1` |
| Min R:R | `1.0` |
| BTC filter | `OFF` |
| Indicator filters | `OFF` |
