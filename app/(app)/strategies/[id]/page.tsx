import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StrategyForm } from "@/components/strategy-form";
import { StrategyEnableToggle } from "@/components/strategy-enable-toggle";
import { humanStrategyState } from "@/lib/strategy/human-state";

export default async function StrategyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: strategy } = await supabase
    .from("strategies")
    .select("*")
    .eq("id", id)
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!strategy) notFound();

  const [{ data: levels }, { data: runtime }, { data: events }, { data: signals }] =
    await Promise.all([
      supabase
        .from("strategy_levels")
        .select("*")
        .eq("strategy_id", id)
        .order("price", { ascending: true }),
      supabase.from("strategy_runtime_state").select("*").eq("strategy_id", id).maybeSingle(),
      supabase
        .from("strategy_state_events")
        .select("*")
        .eq("strategy_id", id)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("strategy_signals")
        .select("*")
        .eq("strategy_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const formLevels = (levels ?? []).map((l) => ({
    levelType: l.level_type as "SUPPORT" | "RESISTANCE",
    price: String(l.price),
    tolerancePct: String(l.tolerance_pct),
    label: l.label ?? "",
    enabled: Boolean(l.enabled),
  }));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/strategies" className="text-sm font-semibold text-sea">
            ← Strategies
          </Link>
          <h1 className="mt-2 font-display text-3xl font-semibold">{strategy.name}</h1>
          <p className="mt-1 text-sm text-slate">
            {strategy.symbol} · {strategy.timeframe} · {strategy.execution_mode}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/bots/${strategy.id}`}
            className="rounded-md border border-ink/15 bg-white/80 px-3 py-1.5 text-xs font-semibold"
          >
            Open bot monitor
          </Link>
          <StrategyEnableToggle id={strategy.id} enabled={Boolean(strategy.enabled)} />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-4">
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">State</p>
          <p className="font-display text-xl font-semibold">{humanStrategyState(runtime?.state)}</p>
        </div>
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Last price</p>
          <p className="font-display text-xl font-semibold">{runtime?.last_price ?? "—"}</p>
        </div>
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Risk / leverage</p>
          <p className="font-display text-xl font-semibold">
            {strategy.account_risk_percent}% / {strategy.leverage}x
          </p>
        </div>
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Signals</p>
          <p className="font-display text-xl font-semibold">{signals?.length ?? 0}</p>
        </div>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold">Levels</h2>
        <ul className="mt-3 divide-y divide-ink/8 text-sm">
          {(levels ?? []).map((l) => (
            <li key={l.id} className="flex justify-between py-2">
              <span>
                {l.level_type} {l.label ? `· ${l.label}` : ""}
              </span>
              <span className="font-semibold">
                {l.price} ± {l.tolerance_pct}% {l.enabled ? "" : "(off)"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold">Recent events</h2>
        <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
          {(events ?? []).length === 0 ? (
            <li className="text-slate">No transitions yet. Enable the strategy and run the worker.</li>
          ) : (
            (events ?? []).map((e) => (
              <li key={e.id} className="border-b border-ink/5 pb-2">
                <p className="font-medium text-ink">
                  {e.previous_state ?? "—"} → {humanStrategyState(e.new_state)}
                </p>
                <p className="text-xs text-slate">
                  {new Date(e.created_at).toLocaleString()} · {e.reason_code} · {e.explanation}
                </p>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold">Signals</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {(signals ?? []).length === 0 ? (
            <li className="text-slate">No signals yet.</li>
          ) : (
            (signals ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-2 border-b border-ink/5 pb-2">
                <span>
                  {s.setup_type} · {s.side} @ {s.entry_price}
                </span>
                <span className="text-slate">{s.status}</span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl font-semibold">Configuration</h2>
        <StrategyForm
          mode="edit"
          initial={{
            id: strategy.id,
            name: strategy.name,
            symbol: strategy.symbol,
            timeframe: strategy.timeframe,
            allowedDirection: strategy.allowed_direction,
            executionMode: strategy.execution_mode,
            leverage: String(strategy.leverage),
            accountRiskPercent: String(strategy.account_risk_percent),
            enabled: Boolean(strategy.enabled),
            levels: formLevels,
          }}
        />
      </section>
    </div>
  );
}
