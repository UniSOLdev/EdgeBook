-- EdgeBook automation schema (DEMO/PAPER/DRY_RUN only). Never apply to LINKR.

create table public.strategies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  enabled boolean not null default false,
  symbol text not null,
  provider text not null default 'blofin_demo' check (provider = 'blofin_demo'),
  execution_mode text not null default 'DRY_RUN'
    check (execution_mode in ('DRY_RUN', 'PAPER', 'BLOFIN_DEMO')),
  timeframe text not null default '3m',
  allowed_direction text not null default 'BOTH'
    check (allowed_direction in ('LONG', 'SHORT', 'BOTH')),
  margin_mode text not null default 'isolated' check (margin_mode in ('isolated', 'cross')),
  leverage numeric(12,6) not null default 5 check (leverage >= 1 and leverage <= 125),
  account_risk_percent numeric(12,6) not null default 1 check (account_risk_percent > 0 and account_risk_percent <= 100),
  maximum_position_notional numeric(28,8),
  daily_loss_limit numeric(12,6),
  cooldown_minutes int not null default 15,
  max_trades_per_day int not null default 5,
  max_concurrent_positions int not null default 1,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index strategies_user_idx on public.strategies (user_id);

create table public.strategy_levels (
  id uuid primary key default gen_random_uuid(),
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  level_type text not null check (level_type in ('SUPPORT', 'RESISTANCE')),
  price numeric(24,12) not null check (price > 0),
  tolerance_pct numeric(12,6) not null default 0.10,
  timeframe text not null,
  label text,
  notes text,
  enabled boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index strategy_levels_strategy_idx on public.strategy_levels (strategy_id);

create table public.strategy_runtime_state (
  strategy_id uuid primary key references public.strategies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  state text not null default 'IDLE',
  active_level_id uuid,
  setup_type text,
  last_price numeric(24,12),
  pending_signal_key text,
  cooldown_until timestamptz,
  meta jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.strategy_state_events (
  id uuid primary key default gen_random_uuid(),
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  previous_state text,
  new_state text not null,
  triggering_price numeric(24,12),
  reason_code text not null,
  explanation text not null,
  candle jsonb,
  level_id uuid,
  setup_type text,
  created_at timestamptz not null default now()
);

create index strategy_state_events_strategy_idx on public.strategy_state_events (strategy_id, created_at desc);

create table public.strategy_signals (
  id uuid primary key default gen_random_uuid(),
  signal_key text not null unique,
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  symbol text not null,
  setup_type text not null,
  side text not null check (side in ('long', 'short')),
  level_id uuid,
  level_price numeric(24,12),
  entry_price numeric(24,12) not null,
  stop_loss_price numeric(24,12) not null,
  take_profit_price numeric(24,12) not null,
  confirmation_candle_ts bigint not null,
  thesis text,
  invalidation text,
  timeframe text,
  execution_mode text not null,
  config_snapshot jsonb not null,
  calc_snapshot jsonb,
  decision_snapshot jsonb,
  status text not null default 'created'
    check (status in ('created', 'blocked', 'dry_run', 'submitted', 'filled', 'failed')),
  trade_plan_id uuid references public.trade_plans (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.automation_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  signal_id uuid references public.strategy_signals (id) on delete set null,
  execution_mode text not null check (execution_mode in ('DRY_RUN', 'PAPER', 'BLOFIN_DEMO')),
  attempt_key text not null unique,
  venue_order_id text,
  client_order_id text,
  symbol text not null,
  side text not null,
  size text not null,
  status text not null,
  request_payload jsonb not null default '{}'::jsonb,
  response_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.automation_fills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  order_id uuid references public.automation_orders (id) on delete set null,
  venue_fill_id text,
  symbol text not null,
  price text not null,
  size text not null,
  fee text not null default '0',
  filled_at timestamptz not null default now()
);

create table public.automation_positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  strategy_id uuid not null references public.strategies (id) on delete cascade,
  symbol text not null,
  side text not null,
  size text not null,
  entry_price text,
  stop_loss text,
  take_profit text,
  status text not null default 'open',
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table public.automation_risk_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  strategy_id uuid references public.strategies (id) on delete set null,
  code text not null,
  message text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.provider_health_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null,
  ok boolean not null,
  message text,
  created_at timestamptz not null default now()
);

create table public.automation_kill_switch_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  state text not null check (state in ('ACTIVE', 'PAUSED', 'EMERGENCY_STOP')),
  reason text,
  created_at timestamptz not null default now()
);

create table public.user_automation_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  kill_switch_state text not null default 'ACTIVE'
    check (kill_switch_state in ('ACTIVE', 'PAUSED', 'EMERGENCY_STOP')),
  updated_at timestamptz not null default now()
);

-- RLS
alter table public.strategies enable row level security;
alter table public.strategy_levels enable row level security;
alter table public.strategy_runtime_state enable row level security;
alter table public.strategy_state_events enable row level security;
alter table public.strategy_signals enable row level security;
alter table public.automation_orders enable row level security;
alter table public.automation_fills enable row level security;
alter table public.automation_positions enable row level security;
alter table public.automation_risk_events enable row level security;
alter table public.provider_health_events enable row level security;
alter table public.automation_kill_switch_events enable row level security;
alter table public.user_automation_settings enable row level security;

create policy strategies_own on public.strategies for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy strategy_levels_own on public.strategy_levels for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy strategy_runtime_state_own on public.strategy_runtime_state for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy strategy_state_events_own on public.strategy_state_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy strategy_signals_own on public.strategy_signals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy automation_orders_own on public.automation_orders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy automation_fills_own on public.automation_fills for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy automation_positions_own on public.automation_positions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy automation_risk_events_own on public.automation_risk_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy provider_health_events_own on public.provider_health_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy automation_kill_switch_events_own on public.automation_kill_switch_events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy user_automation_settings_own on public.user_automation_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger strategies_updated before update on public.strategies
for each row execute function public.set_updated_at();
