import type { AnalyticsSummary } from "@/lib/analytics/metrics";
import { num, pct } from "@/lib/dashboard/format";

export function PerformanceSnapshot({ summary }: { summary: AnalyticsSummary }) {
  const cells = [
    { label: "Total trades", value: String(summary.totalTrades) },
    { label: "Win rate", value: pct(summary.winRate) },
    { label: "Avg win", value: num(summary.averageWin) },
    { label: "Avg loss", value: num(summary.averageLoss) },
    { label: "Average R", value: num(summary.averageRMultiple) },
    { label: "Expectancy", value: num(summary.expectancy) },
    { label: "Profit factor", value: num(summary.profitFactor) },
    { label: "Max drawdown", value: num(summary.maxDrawdown) },
    { label: "Rule-following %", value: pct(summary.ruleFollowingPct) },
  ];

  return (
    <section className="eb-panel rounded-xl p-4 sm:p-5">
      <h2 className="font-display text-xl font-semibold">Performance snapshot</h2>
      <p className="mt-0.5 text-xs text-slate">
        From journaled outcomes. Descriptive statistics — not predictive signals.
      </p>
      {summary.caveat ? (
        <p className="mt-3 rounded-md border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">
          {summary.caveat}
        </p>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {cells.map((c) => (
          <div
            key={c.label}
            className="rounded-md border border-[var(--eb-border)] bg-[rgba(7,11,16,0.3)] px-3 py-2"
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate">{c.label}</p>
            <p className="eb-num mt-1 text-base font-semibold">{c.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
