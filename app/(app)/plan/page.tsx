import { redirect } from "next/navigation";
import { TradePlanner } from "@/components/trade-planner";
import { createClient } from "@/lib/supabase/server";

export default async function PlanPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed_at, disclosure_accepted_at")
    .eq("id", user!.id)
    .maybeSingle();
  if (!profile?.onboarding_completed_at || !profile.disclosure_accepted_at) {
    redirect("/onboarding");
  }

  const [{ data: settings }, { data: account }] = await Promise.all([
    supabase.from("user_risk_settings").select("*").eq("user_id", user!.id).maybeSingle(),
    supabase
      .from("trading_accounts")
      .select("*")
      .eq("user_id", user!.id)
      .eq("is_default", true)
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="font-display text-3xl font-semibold">Plan Trade</h1>
        <p className="mt-1 text-sm text-slate">
          Define exposure, margin, and risk at the stop before you commit attention — not capital via EdgeBook.
        </p>
      </header>
      <TradePlanner
        accountId={account?.id}
        accountBalance={Number(account?.balance ?? 0)}
        settings={{
          defaultRiskPct: Number(settings?.default_risk_pct ?? 1),
          hardMaxRiskPct: Number(settings?.hard_max_risk_pct ?? 2),
          maxLeverage: Number(settings?.max_leverage ?? 10),
          dailyLossLimitPct: Number(settings?.daily_loss_limit_pct ?? 3),
          warnBelowRr: Number(settings?.warn_below_rr ?? 1),
        }}
      />
    </div>
  );
}
