# EdgeBook Database Plan

**Project:** New Supabase project `EdgeBook` (separate from LINKR `quyjxnnvfkilukwmdrcd`).  
**Migrations:** `supabase/migrations/*` in this repository only.

## 1. Design principles

- Normalize user-owned trading entities
- RLS on every user-owned table
- Store monetary values as `numeric` in Postgres; compute in app with `decimal.js`
- Preserve original trade plan snapshots (JSONB) for audit integrity
- Immutable `audit_events` from the client perspective
- Private screenshot storage; DB stores metadata + storage path only

## 2. Enumerations

```sql
asset_class: stock | crypto_spot | crypto_perp | options_placeholder
trade_side: long | short
trade_status: planned | open | closed | skipped | paper
decision_status: ready | aggressive | wait | blocked
experience_level: beginner | intermediate | advanced
margin_mode: isolated | cross | none
emotional_state: calm | anxious | euphoric | frustrated | revenge | other
```

## 3. Tables

### profiles
Extends auth user with display preferences (no Stripe fields in V1).

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | `= auth.users.id` |
| email | text | |
| display_name | text | |
| experience_level | text | |
| disclosure_accepted_at | timestamptz | required before planning |
| onboarding_completed_at | timestamptz | |
| created_at / updated_at | timestamptz | |

### user_risk_settings
| Column | Type | Default |
|--------|------|---------|
| user_id | uuid PK FK profiles | |
| preferred_currency | text | `USD` |
| default_risk_pct | numeric | `1.0` |
| hard_max_risk_pct | numeric | `2.0` |
| max_leverage | numeric | `10` |
| daily_loss_limit_pct | numeric | `3.0` |
| warn_below_rr | numeric | `1.0` |
| updated_at | timestamptz | |

### trading_accounts
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| user_id | uuid FK | |
| name | text | e.g. Primary |
| currency | text | |
| balance | numeric | user-maintained paper/manual balance |
| available_balance | numeric | optional; defaults to balance |
| is_default | boolean | |
| created_at / updated_at | timestamptz | |

### trade_plans
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| user_id | uuid | |
| account_id | uuid FK | |
| symbol | text | |
| asset_class | text | |
| side | text | |
| status | text | planned/open/closed/skipped/paper |
| entry_price | numeric | |
| stop_loss_price | numeric | required for ready |
| account_balance_snapshot | numeric | |
| quantity | numeric | |
| notional | numeric | |
| margin_amount | numeric | |
| leverage | numeric | |
| fees_estimated | numeric | |
| funding_estimated | numeric | |
| timeframe | text | |
| thesis | text | |
| invalidation | text | |
| notes | text | |
| margin_mode | text | |
| support_level | numeric null | manual |
| resistance_level | numeric null | manual |
| decision_status | text | |
| decision_payload | jsonb | checklist findings |
| calc_payload | jsonb | computed metrics snapshot |
| plan_snapshot | jsonb | immutable original at create |
| is_paper | boolean | |
| created_at / updated_at | timestamptz | |

### trade_targets
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| trade_plan_id | uuid FK | |
| user_id | uuid | denormalized for RLS |
| sort_order | int | |
| price | numeric | |
| size_pct | numeric | portion of position, default 100 for single |

### trade_executions
Actual fills vs plan.

| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| trade_plan_id | uuid FK | |
| user_id | uuid | |
| execution_type | text | entry/exit/partial |
| price | numeric | |
| quantity | numeric | |
| fees | numeric | |
| funding | numeric | |
| executed_at | timestamptz | |
| notes | text | |

### trade_journal_entries
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| trade_plan_id | uuid FK | |
| user_id | uuid | |
| status | text | mirrors/overrides display status |
| actual_entry | numeric null | |
| actual_exit | numeric null | |
| fees_total | numeric | |
| funding_total | numeric | |
| realized_pnl | numeric null | |
| r_multiple | numeric null | |
| mistakes | text | |
| lessons | text | |
| emotional_state | text | |
| rules_followed | boolean null | |
| plan_snapshot_ref | jsonb | copy of plan at journal time |
| created_at / updated_at | timestamptz | |

### trade_screenshots
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| user_id | uuid | |
| journal_entry_id | uuid FK null | |
| trade_plan_id | uuid FK null | |
| storage_path | text | private bucket |
| mime_type | text | |
| byte_size | int | |
| caption | text | |
| confirmed_values | jsonb | user-verified extraction/entry |
| created_at | timestamptz | |

### trade_tags / trade_tag_links
User-defined tags with many-to-many to plans/journal entries.

### daily_risk_snapshots
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| user_id | uuid | |
| account_id | uuid | |
| snapshot_date | date | user timezone day (UTC date for V1) |
| planned_loss_total | numeric | |
| realized_loss_total | numeric | |
| trade_count | int | |
| unique (user_id, account_id, snapshot_date) | | |

### audit_events
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | |
| user_id | uuid | |
| entity_type | text | |
| entity_id | uuid | |
| action | text | created/updated/status_changed/... |
| before | jsonb null | |
| after | jsonb null | |
| created_at | timestamptz | |
| Client: INSERT + SELECT only | | |

### educational_progress
| Column | Type | Notes |
|--------|------|-------|
| user_id | uuid | |
| topic_key | text | |
| completed_at | timestamptz null | |
| last_viewed_at | timestamptz | |
| PK (user_id, topic_key) | | |

## 4. Storage

- Bucket: `trade-screenshots` (**private**)
- Path: `{user_id}/{trade_plan_id|journal_id}/{uuid}.{ext}`
- RLS: authenticated users read/write only their prefix
- App serves via signed URLs (≤ 10 minutes)

## 5. RLS policy template

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;

CREATE POLICY "<table>_select_own" ON <table>
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "<table>_insert_own" ON <table>
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "<table>_update_own" ON <table>
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "<table>_delete_own" ON <table>
  FOR DELETE USING (auth.uid() = user_id);
```

Special cases:

- `profiles`: `id = auth.uid()`
- `audit_events`: no UPDATE/DELETE policies for authenticated role
- Child rows via `user_id` denormalized at write time (validated server-side)

## 6. Seed / demo

Optional seed SQL for local demo:

- Demo educational topics are code-static (not DB)
- No production LINKR data

## 7. What is not in V1 schema

- Broker credentials tables
- Live order/execution venue tables
- Stripe billing tables
- Shared/team workspaces
