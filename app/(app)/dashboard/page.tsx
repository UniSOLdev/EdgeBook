import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadDashboardData } from "@/lib/dashboard/load";
import { KpiStrip } from "@/components/dashboard/kpi-strip";
import { ActiveSetupsPanel } from "@/components/dashboard/active-setups";
import { BotHealthPanel } from "@/components/dashboard/bot-health";
import { RecentTradesPanel } from "@/components/dashboard/recent-trades";
import { PerformanceSnapshot } from "@/components/dashboard/performance-snapshot";
import { EdgeInsightsPanel } from "@/components/dashboard/edge-insights";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const data = await loadDashboardData(supabase, user!.id);

  if (!data.profile?.onboarding_completed_at) {
    return (
      <div className="eb-panel mx-auto max-w-lg rounded-xl p-6">
        <h1 className="font-display text-2xl font-semibold">Finish onboarding</h1>
        <p className="mt-2 text-sm text-slate">
          Set equity, risk limits, and confirm educational use before opening the command center.
        </p>
        <Link href="/onboarding" className="eb-btn-primary mt-5 inline-block">
          Continue setup
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-sea">Command center</p>
          <h1 className="font-display text-3xl font-semibold text-ink md:text-4xl">Dashboard</h1>
          <p className="mt-1 text-sm text-slate">
            {String(data.profile.display_name || "Trader")} · process first, size second, execute last
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/plan" className="eb-btn-primary">
            Plan trade
          </Link>
          <Link href="/strategies/new" className="eb-btn-ghost">
            New strategy
          </Link>
        </div>
      </header>

      <KpiStrip
        currency={data.currency}
        equity={data.equity}
        todayPnl={data.todayPnl}
        openRisk={data.openRisk}
        dailyLossRemaining={data.dailyLossRemaining}
        activeStrategies={data.activeStrategyCount}
        winRate={data.summary.winRate}
        avgR={data.summary.averageRMultiple}
      />

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <ActiveSetupsPanel setups={data.activeSetups} />
          <RecentTradesPanel trades={data.recentTrades} currency={data.currency} />
        </div>
        <div className="space-y-4 xl:col-span-2">
          <BotHealthPanel health={data.botHealth} />
          <PerformanceSnapshot summary={data.summary} />
          <EdgeInsightsPanel insights={data.insights} />
        </div>
      </div>
    </div>
  );
}
