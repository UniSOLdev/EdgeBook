# EdgeBook Automation Test Plan

## Unit — strategy / state machine

- Touch does not enter
- Support reclaim long happy path
- Support breakdown short
- Resistance rejection short
- Resistance breakout long
- Break without retest → no signal
- Retest without confirmation → no signal
- Invalid transition → ERROR
- Replay has no lookahead (future candles unused)
- Expired level → INVALIDATED
- Cooldown after close

## Unit — risk / automation guards

- Reuse existing risk tests
- sizeFromRiskPct automation case (e.g. $400, 1%, stop $10 → 0.4 ETH)
- Kill switch blocks orders
- Max trades/day / cooldown / concurrent
- Duplicate signal_key ignored
- LIVE mode rejected by Zod
- Production BloFin URL rejected

## Unit — BloFin client (mocked)

- Sign prehash for GET/POST
- Demo host accepted; production rejected
- Malformed response / timeout / 429
- Order accepted vs rejected
- Partial vs full fill normalization
- Failed stop placement → critical path

## Integration (where feasible)

- Pipeline DRY_RUN persists signal only
- Pipeline PAPER creates simulated fill + journal bridge fields
- RLS assumption tests extended for new tables

## Manual acceptance

See README automation section: ETH-USDT DRY_RUN → PAPER → BLOFIN_DEMO with kill switch.
