import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KillSwitchControls } from "@/components/kill-switch-controls";
import { humanStrategyState } from "@/lib/strategy/human-state";

export default async function BotDetailPage({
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

  const [{ data: runtime }, { data: levels }, { data: events }, { data: settings }, { data: health }] =
    await Promise.all([
      supabase.from("strategy_runtime_state").select("*").eq("strategy_id", id).maybeSingle(),
      supabase.from("strategy_levels").select("*").eq("strategy_id", id).eq("enabled", true),
      supabase
        .from("strategy_state_events")
        .select("*")
        .eq("strategy_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("user_automation_settings").select("*").eq("user_id", user!.id).maybeSingle(),
      supabase
        .from("provider_health_events")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

  const watched = levels?.find((l) => l.id === runtime?.active_level_id) ?? levels?.[0];

  return (
    <div className="space-y-6">
      <header>
        <Link href="/bots" className="text-sm font-semibold text-sea">
          ← Bots
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold">{strategy.symbol}</h1>
        <p className="text-sm text-slate">{strategy.name}</p>
      </header>

      <KillSwitchControls current={settings?.kill_switch_state ?? "ACTIVE"} />

      <section className="eb-panel rounded-xl p-5">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">Price</dt>
            <dd className="font-display text-2xl font-semibold">
              {runtime?.last_price != null ? `$${Number(runtime.last_price).toLocaleString()}` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">Watching</dt>
            <dd className="font-display text-2xl font-semibold">
              {watched ? `${watched.level_type === "SUPPORT" ? "Support" : "Resistance"} ${watched.price}` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">State</dt>
            <dd className="font-display text-2xl font-semibold">{humanStrategyState(runtime?.state)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">Execution</dt>
            <dd className="text-lg font-semibold">{strategy.execution_mode}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">Risk / leverage</dt>
            <dd className="text-lg font-semibold">
              {strategy.account_risk_percent}% / {strategy.leverage}x
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate">Connection</dt>
            <dd className="text-lg font-semibold">
              {health?.[0] == null ? "Unknown" : health[0].ok ? "Healthy" : "Unhealthy"}
            </dd>
          </div>
        </dl>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-lg font-semibold">Last ~50 transitions</h2>
        <ul className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto text-sm">
          {(events ?? []).length === 0 ? (
            <li className="text-slate">Waiting for worker events…</li>
          ) : (
            (events ?? []).map((e) => (
              <li key={e.id} className="border-b border-ink/5 pb-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {humanStrategyState(e.new_state)}
                    {e.triggering_price != null ? ` @ ${e.triggering_price}` : ""}
                  </span>
                  <span className="text-xs text-slate">
                    {new Date(e.created_at).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-xs text-slate">{e.explanation}</p>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
