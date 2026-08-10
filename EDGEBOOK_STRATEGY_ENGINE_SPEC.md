# EdgeBook Strategy Engine Spec

## 1. Philosophy

Deterministic, rule-based, explainable, testable, auditable.  
**Do not enter simply because price touches a level.**

Core sequence:

```
LEVEL → TOUCH → REACTION → BREAK|REJECTION → RETEST → CONFIRMATION → ENTRY → SL/TP → JOURNAL
```

## 2. Setup types (V1)

| Code | Direction | Summary |
|------|-----------|---------|
| `SUPPORT_RECLAIM_LONG` | LONG | Below/through support → reclaim above → retest holds → long |
| `SUPPORT_BREAKDOWN_SHORT` | SHORT | Break below support → retest from below fails → short |
| `RESISTANCE_REJECTION_SHORT` | SHORT | Touch resistance → reject (close back below) → short |
| `RESISTANCE_BREAKOUT_LONG` | LONG | Break above resistance → retest from above holds → long |

## 3. State machine

States:

```
IDLE
APPROACHING_LEVEL
LEVEL_TOUCHED
WAITING_FOR_REACTION
BREAK_DETECTED
REJECTION_DETECTED
WAITING_FOR_RETEST
RETEST_IN_PROGRESS
RETEST_CONFIRMED
SIGNAL_READY
ENTRY_PENDING
POSITION_OPEN
POSITION_MANAGING
POSITION_CLOSED
COOLDOWN
INVALIDATED
ERROR
```

Every transition records:

- `timestamp`
- `previous_state` / `new_state`
- `triggering_price`
- `candle` snapshot
- `reason_code`
- `explanation` (human-readable)

Invalid transitions → `ERROR` (fail closed), never silent skip into entry.

### Example: support reclaim long

```
IDLE → APPROACHING_LEVEL → LEVEL_TOUCHED
  → WAITING_FOR_REACTION
  → REJECTION_DETECTED (wick/close back above after dip)
  → WAITING_FOR_RETEST
  → RETEST_IN_PROGRESS
  → RETEST_CONFIRMED
  → SIGNAL_READY
```

### Example: support breakdown short

```
LEVEL_TOUCHED → BREAK_DETECTED → WAITING_FOR_RETEST
  → RETEST_IN_PROGRESS (from underneath)
  → RETEST_CONFIRMED (failed reclaim)
  → SIGNAL_READY (SHORT)
```

## 4. Level model

Manual levels only in V1 (no auto S/R detection).

| Field | Notes |
|-------|-------|
| price | Level mid |
| type | `SUPPORT` \| `RESISTANCE` |
| tolerance_pct | Default `0.10` |
| timeframe | e.g. `3m` |
| label / notes | optional |
| enabled | bool |
| expires_at | optional |

Zone = `[price * (1 - tol), price * (1 + tol)]` for support/resistance proximity.

## 5. Rule defaults

### Touch
- Wick into zone counts as touch
- Close inside zone also counts

### Break
- Requires **confirmed** candle close beyond level by ≥ `min_break_distance_pct` (default `0.05%`)
- Uses completed candles only (`confirm=1`)

### Rejection
- Wick through level and close back on original side
- Optional min wick/body ratio (default off)

### Retest
- Max bars after break: `12` (timeframe bars)
- Max distance from level: `tolerance_pct * 2`
- Requires hold: at least `1` completed candle close on confirmed side

### Entry
- Only after `RETEST_CONFIRMED`
- Market order in DEMO/PAPER by default
- Stop required (structure: beyond level by buffer `0.05%`)
- Target: next opposing level if present, else `2R`
- Min R:R from strategy (default 1.0) and user settings

## 6. Candle processing (no lookahead)

- Engine consumes candles in ascending time order
- Only `confirm=1` candles advance setup confirmation
- In-progress candle may update `APPROACHING_LEVEL` / touch hints only
- Replay harness feeds the same API as live

## 7. Filters (optional, modular)

| Filter | Modes |
|--------|-------|
| BTC_DIRECTION_FILTER | `OFF` / `WARNING_ONLY` / `REQUIRED` |
| RSI | `OFF` / `WARNING_ONLY` / `REQUIRED` |
| MA | `OFF` / `WARNING_ONLY` / `REQUIRED` |
| Volume | `OFF` / `WARNING_ONLY` / `REQUIRED` |

V1 implements filter interfaces; BTC filter has simple structure check; RSI/MA/volume stubs record `OFF` unless configured with provided series.

## 8. Idempotent signal ID

```
sha256(
  strategy_id + "|" +
  symbol + "|" +
  level_id + "|" +
  setup_type + "|" +
  confirmation_candle_ts
)
```

Unique DB constraint on `signal_key`.

## 9. Risk sizing (existing engine)

Use `calculateTrade` with `sizeFromRiskPct` + stop:

```
qty = (balance * risk%) / |entry - stop|
notional = qty * entry
margin = notional / leverage
```

Then enforce leverage/notional ceilings and venue lot/tick/min size.
