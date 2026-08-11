import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { KillSwitchControls } from "@/components/kill-switch-controls";
import { humanStrategyState } from "@/lib/strategy/human-state";

export default async function BotsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: settings }, { data: strategies }, { data: health }] = await Promise.all([
    supabase.from("user_automation_settings").select("*").eq("user_id", user!.id).maybeSingle(),
    supabase
      .from("strategies")
      .select("id, name, symbol, timeframe, execution_mode, enabled, account_risk_percent, leverage, max_trades_per_day")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("provider_health_events")
      .select("*")
      .eq("user_id", user!.id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);

  const ids = (strategies ?? []).map((s) => s.id);
  const [{ data: states }, { data: signalsToday }] = await Promise.all([
    ids.length
      ? supabase.from("strategy_runtime_state").select("*").in("strategy_id", ids)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    ids.length
      ? supabase
          .from("strategy_signals")
          .select("strategy_id, created_at, status")
          .in("strategy_id", ids)
          .gte("created_at", new Date().toISOString().slice(0, 10))
      : Promise.resolve({ data: [] as Array<{ strategy_id: string }> }),
  ]);

  const stateMap = new Map((states ?? []).map((s) => [s.strategy_id as string, s]));
  const tradesByStrategy = new Map<string, number>();
  for (const s of signalsToday ?? []) {
    tradesByStrategy.set(s.strategy_id, (tradesByStrategy.get(s.strategy_id) ?? 0) + 1);
  }

  const kill = settings?.kill_switch_state ?? "ACTIVE";
  const connectionOk = health?.[0]?.ok ?? null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Bots</h1>
        <p className="mt-1 text-sm text-slate">
          Server-side worker monitor. Browser tabs do not keep strategies alive.
        </p>
      </header>

      <KillSwitchControls current={kill} />

      <div className="eb-panel rounded-xl p-4 text-sm">
        <p className="text-xs uppercase tracking-wide text-slate">Provider connection</p>
        <p className="mt-1 font-semibold">
          {connectionOk == null ? "No health events yet" : connectionOk ? "Healthy" : "Unhealthy"}
        </p>
        <p className="mt-1 text-xs text-slate">
          Run locally: <code className="rounded bg-mist px-1">npm run worker:strategy</code>
        </p>
      </div>

      <ul className="space-y-3">
        {(strategies ?? []).length === 0 ? (
          <li className="eb-panel rounded-xl p-6 text-sm text-slate">
            No bots.{" "}
            <Link href="/strategies/new" className="font-semibold text-sea">
              Create a strategy
            </Link>
            .
          </li>
        ) : (
          (strategies ?? []).map((s) => {
            const rt = stateMap.get(s.id);
            const trades = tradesByStrategy.get(s.id) ?? 0;
            return (
              <li key={s.id} className="eb-panel rounded-xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/bots/${s.id}`} className="font-display text-xl font-semibold">
                      {s.symbol}
                    </Link>
                    <p className="text-sm text-slate">{s.name}</p>
                  </div>
                  <p className="text-sm font-semibold">{humanStrategyState(rt?.state as string)}</p>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-slate">Price</dt>
                    <dd className="font-semibold">{rt?.last_price != null ? `$${rt.last_price}` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate">Execution</dt>
                    <dd className="font-semibold">{s.execution_mode}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate">Risk / leverage</dt>
                    <dd className="font-semibold">
                      {s.account_risk_percent}% / {s.leverage}x
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate">Trades today</dt>
                    <dd className="font-semibold">
                      {trades} / {s.max_trades_per_day}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate">Enabled</dt>
                    <dd className="font-semibold">{s.enabled ? "Yes" : "No"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate">Setup</dt>
                    <dd className="font-semibold">{(rt?.setup_type as string) || "—"}</dd>
                  </div>
                </dl>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
