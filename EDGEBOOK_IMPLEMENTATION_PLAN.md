# EdgeBook Implementation Plan

Living checklist. Update after each phase. Do not mark complete unless implemented and tested.

## Status legend

- `[ ]` pending
- `[~]` in progress
- `[x]` done (implemented + checks run)

---

## V1 — Core EdgeBook (complete)

Phases 1–15 of the original manual V1 plan are complete. See git history on `main` / PR #1.

| Area | Status |
|------|--------|
| Auth, onboarding, planner, risk, decision, journal, analytics, learn | `[x]` |
| EdgeBook Supabase `xpwwxzqcpsytdwhfzspv` V1 schema + RLS | `[x]` |
| LINKR/PBPP | Untouched (read-only) |

---

## Automation + BloFin DEMO (current)

Design docs:

1. `EDGEBOOK_AUTOMATION_ARCHITECTURE.md`
2. `EDGEBOOK_STRATEGY_ENGINE_SPEC.md`
3. `BLOFIN_DEMO_INTEGRATION_PLAN.md`
4. `EDGEBOOK_AUTOMATION_SECURITY.md`
5. `EDGEBOOK_AUTOMATION_TEST_PLAN.md`

### Phase A1 — Audit + architecture docs

- [x] Audit existing EdgeBook risk/decision/journal/paper interfaces
- [x] Write five automation design docs
- [x] Update this plan + `FUTURE_PAPER_TRADING_PLAN.md`

### Phase A2 — Database schema + RLS

- [x] Migration `20260810220000_edgebook_automation_schema.sql`
- [x] RLS on all automation tables; `execution_mode` constrained to DRY_RUN/PAPER/BLOFIN_DEMO
- [~] Apply migration to EdgeBook Supabase (MCP timed out — re-apply via SQL editor/CLI if needed)

### Phase A3 — Strategy domain types

- [x] `lib/automation/types.ts`, errors, idempotency, kill-switch, precision

### Phase A4 — State machine + engine

- [x] Deterministic transitions + `canTransition` guard
- [x] Engine: touch → reaction → break/rejection → retest → signal
- [x] Four setup types (support reclaim/breakdown, resistance rejection/breakout)

### Phase A5 — Replay harness

- [x] `lib/strategy/replay.ts` (no lookahead)

### Phase A6 — Strategy UI + manual levels

- [x] `/strategies`, `/strategies/new`, `/strategies/[id]`
- [x] Nav: Strategies + Bots
- [x] Manual support/resistance entry

### Phase A7 — Market-data provider

- [x] `MarketDataProviderV2` + BloFin demo REST market data (WS-ready constants documented)

### Phase A8 — Execution provider

- [x] `ExecutionProvider` + DryRun + Paper + BloFin Demo adapters
- [x] Production BloFin host rejected in `assertDemoBaseUrl`

### Phase A9 — Risk-gated pipeline

- [x] `runSignalPipeline` reuses `calculateTrade` + `evaluateTradeDecision`
- [x] Kill switch, duplicate keys, stale data, stop required

### Phase A10 — Journal + analytics

- [x] `journalAutomatedSignal` → trade_plans / journal / executions
- [x] Analytics breakdowns by strategy/symbol/side + blocked signals

### Phase A11 — Kill switch + bot monitor

- [x] `/bots`, `/bots/[id]`, kill-switch controls (ACTIVE / PAUSED / EMERGENCY_STOP)

### Phase A12 — Background worker

- [x] `scripts/run-strategy-worker.ts` + `npm run worker:strategy`
- [x] Documented: Vercel serverless cannot hold persistent WS

### Phase A13 — Tests + security docs

- [x] Strategy/pipeline/signing/LIVE-rejection tests
- [x] Automation RLS assumption tests
- [x] Update SECURITY_REVIEW / TEST_REPORT / README

---

## Safety invariants (must never regress)

1. No LIVE execution mode in types, Zod, or DB checks
2. BloFin base URL must include `demo-trading`; production hosts rejected
3. Credentials server-side only (env vars for single-owner DEV)
4. Stop-loss required for automated entries
5. Fail closed on stale data / unhealthy provider / ambiguous order state
6. Kill switch can block new entries/orders without deleting logs

---

## Phase completion log

| Phase | Checks |
|-------|--------|
| V1 core | Prior: 29 tests; typecheck/lint/build green |
| Automation A1–A13 | See latest `TEST_REPORT.md` |
| EdgeBook Supabase automation DDL | File ready; apply if MCP/SQL timeout persisted |
| LINKR/PBPP | Untouched |
