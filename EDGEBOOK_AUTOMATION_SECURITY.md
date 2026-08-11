# EdgeBook Automation Security

## Threat model additions

| Asset | Threat | Control |
|-------|--------|---------|
| Demo API secrets | Client leak | Server/worker env only; never returned by routes |
| Live trading | Accidental production URL | Hard-lock demo host; reject production |
| Cross-user strategies | IDOR | RLS `auth.uid() = user_id`; session identity |
| Duplicate DEMO orders | Double-submit | Idempotent signal_key + execution attempt keys |
| Stop missing | Unprotected position | Pipeline requires stop; protection failure → emergency |
| Stale data | Bad entries | Freshness gate fail-closed |
| Kill switch bypass | Continued entries | Checked before every order |

## Execution mode allowlist

Zod + DB check constraint:

```
DRY_RUN | PAPER | BLOFIN_DEMO
```

No LIVE enum value anywhere.

## Secrets

- `BLOFIN_DEMO_API_SECRET` / passphrase: process env
- Logging redacts Authorization-like headers and secret fields
- `provider_connections` stores **metadata only** (label, last health, mode) — not secrets

## RLS

All automation tables enable RLS with own-row policies.  
`automation_kill_switch_events` and signals/orders scoped by `user_id`.

Service-role worker must still filter by strategy owner; never trust client-supplied user_id for authz.

## Audit events

Record: strategy CRUD, enable/disable, mode change, kill switch, order attempt/reject, stop protection failed, provider disconnect, risk block.

## Rate limiting

Worker: per-strategy evaluation interval ≥ candle timeframe / 2.  
REST: respect BloFin rate limits; backoff on 429.

## Fail closed list

Typed errors in `lib/automation/errors.ts` — any of these blocks order placement:

`STALE_MARKET_DATA`, `PROVIDER_OFFLINE`, `RISK_LIMIT_EXCEEDED`, `INVALID_STRATEGY_STATE`, `ORDER_REJECTED`, `ORDER_TIMEOUT`, `STOP_PROTECTION_FAILED`, `DUPLICATE_SIGNAL`, `KILL_SWITCH_ACTIVE`, `DAILY_LOSS_LIMIT`, `INVALID_INSTRUMENT_PRECISION`, `LIVE_TRADING_FORBIDDEN`
