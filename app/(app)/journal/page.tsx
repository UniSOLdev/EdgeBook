import { createClient } from "@/lib/supabase/server";
import { JournalPanel } from "@/components/journal-panel";
import { DecisionBadge, TradeStatusBadge } from "@/components/status-badge";
import type { DecisionStatus, TradeStatus } from "@/lib/types";

export default async function JournalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: plans } = await supabase
    .from("trade_plans")
    .select("id, symbol, side, status, decision_status, plan_snapshot, calc_payload, thesis, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const { data: entries } = await supabase
    .from("trade_journal_entries")
    .select("id, trade_plan_id, status, realized_pnl, r_multiple, lessons, rules_followed, created_at")
    .eq("user_id", user!.id)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Journal</h1>
        <p className="mt-1 text-sm text-slate">
          Original plans are snapshotted. Later edits create audit history — they do not silently rewrite the past.
        </p>
      </header>

      <JournalPanel plans={plans ?? []} />

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-xl font-semibold">Saved plans</h2>
        <ul className="mt-3 divide-y divide-ink/8">
          {(plans ?? []).map((p) => (
            <li key={p.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {p.symbol} · {p.side}
                </p>
                <div className="flex gap-2">
                  <TradeStatusBadge status={p.status as TradeStatus} />
                  {p.decision_status ? <DecisionBadge status={p.decision_status as DecisionStatus} /> : null}
                </div>
              </div>
              <p className="mt-1 text-xs text-slate">{p.thesis || "No thesis recorded"}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="eb-panel rounded-xl p-4">
        <h2 className="font-display text-xl font-semibold">Journal entries</h2>
        <ul className="mt-3 divide-y divide-ink/8">
          {(entries ?? []).length === 0 ? (
            <li className="py-4 text-sm text-slate">No journal entries yet.</li>
          ) : (
            (entries ?? []).map((e) => (
              <li key={e.id} className="py-3 text-sm">
                <p className="font-semibold">
                  {e.status}
                  {e.realized_pnl != null ? ` · PnL ${Number(e.realized_pnl).toFixed(2)}` : ""}
                  {e.r_multiple != null ? ` · R ${Number(e.r_multiple).toFixed(2)}` : ""}
                </p>
                <p className="text-xs text-slate">{e.lessons || "No lessons noted"}</p>
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}
