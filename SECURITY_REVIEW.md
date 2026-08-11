# EdgeBook Security Review

**Scope:** `UniSOLdev/EdgeBook` + Supabase `EdgeBook` (`xpwwxzqcpsytdwhfzspv`)  
**Out of scope:** LINKR / PBPP (read-only references only)

## Isolation

| Check | Status |
|-------|--------|
| Separate GitHub repo | Pass |
| Separate Supabase project | Pass |
| No LINKR env/secrets | Pass |
| No writes to LINKR/PBPP | Pass |
| Separate Vercel project | Documented (`edgebook`, not `linkr`) |

## V1 controls (unchanged)

- RLS on user-owned tables; `auth.uid()` scoping
- `audit_events` insert/select only for clients
- Private `trade-screenshots` bucket + signed URLs
- Zod + server-side decision re-evaluation
- Ready plans require stop-loss (DB + app)
- Hard risk / leverage / daily loss blocks

## Automation controls (added)

| Control | Status |
|---------|--------|
| Execution modes limited to DRY_RUN / PAPER / BLOFIN_DEMO | Pass (Zod + DB CHECK) |
| LIVE / production modes rejected | Pass (`assertSafeExecutionMode`, `assertDemoBaseUrl`) |
| BloFin production host blocked | Pass (`openapi.blofin.com` rejected) |
| Credentials via server env only | Pass (documented single-owner limitation) |
| Secrets never logged | Pass (structured logs omit keys/passphrases) |
| Kill switch ACTIVE / PAUSED / EMERGENCY_STOP | Pass |
| Fail closed on stale/unhealthy market data | Pass (pipeline) |
| Stop-loss required for automated entries | Pass |
| Idempotent signal keys | Pass (`signal_key` unique) |
| Automation table RLS | Pass (migration policies) |
| Session identity for strategy mutations | Pass (server actions use `auth.getUser()`) |

## Credential limitation (documented)

Encrypted multi-tenant credential vault is **not** implemented in this phase. BloFin DEMO keys are read from server environment variables for a single-owner development integration. Do not expose them as `NEXT_PUBLIC_*` or store them in normal application tables.

## Remaining risks & manual verification

1. Re-apply automation migration if Supabase MCP timed out during this run.
2. Two-user RLS runtime probe for `strategies` / `strategy_signals`.
3. Rotate any demo keys that were pasted into chat or logs.
4. Confirm worker host egress is limited to demo BloFin + EdgeBook Supabase.
5. Production Vercel project still needs owner linking if not already created.
