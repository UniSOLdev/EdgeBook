# BloFin DEMO Integration Plan

## Official documentation references

Primary source (verified 2026-08-10):

- [BloFin API Documents](https://docs.blofin.com/index.html)

Confirmed demo endpoints from official docs:

| Surface | URL |
|---------|-----|
| REST (DEMO) | `https://demo-trading-openapi.blofin.com` |
| Public WS (DEMO) | `wss://demo-trading-openapi.blofin.com/ws/public` |
| Private WS (DEMO) | `wss://demo-trading-openapi.blofin.com/ws/private` |

Production URLs (explicitly **forbidden** in EdgeBook):

- `https://openapi.blofin.com`
- `wss://openapi.blofin.com/ws/*`

SDK confirmation: [blofin/blofin-sdk-python](https://github.com/blofin/blofin-sdk-python) `DemoClient` / `isDemo=True`.

## Authentication (official)

Headers:

- `ACCESS-KEY`
- `ACCESS-SIGN` — HMAC-SHA256(prehash) → hex string → Base64(hex UTF-8 bytes)
- `ACCESS-TIMESTAMP` — ms
- `ACCESS-NONCE` — UUID
- `ACCESS-PASSPHRASE`

Prehash:

```
path + method + timestamp + nonce + body
```

- GET: body empty string
- POST: compact JSON (no extra spaces)
- Path includes query string when present

WS login sign path: `GET /users/self/verify` with empty body.

## REST endpoints used (DEMO host only)

### Market (public)

| Method | Path | Use |
|--------|------|-----|
| GET | `/api/v1/market/instruments` | tick/lot/min/max leverage |
| GET | `/api/v1/market/tickers` | last/bid/ask + ts |
| GET | `/api/v1/market/candles` | OHLCV; `confirm` 0/1 |

### Account (private)

| Method | Path | Use |
|--------|------|-----|
| GET | `/api/v1/account/balance` | demo equity/available |
| GET | `/api/v1/account/positions` | open positions |
| GET | `/api/v1/account/leverage-info` | current leverage |
| POST | `/api/v1/account/set-leverage` | set leverage before entry |

### Trade (private)

| Method | Path | Use |
|--------|------|-----|
| POST | `/api/v1/trade/order` | place (supports tp/sl trigger fields) |
| POST | `/api/v1/trade/order-tpsl` | attach TP/SL |
| POST | `/api/v1/trade/cancel-order` | cancel |
| GET | `/api/v1/trade/orders-pending` | open orders |
| GET | `/api/v1/trade/orders-history` | history |
| GET | `/api/v1/trade/fills` | fills |

> Exact cancel/history path names are validated against docs at implementation time; client centralizes paths in `lib/providers/blofin/rest.ts` and rejects non-demo hosts.

**Never called:** withdrawal, deposit, transfer, copy-trading, production host.

## Quantity / contract rules

From instruments response (example BTC-USDT):

- `contractValue` — underlying per contract
- `minSize`, `lotSize`, `tickSize`
- `maxLeverage`, `maxMarketSize`, `maxLimitSize`

EdgeBook normalizes user risk sizing (base units) → venue contract size using instrument metadata before place.

Symbols for V1 tests: `ETH-USDT`, `BTC-USDT` (`instType=SWAP` linear).

## Adapter mapping

| EdgeBook | BloFin |
|----------|--------|
| symbol | `instId` |
| long entry | `side=buy` (+ positionSide per mode) |
| short entry | `side=sell` |
| marginMode | `isolated` / `cross` (strategy default isolated) |
| leverage | `set-leverage` then order |
| stop | `slTriggerPrice` / `order-tpsl` |
| target | `tpTriggerPrice` / `order-tpsl` |

Responses normalized to domain types in `normalize.ts` — no BloFin types leak into UI/strategy.

## Credential model (this phase)

Single-owner development:

```
BLOFIN_DEMO_API_KEY=
BLOFIN_DEMO_API_SECRET=
BLOFIN_DEMO_API_PASSPHRASE=
BLOFIN_DEMO_BASE_URL=https://demo-trading-openapi.blofin.com
```

- Server/worker only
- Never `NEXT_PUBLIC_`
- Never stored in normal app tables
- Never logged
- Encrypted multi-user vault deferred; limitation documented in security plan

## Hard rejects

Boot/config throws if:

- Base URL is production openapi host
- Base URL missing `demo-trading`
- Execution mode string is `LIVE` / `PRODUCTION`
- Withdrawal-capable operations requested

## Health / fail-closed

`health()` fails when:

- REST error streak
- Heartbeat older than freshness SLA (default 15s tickers, 2× timeframe for candles)
- Signature/auth failures

Pipeline will not place orders if unhealthy.
