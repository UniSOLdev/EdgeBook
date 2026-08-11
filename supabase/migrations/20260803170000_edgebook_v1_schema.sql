-- EdgeBook V1 schema + RLS
-- Apply ONLY to the EdgeBook Supabase project. Never apply to LINKR.

create extension if not exists "pgcrypto";

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  experience_level text check (experience_level in ('beginner', 'intermediate', 'advanced')),
  disclosure_accepted_at timestamptz,
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_risk_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  preferred_currency text not null default 'USD',
  default_risk_pct numeric(12,6) not null default 1.0 check (default_risk_pct > 0 and default_risk_pct <= 100),
  hard_max_risk_pct numeric(12,6) not null default 2.0 check (hard_max_risk_pct > 0 and hard_max_risk_pct <= 100),
  max_leverage numeric(12,6) not null default 10 check (max_leverage >= 1 and max_leverage <= 125),
  daily_loss_limit_pct numeric(12,6) not null default 3.0 check (daily_loss_limit_pct > 0 and daily_loss_limit_pct <= 100),
  warn_below_rr numeric(12,6) not null default 1.0 check (warn_below_rr > 0),
  updated_at timestamptz not null default now(),
  constraint risk_defaults_ordered check (default_risk_pct <= hard_max_risk_pct)
);

create table public.trading_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null default 'Primary',
  currency text not null default 'USD',
  balance numeric(24,8) not null default 0 check (balance >= 0),
  available_balance numeric(24,8) not null default 0 check (available_balance >= 0),
  is_default boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index trading_accounts_user_id_idx on public.trading_accounts (user_id);

create table public.trade_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid references public.trading_accounts (id) on delete set null,
  symbol text not null,
  asset_class text not null check (asset_class in ('stock', 'crypto_spot', 'crypto_perp', 'options_placeholder')),
  side text not null check (side in ('long', 'short')),
  status text not null default 'planned' check (status in ('planned', 'open', 'closed', 'skipped', 'paper')),
  entry_price numeric(24,12) not null check (entry_price > 0),
  stop_loss_price numeric(24,12) check (stop_loss_price is null or stop_loss_price > 0),
  account_balance_snapshot numeric(24,8) not null,
  quantity numeric(28,12),
  notional numeric(28,8),
  margin_amount numeric(28,8),
  leverage numeric(16,8),
  fees_estimated numeric(24,8) default 0,
  funding_estimated numeric(24,8) default 0,
  timeframe text,
  thesis text,
  invalidation text,
  notes text,
  margin_mode text not null default 'isolated' check (margin_mode in ('isolated', 'cross', 'none')),
  support_level numeric(24,12),
  resistance_level numeric(24,12),
  decision_status text check (decision_status in ('ready', 'aggressive', 'wait', 'blocked')),
  decision_payload jsonb not null default '{}'::jsonb,
  calc_payload jsonb not null default '{}'::jsonb,
  plan_snapshot jsonb not null default '{}'::jsonb,
  is_paper boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ready_requires_stop check (
    decision_status is distinct from 'ready' or stop_loss_price is not null
  )
);

create index trade_plans_user_id_idx on public.trade_plans (user_id);
create index trade_plans_status_idx on public.trade_plans (user_id, status);

create table public.trade_targets (
  id uuid primary key default gen_random_uuid(),
  trade_plan_id uuid not null references public.trade_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sort_order int not null default 0,
  price numeric(24,12) not null check (price > 0),
  size_pct numeric(12,6) not null default 100 check (size_pct > 0 and size_pct <= 100)
);

create index trade_targets_plan_idx on public.trade_targets (trade_plan_id);

create table public.trade_executions (
  id uuid primary key default gen_random_uuid(),
  trade_plan_id uuid not null references public.trade_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  execution_type text not null check (execution_type in ('entry', 'exit', 'partial')),
  price numeric(24,12) not null check (price > 0),
  quantity numeric(28,12) not null check (quantity > 0),
  fees numeric(24,8) not null default 0,
  funding numeric(24,8) not null default 0,
  executed_at timestamptz not null default now(),
  notes text
);

create table public.trade_journal_entries (
  id uuid primary key default gen_random_uuid(),
  trade_plan_id uuid not null references public.trade_plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('planned', 'open', 'closed', 'skipped', 'paper')),
  actual_entry numeric(24,12),
  actual_exit numeric(24,12),
  fees_total numeric(24,8) not null default 0,
  funding_total numeric(24,8) not null default 0,
  realized_pnl numeric(24,8),
  r_multiple numeric(16,8),
  mistakes text,
  lessons text,
  emotional_state text check (
    emotional_state is null or emotional_state in (
      'calm', 'anxious', 'euphoric', 'frustrated', 'revenge', 'other'
    )
  ),
  rules_followed boolean,
  plan_snapshot_ref jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index trade_journal_user_idx on public.trade_journal_entries (user_id);

create table public.trade_screenshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  journal_entry_id uuid references public.trade_journal_entries (id) on delete set null,
  trade_plan_id uuid references public.trade_plans (id) on delete set null,
  storage_path text not null,
  mime_type text not null,
  byte_size int not null check (byte_size > 0 and byte_size <= 5242880),
  caption text,
  confirmed_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.trade_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.trade_tag_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  tag_id uuid not null references public.trade_tags (id) on delete cascade,
  trade_plan_id uuid references public.trade_plans (id) on delete cascade,
  journal_entry_id uuid references public.trade_journal_entries (id) on delete cascade,
  check (trade_plan_id is not null or journal_entry_id is not null)
);

create table public.daily_risk_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid references public.trading_accounts (id) on delete set null,
  snapshot_date date not null,
  planned_loss_total numeric(24,8) not null default 0,
  realized_loss_total numeric(24,8) not null default 0,
  trade_count int not null default 0,
  unique (user_id, account_id, snapshot_date)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index audit_events_user_idx on public.audit_events (user_id, created_at desc);

create table public.educational_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  topic_key text not null,
  completed_at timestamptz,
  last_viewed_at timestamptz not null default now(),
  primary key (user_id, topic_key)
);

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated before update on public.profiles
for each row execute function public.set_updated_at();
create trigger risk_settings_updated before update on public.user_risk_settings
for each row execute function public.set_updated_at();
create trigger trading_accounts_updated before update on public.trading_accounts
for each row execute function public.set_updated_at();
create trigger trade_plans_updated before update on public.trade_plans
for each row execute function public.set_updated_at();
create trigger journal_updated before update on public.trade_journal_entries
for each row execute function public.set_updated_at();

-- Auto-create profile shell on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  insert into public.user_risk_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS
alter table public.profiles enable row level security;
alter table public.user_risk_settings enable row level security;
alter table public.trading_accounts enable row level security;
alter table public.trade_plans enable row level security;
alter table public.trade_targets enable row level security;
alter table public.trade_executions enable row level security;
alter table public.trade_journal_entries enable row level security;
alter table public.trade_screenshots enable row level security;
alter table public.trade_tags enable row level security;
alter table public.trade_tag_links enable row level security;
alter table public.daily_risk_snapshots enable row level security;
alter table public.audit_events enable row level security;
alter table public.educational_progress enable row level security;

-- profiles
create policy profiles_select_own on public.profiles for select using (auth.uid() = id);
create policy profiles_insert_own on public.profiles for insert with check (auth.uid() = id);
create policy profiles_update_own on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- user_risk_settings
create policy user_risk_settings_select_own on public.user_risk_settings for select using (auth.uid() = user_id);
create policy user_risk_settings_insert_own on public.user_risk_settings for insert with check (auth.uid() = user_id);
create policy user_risk_settings_update_own on public.user_risk_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- trading_accounts
create policy trading_accounts_select_own on public.trading_accounts for select using (auth.uid() = user_id);
create policy trading_accounts_insert_own on public.trading_accounts for insert with check (auth.uid() = user_id);
create policy trading_accounts_update_own on public.trading_accounts for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trading_accounts_delete_own on public.trading_accounts for delete using (auth.uid() = user_id);

-- trade_plans
create policy trade_plans_select_own on public.trade_plans for select using (auth.uid() = user_id);
create policy trade_plans_insert_own on public.trade_plans for insert with check (auth.uid() = user_id);
create policy trade_plans_update_own on public.trade_plans for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_plans_delete_own on public.trade_plans for delete using (auth.uid() = user_id);

-- children
create policy trade_targets_select_own on public.trade_targets for select using (auth.uid() = user_id);
create policy trade_targets_insert_own on public.trade_targets for insert with check (auth.uid() = user_id);
create policy trade_targets_update_own on public.trade_targets for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_targets_delete_own on public.trade_targets for delete using (auth.uid() = user_id);

create policy trade_executions_select_own on public.trade_executions for select using (auth.uid() = user_id);
create policy trade_executions_insert_own on public.trade_executions for insert with check (auth.uid() = user_id);
create policy trade_executions_update_own on public.trade_executions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_executions_delete_own on public.trade_executions for delete using (auth.uid() = user_id);

create policy trade_journal_entries_select_own on public.trade_journal_entries for select using (auth.uid() = user_id);
create policy trade_journal_entries_insert_own on public.trade_journal_entries for insert with check (auth.uid() = user_id);
create policy trade_journal_entries_update_own on public.trade_journal_entries for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_journal_entries_delete_own on public.trade_journal_entries for delete using (auth.uid() = user_id);

create policy trade_screenshots_select_own on public.trade_screenshots for select using (auth.uid() = user_id);
create policy trade_screenshots_insert_own on public.trade_screenshots for insert with check (auth.uid() = user_id);
create policy trade_screenshots_update_own on public.trade_screenshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_screenshots_delete_own on public.trade_screenshots for delete using (auth.uid() = user_id);

create policy trade_tags_select_own on public.trade_tags for select using (auth.uid() = user_id);
create policy trade_tags_insert_own on public.trade_tags for insert with check (auth.uid() = user_id);
create policy trade_tags_update_own on public.trade_tags for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy trade_tags_delete_own on public.trade_tags for delete using (auth.uid() = user_id);

create policy trade_tag_links_select_own on public.trade_tag_links for select using (auth.uid() = user_id);
create policy trade_tag_links_insert_own on public.trade_tag_links for insert with check (auth.uid() = user_id);
create policy trade_tag_links_delete_own on public.trade_tag_links for delete using (auth.uid() = user_id);

create policy daily_risk_snapshots_select_own on public.daily_risk_snapshots for select using (auth.uid() = user_id);
create policy daily_risk_snapshots_insert_own on public.daily_risk_snapshots for insert with check (auth.uid() = user_id);
create policy daily_risk_snapshots_update_own on public.daily_risk_snapshots for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- audit: insert + select only
create policy audit_events_select_own on public.audit_events for select using (auth.uid() = user_id);
create policy audit_events_insert_own on public.audit_events for insert with check (auth.uid() = user_id);

create policy educational_progress_select_own on public.educational_progress for select using (auth.uid() = user_id);
create policy educational_progress_insert_own on public.educational_progress for insert with check (auth.uid() = user_id);
create policy educational_progress_update_own on public.educational_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket (private)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trade-screenshots',
  'trade-screenshots',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy trade_screenshots_storage_select on storage.objects
  for select to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

create policy trade_screenshots_storage_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

create policy trade_screenshots_storage_update on storage.objects
  for update to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);

create policy trade_screenshots_storage_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'trade-screenshots' and (storage.foldername(name))[1] = auth.uid()::text);
