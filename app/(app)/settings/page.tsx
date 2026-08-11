import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/settings-form";
import { signOutAction } from "@/lib/actions/auth";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-slate">
          Risk defaults are editable. Hard max blocks unsafe plans; default risk is a warning threshold.
        </p>
      </header>
      <SettingsForm
        settings={{
          preferredCurrency: settings?.preferred_currency ?? "USD",
          defaultRiskPct: Number(settings?.default_risk_pct ?? 1),
          hardMaxRiskPct: Number(settings?.hard_max_risk_pct ?? 2),
          maxLeverage: Number(settings?.max_leverage ?? 10),
          dailyLossLimitPct: Number(settings?.daily_loss_limit_pct ?? 3),
          warnBelowRr: Number(settings?.warn_below_rr ?? 1),
          accountBalance: Number(account?.balance ?? 0),
        }}
      />
      <form action={signOutAction}>
        <button className="rounded-md border border-ink/15 px-4 py-2 text-sm font-semibold text-ink">
          Sign out
        </button>
      </form>
    </div>
  );
}
