import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DecisionBadge, TradeStatusBadge } from "@/components/status-badge";
import type { DecisionStatus, TradeStatus } from "@/lib/types";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: account }, { data: plans }, { data: settings }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle(),
      supabase
        .from("trading_accounts")
        .select("*")
        .eq("user_id", user!.id)
        .eq("is_default", true)
        .maybeSingle(),
      supabase
        .from("trade_plans")
        .select("id, symbol, side, status, decision_status, notional, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(8),
      supabase.from("user_risk_settings").select("*").eq("user_id", user!.id).maybeSingle(),
    ]);

  if (!profile?.onboarding_completed_at) {
    return (
      <div className="eb-panel rounded-xl p-6">
        <h1 className="font-display text-2xl font-semibold">Finish onboarding</h1>
        <p className="mt-2 text-sm text-slate">Set balance and risk defaults before planning.</p>
        <Link href="/onboarding" className="mt-4 inline-block rounded-md bg-sea px-4 py-2 text-sm font-bold text-foam">
          Continue setup
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold text-ink">Dashboard</h1>
        <p className="mt-1 text-sm text-slate">
          Hello {profile.display_name || "trader"} — review risk posture, then plan with intention.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Account balance</p>
          <p className="font-display text-2xl font-semibold">
            {Number(account?.balance ?? 0).toLocaleString(undefined, { style: "currency", currency: account?.currency || "USD" })}
          </p>
        </div>
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Default / hard risk</p>
          <p className="font-display text-2xl font-semibold">
            {settings?.default_risk_pct ?? 1}% / {settings?.hard_max_risk_pct ?? 2}%
          </p>
        </div>
        <div className="eb-panel eb-metric rounded-xl p-4">
          <p className="text-xs uppercase tracking-wide text-slate">Recent plans</p>
          <p className="font-display text-2xl font-semibold">{plans?.length ?? 0}</p>
        </div>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Recent plans</h2>
          <Link href="/plan" className="text-sm font-semibold text-sea">
            Plan a trade
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-ink/8">
          {(plans ?? []).length === 0 ? (
            <li className="py-6 text-sm text-slate">No plans yet. Start with a small, fully defined idea.</li>
          ) : (
            (plans ?? []).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-ink">
                    {p.symbol} · {p.side}
                  </p>
                  <p className="text-xs text-slate">
                    Notional{" "}
                    {p.notional != null
                      ? Number(p.notional).toLocaleString(undefined, { style: "currency", currency: "USD" })
                      : "—"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <TradeStatusBadge status={p.status as TradeStatus} />
                  {p.decision_status ? (
                    <DecisionBadge status={p.decision_status as DecisionStatus} />
                  ) : null}
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
