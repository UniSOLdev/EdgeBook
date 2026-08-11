# EdgeBook Reuse Plan

## 1. Audit limitation (blocking source access)

| Source | Status | Access mode |
|--------|--------|-------------|
| `UniSOLdev/linkr` GitHub (private) | **Unavailable** — clone returns “Repository not found” with this agent’s GitHub credentials | None |
| LINKR Supabase project `quyjxnnvfkilukwmdrcd` | Available for **read-only** inspection | Schema/RLS/storage listing only — **no writes** |
| LINKR Vercel project `linkr` | Available for **read-only** metadata | Deployment metadata only — **no config changes** |
| `UniSOLdev/palm-beach-property-pros` | Cloned locally under `/tmp` for pattern inspection | **Read-only** — no commits, no pushes, no deploys |
| Other UniSOLdev apps (vyra, getslumped, etc.) | Name/package listing only | Not used as copy sources |

Because LINKR application source is unavailable, EdgeBook **does not copy LINKR application code**. Patterns are reconstructed from:

1. Read-only LINKR database/RLS conventions
2. Read-only PBPP Next.js + Supabase SSR + Zod + middleware patterns
3. Product requirements in the EdgeBook brief

This limitation is **not** a blocker for V1: the required stack is well-defined and sibling UniSOLdev apps demonstrate compatible patterns.

## 2. Isolation enforcement

**Do not** modify, migrate, deploy, or reconfigure:

- LINKR GitHub branches
- LINKR Supabase (including applying migrations there)
- LINKR Vercel env/project settings
- PBPP or any sibling repo/project

**All** EdgeBook artifacts live in `UniSOLdev/EdgeBook`.

## 3. Reuse matrix

Legend: **Adapt** = rewrite in EdgeBook inspired by pattern · **Rewrite** = new EdgeBook code · **Exclude** = never bring over

| Area | Decision | Source / notes |
|------|----------|----------------|
| Next.js App Router + TS strict | **Adapt** | PBPP `tsconfig`, `next.config` shape (without PBPP business rewrites) |
| Tailwind + PostCSS | **Adapt** | PBPP toolchain; **new** EdgeBook tokens/brand |
| Supabase browser/server/middleware clients | **Adapt** | PBPP `lib/supabase/{client,server,middleware,env,service}.ts` pattern |
| Auth session cookie refresh | **Adapt** | PBPP middleware `updateSession` |
| RLS `auth.uid() = user_id` | **Adapt** | LINKR public RLS conventions (observed) |
| Private storage + signed URLs | **Adapt** | LINKR private bucket pattern (`ops-attachments`); EdgeBook bucket `trade-screenshots` |
| Zod validation | **Adapt** | PBPP validation style; new trade/risk schemas |
| Admin/dashboard shell layout ideas | **Adapt** | Generic responsive nav concepts only |
| Help drawer / guide | **Rewrite** | No LINKR source; build EdgeBook learning drawer |
| Notifications | **Rewrite** | Minimal in-app notices; no LINKR ops notification tables |
| Billing / Stripe on profiles | **Exclude** for V1 core | LINKR `profiles.stripe_*` / plan fields are product-specific; EdgeBook may add later |
| LINKR branding, routes, CRM, links, workplaces, devices | **Exclude** | Product-specific |
| LINKR customer data / seeds | **Exclude** | Never copy |
| Env secrets from any project | **Exclude** | Placeholders only |
| Vitest setup | **Rewrite** | PBPP lacks Vitest; EdgeBook adds Vitest for risk math |
| Error boundaries / loading UI | **Adapt** | Generic Next.js `error.tsx` / `loading.tsx` patterns |
| Logging | **Rewrite** | Lightweight structured `console`/`lib/logger` — no PBPP pipeline logger copy |
| Vercel deploy config | **Adapt** | Fresh EdgeBook project; simple `vercel.json` if needed |
| Paper/broker integrations | **Rewrite interfaces only** | Not present in references |

## 4. Explicit exclusions checklist

Do **not** copy from LINKR:

- Branding, marketing copy, themes
- `links`, `link_clicks`, `linkr_devices`, workplace CRM (`op_*`, `ops_*`)
- Service pages / studio media
- Stripe customer or subscription IDs
- Lead capture / public insert policies that are CRM-specific
- Any production `.env` values

Do **not** copy from PBPP:

- Property-services domain (quotes, jobs, invoices, receipts)
- Media curation pipelines
- Public homepage marketing content
- Business-specific admin modules

## 5. What EdgeBook newly owns

- Package identity: `edgebook`
- Brand, routes, UI, educational content
- Risk math + decision engines
- Trade plan / journal / analytics schema
- Separate Supabase project + migrations
- Separate Vercel project
- Paper-trading adapter interfaces (stubs)

## 6. Copy vs new code summary (expected at ship)

| Category | Approx. share | Notes |
|----------|---------------|-------|
| Newly written domain/UI | Majority | Risk, journal, analytics, learn, planner |
| Adapted infra snippets | Small | Supabase client helpers, middleware shape |
| Copied LINKR app modules | **None** | Source unavailable + product isolation |
| Copied PBPP domain modules | **None** | Pattern reference only |

## 7. Proceed decision

No architectural blocker requiring owner input:

- LINKR source absence is documented; sibling patterns + DB conventions suffice.
- EdgeBook will provision a **new** Supabase project and **new** Vercel project.
- Work continues exclusively in this repository.
