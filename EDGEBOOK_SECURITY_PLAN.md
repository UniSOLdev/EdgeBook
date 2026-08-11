# EdgeBook Security Plan

## 1. Threat model (V1)

| Asset | Threat | Control |
|-------|--------|---------|
| User trade journals | Cross-user read/write | RLS on every table; server auth checks |
| Screenshots | Public leakage | Private bucket; signed URLs ≤ 10 min |
| Risk settings | Tampering to bypass UI | Server-side Zod + re-evaluate decision engine on write |
| Service role key | Client exposure | Never `NEXT_PUBLIC_`; `server-only` module |
| Auth session | Fixation / theft | Supabase SSR cookies; HTTPS on Vercel |
| Financial misunderstanding | User over-risk | Hard blocks; disclosures; no profit promises |
| Broker funds | N/A in V1 | No broker credentials accepted or stored |

## 2. Isolation from LINKR / siblings

- Separate Supabase project: `EdgeBook` (`xpwwxzqcpsytdwhfzspv`)
- Never point EdgeBook env at LINKR (`quyjxnnvfkilukwmdrcd`)
- No shared service-role keys
- No migrations applied to LINKR
- No Vercel env changes on LINKR/PBPP projects

## 3. Authentication

- Supabase Auth email/password for V1
- Middleware validates session on `(app)/*`
- Sign-out clears cookies
- Onboarding disclosure timestamp required before trade plan create

## 4. Authorization & RLS

- Enable RLS on all user-owned tables before any data insert
- Policy pattern: `auth.uid() = user_id` (or `profiles.id`)
- `audit_events`: authenticated INSERT/SELECT only — no UPDATE/DELETE
- Deny-by-default: no public anon write policies on trading tables
- Server Actions re-check `auth.getUser()` before mutations

## 5. Input validation

- Zod schemas for all writes
- Bounds per `EDGEBOOK_RISK_MATH_SPEC.md`
- Reject non-finite numbers, empty symbols, invalid side/stop geometry
- File uploads: MIME allowlist (jpeg/png/webp), max 5MB V1

## 6. Rate limiting

- Sensitive actions (auth, plan save, upload): middleware or route-level soft limits (in-memory/IP token bucket for V1; document upgrade to Upstash later)
- Upload: max N screenshots per plan

## 7. Error handling

- Client sees safe messages (“Unable to save trade”)
- Server logs error codes without leaking SQL/internals
- No stack traces in production responses

## 8. Secrets management

| Secret | Storage |
|--------|---------|
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel env / local `.env.local` (gitignored) |
| Anon key | Public by design; protected by RLS |
| Broker API keys | **Forbidden in V1** |
| Withdrawal-capable credentials | **Never** |

`.env.example` contains placeholders only.

## 9. Storage security

- Bucket `trade-screenshots` private
- Storage policies: path first segment = `auth.uid()`
- Signed URL TTL short
- No public CDN for journals

## 10. Content & compliance posture

- Educational disclosures on signup/onboarding
- UI copy: no guaranteed returns, no “signals as facts”
- Decision engine explains uncertainty
- Paper vs planned vs open labels always visible

## 11. Testing security assumptions

- Unit tests: user A cannot build queries that imply access to user B (policy SQL review + helper tests)
- Manual: verify RLS with two test users on EdgeBook project only
- No penetration testing against LINKR

## 12. Incident readiness (lightweight)

- Ability to rotate anon/service keys in EdgeBook Supabase + Vercel
- Audit trail for material trade mutations
- Disable uploads via feature flag env if abuse

## 13. V1 non-goals

- SOC2 evidence pack
- SSO/SAML
- Team/organization ACL
- Live trading credential vault
