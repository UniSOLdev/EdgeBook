import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { humanStrategyState } from "@/lib/strategy/human-state";

export default async function StrategiesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: strategies } = await supabase
    .from("strategies")
    .select("id, name, symbol, timeframe, allowed_direction, execution_mode, enabled, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false });

  const ids = (strategies ?? []).map((s) => s.id);
  const { data: states } = ids.length
    ? await supabase
        .from("strategy_runtime_state")
        .select("strategy_id, state, last_price")
        .in("strategy_id", ids)
    : { data: [] as Array<{ strategy_id: string; state: string; last_price: number | null }> };

  type SignalRow = {
    strategy_id: string;
    setup_type: string;
    created_at: string;
    status: string;
  };
  const { data: signals } = ids.length
    ? await supabase
        .from("strategy_signals")
        .select("strategy_id, setup_type, created_at, status")
        .in("strategy_id", ids)
        .order("created_at", { ascending: false })
    : { data: [] as SignalRow[] };

  const stateMap = new Map((states ?? []).map((s) => [s.strategy_id, s]));
  const lastSignal = new Map<string, SignalRow>();
  for (const s of (signals ?? []) as SignalRow[]) {
    if (!lastSignal.has(s.strategy_id)) lastSignal.set(s.strategy_id, s);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">Strategies</h1>
          <p className="mt-1 text-sm text-slate">
            Level → reaction → retest → confirmation. Deterministic rules, not prediction.
          </p>
        </div>
        <Link href="/strategies/new" className="rounded-md bg-sea px-4 py-2 text-sm font-bold text-foam">
          New strategy
        </Link>
      </header>

      <ul className="space-y-3">
        {(strategies ?? []).length === 0 ? (
          <li className="eb-panel rounded-xl p-6 text-sm text-slate">
            No strategies yet. Create an ETH-USDT level plan to begin monitoring in dry-run.
          </li>
        ) : (
          (strategies ?? []).map((s) => {
            const rt = stateMap.get(s.id);
            const sig = lastSignal.get(s.id);
            return (
              <li key={s.id} className="eb-panel eb-fade rounded-xl p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link href={`/strategies/${s.id}`} className="font-display text-xl font-semibold text-ink">
                      {s.name}
                    </Link>
                    <p className="mt-1 text-sm text-slate">
                      {s.symbol} · {s.timeframe} · {s.allowed_direction} · {s.execution_mode}
                    </p>
                  </div>
                  <div className="text-right text-sm">
                    <p className={s.enabled ? "font-semibold text-ok" : "text-slate"}>
                      {s.enabled ? "Active" : "Inactive"}
                    </p>
                    <p className="text-slate">{humanStrategyState(rt?.state)}</p>
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-xs text-slate sm:grid-cols-3">
                  <p>Last price: {rt?.last_price ?? "—"}</p>
                  <p>Last signal: {sig?.setup_type ?? "—"}</p>
                  <p>Signal status: {sig?.status ?? "—"}</p>
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
