import { createClient } from "@/lib/supabase/server";
import { summarizeTrades, withAutomationSignalStats } from "@/lib/analytics/metrics";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: entries } = await supabase
    .from("trade_journal_entries")
    .select("realized_pnl, r_multiple, rules_followed, mistakes, status, trade_plan_id")
    .eq("user_id", user!.id)
    .in("status", ["closed", "paper"]);

  const planIds = [...new Set((entries ?? []).map((e) => e.trade_plan_id))];
  const [{ data: plans }, { count: blockedCount }] = await Promise.all([
    planIds.length
      ? supabase
          .from("trade_plans")
          .select("id, asset_class, timeframe, leverage, thesis, symbol, side, plan_snapshot")
          .in("id", planIds)
      : Promise.resolve({
          data: [] as Array<{
            id: string;
            asset_class: string;
            timeframe: string | null;
            leverage: number | null;
            thesis: string | null;
            symbol: string;
            side: string;
            plan_snapshot: Record<string, unknown> | null;
          }>,
        }),
    supabase
      .from("strategy_signals")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id)
      .eq("status", "blocked"),
  ]);

  const planMap = new Map((plans ?? []).map((p) => [p.id, p]));
  const summary = withAutomationSignalStats(
    summarizeTrades(
      (entries ?? [])
        .filter((e) => e.realized_pnl != null)
        .map((e) => {
          const plan = planMap.get(e.trade_plan_id);
          const snap = plan?.plan_snapshot as
            | { signal?: { setupType?: string }; configSnapshot?: { name?: string } }
            | null
            | undefined;
          const autoSetup = snap?.signal?.setupType;
          const strategyName = snap?.configSnapshot?.name;
          return {
            pnl: e.realized_pnl as number,
            rMultiple: e.r_multiple,
            rulesFollowed: e.rules_followed,
            mistake: e.mistakes,
            assetClass: plan?.asset_class,
            timeframe: plan?.timeframe,
            leverage: plan?.leverage,
            setup: autoSetup || plan?.thesis?.slice(0, 40) || "unspecified",
            strategyName: strategyName || (plan?.thesis?.startsWith("[AUTO") ? "automated" : "manual"),
            symbol: plan?.symbol,
            side: plan?.side,
            automated: Boolean(autoSetup || plan?.thesis?.startsWith("[AUTO")),
          };
        }),
    ),
    blockedCount ?? 0,
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Analytics</h1>
        <p className="mt-1 text-sm text-slate">
          Descriptive stats from your journal — not predictive signals.
        </p>
        {summary.caveat ? (
          <p className="mt-3 rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">
            {summary.caveat}
          </p>
        ) : null}
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total trades" value={String(summary.totalTrades)} />
        <Stat label="Win rate" value={summary.winRate ? `${Number(summary.winRate).toFixed(1)}%` : "N/A"} />
        <Stat label="Profit factor" value={summary.profitFactor ? Number(summary.profitFactor).toFixed(2) : "N/A"} />
        <Stat label="Expectancy" value={summary.expectancy ? Number(summary.expectancy).toFixed(2) : "N/A"} />
        <Stat label="Avg win" value={summary.averageWin ? Number(summary.averageWin).toFixed(2) : "N/A"} />
        <Stat label="Avg loss" value={summary.averageLoss ? Number(summary.averageLoss).toFixed(2) : "N/A"} />
        <Stat label="Avg R-multiple" value={summary.averageRMultiple ? Number(summary.averageRMultiple).toFixed(2) : "N/A"} />
        <Stat label="Max drawdown" value={Number(summary.maxDrawdown).toFixed(2)} />
        <Stat label="Rules followed" value={summary.ruleFollowingPct ? `${Number(summary.ruleFollowingPct).toFixed(1)}%` : "N/A"} />
        <Stat label="Automated trades" value={String(summary.automatedCount)} />
        <Stat label="Blocked signals" value={String(summary.blockedSignals)} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Breakdown title="By asset" data={summary.byAsset} />
        <Breakdown title="By setup" data={summary.bySetup} />
        <Breakdown title="By strategy" data={summary.byStrategy} />
        <Breakdown title="By symbol" data={summary.bySymbol} />
        <Breakdown title="By side" data={summary.bySide} />
        <Breakdown title="By timeframe" data={summary.byTimeframe} />
        <Breakdown title="By leverage range" data={summary.byLeverageRange} />
      </div>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-xl font-semibold">Most common mistakes</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {summary.commonMistakes.length === 0 ? (
            <li className="text-slate">No mistakes tagged yet.</li>
          ) : (
            summary.commonMistakes.map((m) => (
              <li key={m.mistake} className="flex justify-between gap-3">
                <span>{m.mistake}</span>
                <span className="text-slate">{m.count}</span>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="eb-panel eb-metric rounded-xl p-4">
      <p className="text-xs uppercase tracking-wide text-slate">{label}</p>
      <p className="font-display text-2xl font-semibold text-ink">{value}</p>
    </div>
  );
}

function Breakdown({
  title,
  data,
}: {
  title: string;
  data: Record<string, { count: number; pnl: string }>;
}) {
  const rows = Object.entries(data);
  return (
    <section className="eb-panel rounded-xl p-4">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {rows.length === 0 ? (
          <li className="text-slate">No data yet.</li>
        ) : (
          rows.map(([k, v]) => (
            <li key={k} className="flex justify-between gap-2">
              <span>
                {k} <span className="text-slate">({v.count})</span>
              </span>
              <span>{Number(v.pnl).toFixed(2)}</span>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
