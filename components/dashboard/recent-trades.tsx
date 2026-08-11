import Link from "next/link";
import { money, pnlClass, num } from "@/lib/dashboard/format";

type Trade = {
  id: string;
  symbol: string;
  setup: string;
  side: string;
  entry: string;
  exit: string;
  pnl: number | null;
  rMultiple: number | null;
  rulesFollowed: boolean | null;
  badge: string;
  status: string;
};

export function RecentTradesPanel({ trades, currency }: { trades: Trade[]; currency: string }) {
  return (
    <section className="eb-panel rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Recent trades</h2>
        <Link href="/journal" className="text-xs font-semibold text-sea">
          Journal
        </Link>
      </div>
      {trades.length === 0 ? (
        <p className="mt-6 text-sm text-slate">No journaled trades yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-wide text-slate">
              <tr className="border-b border-[var(--eb-border)]">
                <th className="py-2 pr-2 font-semibold">Symbol</th>
                <th className="py-2 pr-2 font-semibold">Setup</th>
                <th className="py-2 pr-2 font-semibold">Side</th>
                <th className="py-2 pr-2 font-semibold">Entry</th>
                <th className="py-2 pr-2 font-semibold">Exit</th>
                <th className="py-2 pr-2 font-semibold">P&L</th>
                <th className="py-2 pr-2 font-semibold">R</th>
                <th className="py-2 pr-2 font-semibold">Rules</th>
                <th className="py-2 font-semibold">Mode</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id} className="border-b border-[var(--eb-border)]/60">
                  <td className="py-2.5 pr-2 font-semibold">{t.symbol}</td>
                  <td className="py-2.5 pr-2 text-slate">{t.setup}</td>
                  <td className={`py-2.5 pr-2 ${t.side === "long" ? "eb-pos" : t.side === "short" ? "eb-neg" : ""}`}>
                    {t.side}
                  </td>
                  <td className="eb-num py-2.5 pr-2">{t.entry}</td>
                  <td className="eb-num py-2.5 pr-2">{t.exit}</td>
                  <td className={`eb-num py-2.5 pr-2 ${pnlClass(t.pnl)}`}>
                    {t.pnl == null ? "—" : money(t.pnl, currency)}
                  </td>
                  <td className="eb-num py-2.5 pr-2">{t.rMultiple == null ? "—" : num(t.rMultiple)}</td>
                  <td className="py-2.5 pr-2">
                    {t.rulesFollowed == null ? "—" : t.rulesFollowed ? "Yes" : "No"}
                  </td>
                  <td className="py-2.5">
                    <span className="eb-pill">{t.badge.includes("paper") ? "paper" : "demo"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
