# EdgeBook Architecture

**Product:** EdgeBook  
**Tagline:** Plan the trade. Know the risk. Learn from every move.  
**Version target:** V1 (manual planning, journaling, analytics — no live execution)

## 1. Isolation principles

EdgeBook is a **separate product** from LINKR.

| Concern | Rule |
|--------|------|
| Repository | `UniSOLdev/EdgeBook` only |
| Supabase | **New** EdgeBook project — never the active LINKR DB (`quyjxnnvfkilukwmdrcd`) |
| Vercel | **New** EdgeBook project — never modify LINKR/PBPP deployments |
| Data | No LINKR customer, CRM, workplace, or link data |
| Secrets | Never copy production secrets; placeholders only in `.env.example` |
| Migrations | Only under `supabase/migrations` in this repo |

Existing LINKR, PBPP, and sibling projects are **read-only reference**. No INSERT/UPDATE/DELETE/DDL/deploy/env changes against them.

## 2. System overview

```
┌─────────────────────────────────────────────────────────────┐
│                     EdgeBook (Next.js App)                   │
│  Marketing (public) │ Auth │ App shell (Dashboard … Settings)│
└─────────────┬───────────────────────┬───────────────────────┘
              │ SSR / Server Actions  │ Browser (anon key)
              ▼                       ▼
┌──────────────────────┐   ┌──────────────────────────────────┐
│  Risk & Decision     │   │  Supabase (EdgeBook project)     │
│  engines (pure TS)   │   │  Auth · Postgres · Storage · RLS │
│  decimal-safe math   │   └──────────────────────────────────┘
└──────────────────────┘
              │
              ▼ (future)
┌──────────────────────────────────────┐
│  PaperTradingAdapter interface       │
│  (BloFin demo / Alpaca / market data)│
│  — not connected in V1               │
└──────────────────────────────────────┘
```

## 3. Technical stack

| Layer | Choice | Rationale |
|------|--------|-----------|
| Framework | Next.js App Router | Proven UniSOLdev pattern (PBPP/LINKR family) |
| Language | TypeScript `strict` | Safety for financial logic |
| Auth + DB | Supabase Auth + Postgres | Same family as LINKR; isolated project |
| Styling | Tailwind CSS | Mobile-first, consistent with sibling apps |
| Validation | Zod | Server + client input bounds |
| Money math | `decimal.js` | No IEEE-754 for critical calc |
| Tests | Vitest | Fast unit tests for risk math |
| Deploy | Vercel | Separate project |

## 4. Application structure

```
/
├── app/
│   ├── (marketing)/          # Landing, legal/disclosures
│   ├── (auth)/               # Sign in / sign up
│   ├── (app)/                # Authenticated shell
│   │   ├── dashboard/
│   │   ├── plan/
│   │   ├── journal/
│   │   ├── analytics/
│   │   ├── learn/
│   │   └── settings/
│   ├── auth/callback/        # Supabase OAuth/code exchange
│   └── api/                  # Narrow API routes (uploads, signed URLs)
├── components/               # UI + feature components
├── lib/
│   ├── supabase/             # client, server, middleware, env, service
│   ├── risk/                 # Decimal-safe calculators
│   ├── decision/             # Pre-trade checklist engine
│   ├── analytics/            # Performance metrics
│   ├── education/            # Static educational content
│   ├── validation/           # Zod schemas
│   ├── paper/                # Future adapter interfaces only
│   └── audit/                # Audit event helpers
├── supabase/migrations/      # EdgeBook-only schema + RLS
└── docs/                     # Planning + security + deploy docs
```

## 5. Auth model

- Email/password (and optional magic link later) via Supabase Auth.
- Middleware refreshes session cookies (`@supabase/ssr` pattern adapted from PBPP).
- Authenticated routes under `(app)` require `auth.getUser()`.
- Profile + risk settings created on first login / onboarding.
- Educational-use disclosure must be confirmed before planning trades.

## 6. Authorization model

- Every user-owned table has RLS enabled.
- Default policy pattern: `auth.uid() = user_id` (SELECT/INSERT/UPDATE/DELETE as appropriate).
- Child tables (targets, tag links, screenshots) authorize via parent ownership join.
- `audit_events` are insertable by owner; not updatable/deletable by clients.
- Service-role key is **server-only** (`server-only` package / never `NEXT_PUBLIC_`).
- Screenshots in private Storage bucket; short-lived signed URLs.

## 7. Core domain modules

### 7.1 Risk engine (`lib/risk`)

Pure functions over decimal inputs:

- Position notional, margin, quantity, effective leverage
- Max $ loss at stop, account % risk
- Target profits, R:R, break-even after fees
- Generic liquidation estimate (labeled approximate)
- Return on margin / account

### 7.2 Decision engine (`lib/decision`)

Evaluates plan + user risk settings → `ready | aggressive | wait | blocked`.

Every finding includes explanation text. Never claims market direction certainty.

### 7.3 Journal

Preserves original plan snapshot (JSONB) immutably; material edits write `audit_events`.

### 7.4 Analytics

Derived from closed/journaled trades; sample-size caveats when N is small.

### 7.5 Learning

Static educational copy keyed by topic; clearly labeled as education, not advice.

## 8. UI / UX architecture

- Mobile-first app shell: bottom nav on small screens, side nav on desktop.
- Calm, high-trust visual language — no casino aesthetics.
- Plan Trade screen prioritizes Exposure, Margin, Risk at stop, Account risk, Target reward, R:R, Setup status.
- CSS variables for brand tokens; expressive fonts (not Inter/Roboto/Arial system defaults).

## 9. Environment boundaries

| Variable | Client? | Notes |
|---------|---------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | EdgeBook project only |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | RLS-enforced |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-only |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical URL |
| Broker / exchange keys | — | **Not present in V1** |

## 10. Non-goals (V1)

- Live-money trading or broker order placement
- Auto-trading, signal copying, autonomous agents
- Profit guarantees or predictive “signals as facts”
- Connecting to LINKR production data
- Full OCR of exchange screenshots as source of truth

## 11. Future extension points

- `PaperTradingAdapter` + market data provider interfaces in `lib/paper/`
- Options pricing modules (beyond placeholder planning)
- Billing/subscriptions (architecture reserved; not required for V1 core)

## 12. Deployment topology

1. GitHub: `UniSOLdev/EdgeBook`
2. Supabase: new project named `EdgeBook`
3. Vercel: new project linked to EdgeBook repo
4. Env vars set only on EdgeBook Vercel/Supabase

## 13. Audit sources used

See `EDGEBOOK_REUSE_PLAN.md` for what was inspected (read-only) and what was unavailable.
