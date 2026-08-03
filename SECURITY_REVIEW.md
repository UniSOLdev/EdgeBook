# EdgeBook Security Review (V1)

**Scope:** `UniSOLdev/EdgeBook` application + Supabase project `EdgeBook` (`xpwwxzqcpsytdwhfzspv`)  
**Out of scope:** LINKR and sibling production systems (read-only references only)

## Isolation

| Check | Status |
|-------|--------|
| Separate GitHub repo | Pass |
| Separate Supabase project | Pass — migrations applied only to EdgeBook |
| No LINKR env/secrets copied | Pass — `.env.example` placeholders only |
| No writes to LINKR/PBPP | Pass (enforced by process) |
| Separate Vercel project required | Documented — create new `edgebook` project; do not reuse `linkr` |

## Controls implemented

- RLS enabled on all user-owned tables; policies use `auth.uid()`
- `audit_events`: SELECT + INSERT only (no client UPDATE/DELETE policies)
- Private Storage bucket `trade-screenshots` with uid-prefixed path policies
- Signed URLs (10 minutes) for screenshot access
- Service role module marked `server-only`
- Zod validation on onboarding, settings, and trade plan writes
- Decision engine re-evaluated server-side on save
- DB constraint: `decision_status = ready` requires stop-loss
- Hard risk / leverage / daily loss blocks in decision engine
- Safe client error messages; structured server logging
- Auth middleware for app routes
- Educational disclosure required before planning
- No broker credentials accepted

## Advisor follow-ups addressed

- Set `search_path` on `set_updated_at` / `handle_new_user`
- Revoked EXECUTE on `handle_new_user` from `anon` / `authenticated` (trigger-only)

## Remaining risks & manual verification

1. **Two-user RLS runtime test** — create two auth users; confirm A cannot read B’s `trade_plans` / screenshots via anon client.
2. **Auth email confirmation settings** — configure Supabase Auth redirects for production domain.
3. **Service role key** — store only in Vercel server env if used; never expose to client.
4. **Rate limiting** — V1 relies on basic controls; add Upstash/Vercel WAF for production abuse.
5. **Vercel project** — must be newly created and linked only to EdgeBook repo.
6. **Screenshot malware** — MIME/size checks only; no virus scanning in V1.
7. **Liquidation estimates** — labeled approximate; do not treat as venue-exact.
8. **Statistical analytics** — small-sample caveats shown; users may still over-interpret.
9. **Function privileges** — re-run Supabase security advisors after future migrations.
10. **No live trading** — keep adapters unimplemented until explicit approval.

## Conclusion

V1 meets the isolation and baseline authorization goals for a manual education/planning product. Production go-live should complete the manual RLS dual-user verification and deploy via a dedicated Vercel project with EdgeBook-only secrets.
