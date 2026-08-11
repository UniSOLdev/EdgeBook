import { money, pnlClass, pct } from "@/lib/dashboard/format";

export function KpiStrip({
  currency,
  equity,
  todayPnl,
  openRisk,
  dailyLossRemaining,
  activeStrategies,
  winRate,
  avgR,
}: {
  currency: string;
  equity: number;
  todayPnl: number;
  openRisk: number;
  dailyLossRemaining: number;
  activeStrategies: number;
  winRate: string | null;
  avgR: string | null;
}) {
  const items = [
    { label: "Account equity", value: money(equity, currency), className: "" },
    {
      label: "Today P&L",
      value: `${todayPnl >= 0 ? "+" : ""}${money(todayPnl, currency)}`,
      className: pnlClass(todayPnl),
    },
    { label: "Open risk", value: money(openRisk, currency), className: "" },
    {
      label: "Daily loss remaining",
      value: money(dailyLossRemaining, currency),
      className: dailyLossRemaining <= 0 ? "eb-neg" : "",
    },
    { label: "Active strategies", value: String(activeStrategies), className: "" },
    {
      label: "Win rate / Avg R",
      value: `${pct(winRate)} · ${avgR != null ? Number(avgR).toFixed(2) + "R" : "—"}`,
      className: "",
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      {items.map((item, i) => (
        <div
          key={item.label}
          className="eb-panel eb-kpi eb-metric rounded-xl p-3 sm:p-4"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate">
            {item.label}
          </p>
          <p className={`eb-num mt-2 text-lg font-semibold sm:text-xl ${item.className}`}>
            {item.value}
          </p>
        </div>
      ))}
    </section>
  );
}
