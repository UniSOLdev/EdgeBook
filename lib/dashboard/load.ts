import type { SupabaseClient } from "@supabase/supabase-js";
import { summarizeTrades, withAutomationSignalStats } from "@/lib/analytics/metrics";
import { humanStrategyState } from "@/lib/strategy/human-state";
import { D } from "@/lib/risk/decimal";

export type DashboardInsight = {
  title: string;
  detail: string;
};

async function softQuery<T>(promise: PromiseLike<{ data: T | null; error: { message: string } | null }>, fallback: T) {
  try {
    const { data, error } = await promise;
    if (error) return fallback;
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

export async function loadDashboardData(supabase: SupabaseClient, userId: string) {
  const today = new Date().toISOString().slice(0, 10);

  const [profile, account, settings, snapshot, strategies, autoSettings, health, journalEntries] =
    await Promise.all([
      softQuery(
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        null as Record<string, unknown> | null,
      ),
      softQuery(
        supabase
          .from("trading_accounts")
          .select("*")
          .eq("user_id", userId)
          .eq("is_default", true)
          .maybeSingle(),
        null as Record<string, unknown> | null,
      ),
      softQuery(
        supabase.from("user_risk_settings").select("*").eq("user_id", userId).maybeSingle(),
        null as Record<string, unknown> | null,
      ),
      softQuery(
        supabase
          .from("daily_risk_snapshots")
          .select("*")
          .eq("user_id", userId)
          .eq("snapshot_date", today)
          .maybeSingle(),
        null as Record<string, unknown> | null,
      ),
      softQuery(
        supabase
          .from("strategies")
          .select("*")
          .eq("user_id", userId)
          .order("updated_at", { ascending: false }),
        [] as Array<Record<string, unknown>>,
      ),
      softQuery(
        supabase.from("user_automation_settings").select("*").eq("user_id", userId).maybeSingle(),
        null as Record<string, unknown> | null,
      ),
      softQuery(
        supabase
          .from("provider_health_events")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1),
        [] as Array<Record<string, unknown>>,
      ),
      softQuery(
        supabase
          .from("trade_journal_entries")
          .select(
            "id, realized_pnl, r_multiple, rules_followed, mistakes, status, trade_plan_id, actual_entry, actual_exit, created_at",
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(100),
        [] as Array<Record<string, unknown>>,
      ),
    ]);

  const strategyIds = (strategies ?? []).map((s) => s.id as string);
  const activeStrategies = (strategies ?? []).filter((s) => s.enabled);

  const blockedRes = await supabase
    .from("strategy_signals")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "blocked")
    .gte("created_at", `${today}T00:00:00.000Z`);
  const blockedToday = blockedRes.error ? 0 : (blockedRes.count ?? 0);

  const lastSignal = await softQuery(
    supabase
      .from("strategy_signals")
      .select("setup_type, symbol, created_at, status")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    null as Record<string, unknown> | null,
  );

  const riskEvents = await softQuery(
    supabase
      .from("automation_risk_events")
      .select("code, message, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(3),
    [] as Array<{ code: string; message: string; created_at: string }>,
  );

  const [runtimes, levels, events, pendingSignals] = await Promise.all([
    strategyIds.length
      ? softQuery(
          supabase.from("strategy_runtime_state").select("*").in("strategy_id", strategyIds),
          [] as Array<Record<string, unknown>>,
        )
      : Promise.resolve([] as Array<Record<string, unknown>>),
    strategyIds.length
      ? softQuery(
          supabase.from("strategy_levels").select("*").in("strategy_id", strategyIds),
          [] as Array<Record<string, unknown>>,
        )
      : Promise.resolve([] as Array<Record<string, unknown>>),
    strategyIds.length
      ? softQuery(
          supabase
            .from("strategy_state_events")
            .select("*")
            .in("strategy_id", strategyIds)
            .order("created_at", { ascending: false })
            .limit(80),
          [] as Array<Record<string, unknown>>,
        )
      : Promise.resolve([] as Array<Record<string, unknown>>),
    strategyIds.length
      ? softQuery(
          supabase
            .from("strategy_signals")
            .select("*")
            .in("strategy_id", strategyIds)
            .order("created_at", { ascending: false })
            .limit(40),
          [] as Array<Record<string, unknown>>,
        )
      : Promise.resolve([] as Array<Record<string, unknown>>),
  ]);

  const planIds = [
    ...new Set(
      (journalEntries ?? [])
        .map((e) => e.trade_plan_id)
        .filter((id): id is string => typeof id === "string"),
    ),
  ];
  const plans = planIds.length
    ? await softQuery(
        supabase
          .from("trade_plans")
          .select(
            "id, symbol, side, timeframe, leverage, thesis, status, is_paper, entry_price, stop_loss_price, plan_snapshot",
          )
          .in("id", planIds),
        [] as Array<Record<string, unknown>>,
      )
    : [];

  const planMap = new Map((plans ?? []).map((p) => [p.id as string, p]));

  const closedStats = (journalEntries ?? [])
    .filter((e) => e.realized_pnl != null && ["closed", "paper"].includes(String(e.status)))
    .map((e) => {
      const plan = planMap.get(e.trade_plan_id as string);
      const snap = plan?.plan_snapshot as
        | { signal?: { setupType?: string }; configSnapshot?: { name?: string } }
        | null
        | undefined;
      return {
        pnl: e.realized_pnl as number,
        rMultiple: e.r_multiple as string | number | null,
        rulesFollowed: e.rules_followed as boolean | null,
        mistake: e.mistakes as string | null,
        timeframe: (plan?.timeframe as string) ?? null,
        leverage: plan?.leverage as number | null,
        setup: snap?.signal?.setupType || (plan?.thesis as string)?.slice(0, 40) || "unspecified",
        strategyName: snap?.configSnapshot?.name ?? null,
        symbol: (plan?.symbol as string) ?? null,
        side: (plan?.side as string) ?? null,
        automated: Boolean(snap?.signal?.setupType),
      };
    });

  const summary = withAutomationSignalStats(summarizeTrades(closedStats), blockedToday);

  const equity = Number(account?.balance ?? 0);
  const currency =
    (account?.currency as string) || (settings?.preferred_currency as string) || "USD";
  const dailyLossLimitPct = Number(settings?.daily_loss_limit_pct ?? 3);
  const realizedLoss = Number(snapshot?.realized_loss_total ?? 0);
  const plannedLoss = Number(snapshot?.planned_loss_total ?? 0);
  const dailyLossCap = equity * (dailyLossLimitPct / 100);
  const dailyLossRemaining = Math.max(0, dailyLossCap - realizedLoss);
  const openRisk = Math.max(0, plannedLoss);

  const todayPnl = (journalEntries ?? [])
    .filter((e) => e.realized_pnl != null && String(e.created_at).startsWith(today))
    .reduce((a, e) => a + Number(e.realized_pnl), 0);

  const runtimeMap = new Map((runtimes ?? []).map((r) => [r.strategy_id as string, r]));
  const levelsByStrategy = new Map<string, Array<Record<string, unknown>>>();
  for (const l of levels ?? []) {
    const sid = l.strategy_id as string;
    const arr = levelsByStrategy.get(sid) ?? [];
    arr.push(l);
    levelsByStrategy.set(sid, arr);
  }
  const lastEventByStrategy = new Map<string, Record<string, unknown>>();
  for (const e of events ?? []) {
    const sid = e.strategy_id as string;
    if (!lastEventByStrategy.has(sid)) lastEventByStrategy.set(sid, e);
  }
  const lastSignalByStrategy = new Map<string, Record<string, unknown>>();
  for (const s of pendingSignals ?? []) {
    const sid = s.strategy_id as string;
    if (!lastSignalByStrategy.has(sid)) lastSignalByStrategy.set(sid, s);
  }

  const activeSetups = activeStrategies.map((s) => {
    const rt = runtimeMap.get(s.id as string);
    const lvls = levelsByStrategy.get(s.id as string) ?? [];
    const support = lvls.find((l) => l.level_type === "SUPPORT" && l.enabled) ?? null;
    const resist = lvls.find((l) => l.level_type === "RESISTANCE" && l.enabled) ?? null;
    const watched: Record<string, unknown> | null =
      lvls.find((l) => l.id === rt?.active_level_id) || support || resist || null;
    const sig = lastSignalByStrategy.get(s.id as string);
    const ev = lastEventByStrategy.get(s.id as string);

    const entry = sig ? String(sig.entry_price) : null;
    const stop = sig ? String(sig.stop_loss_price) : null;
    const target = sig ? String(sig.take_profit_price) : null;
    let rr: string | null = null;
    if (entry && stop && target) {
      const risk = D(entry).minus(stop).abs();
      const reward = D(target).minus(entry).abs();
      if (risk.gt(0)) rr = reward.div(risk).toFixed(2);
    }

    return {
      id: s.id as string,
      name: s.name as string,
      symbol: s.symbol as string,
      timeframe: s.timeframe as string,
      executionMode: s.execution_mode as string,
      riskPct: String(s.account_risk_percent),
      leverage: String(s.leverage),
      price: rt?.last_price != null ? String(rt.last_price) : null,
      state: humanStrategyState((rt?.state as string) ?? "IDLE"),
      stateRaw: (rt?.state as string) ?? "IDLE",
      setupType: (rt?.setup_type as string) || (sig?.setup_type as string) || null,
      watchedLabel: watched
        ? `${watched.level_type === "SUPPORT" ? "Support" : "Resistance"} ${String(watched.price)}`
        : support && resist
          ? `S ${String(support.price)} / R ${String(resist.price)}`
          : "—",
      entry,
      stop,
      target,
      rr,
      lastEvent: ev
        ? `${humanStrategyState(ev.new_state as string)} · ${ev.explanation}`
        : "No events yet",
      lastEventAt: (ev?.created_at as string) ?? null,
      healthOk: (health?.[0]?.ok as boolean | null | undefined) ?? null,
    };
  });

  const recentTrades = (journalEntries ?? [])
    .filter((e) => ["closed", "paper", "open"].includes(String(e.status)))
    .slice(0, 8)
    .map((e) => {
      const plan = planMap.get(e.trade_plan_id as string);
      const snap = plan?.plan_snapshot as
        | { signal?: { setupType?: string } }
        | null
        | undefined;
      return {
        id: e.id as string,
        symbol: (plan?.symbol as string) || "—",
        setup: snap?.signal?.setupType || "Manual",
        side: (plan?.side as string) || "—",
        entry: e.actual_entry != null ? String(e.actual_entry) : String(plan?.entry_price ?? "—"),
        exit: e.actual_exit != null ? String(e.actual_exit) : "—",
        pnl: e.realized_pnl != null ? Number(e.realized_pnl) : null,
        rMultiple: e.r_multiple != null ? Number(e.r_multiple) : null,
        rulesFollowed: e.rules_followed as boolean | null,
        badge: plan?.is_paper ? "paper" : e.status === "paper" ? "paper" : "demo",
        status: String(e.status),
      };
    });

  const insights = buildInsights(summary);
  const lastHealthAt = health?.[0]?.created_at as string | undefined;
  const workerFresh =
    lastHealthAt != null && Date.now() - Date.parse(lastHealthAt) < 2 * 60_000;

  return {
    profile,
    account,
    settings,
    currency,
    equity,
    todayPnl,
    openRisk,
    dailyLossRemaining,
    dailyLossLimitPct,
    activeStrategyCount: activeStrategies.length,
    summary,
    activeSetups,
    recentTrades,
    insights,
    botHealth: {
      connectionOk: (health?.[0]?.ok as boolean | null | undefined) ?? null,
      connectionMessage: (health?.[0]?.message as string) || null,
      workerStatus: workerFresh
        ? "Receiving updates"
        : strategyIds.length
          ? "Stale / offline"
          : "No bots yet",
      lastMarketUpdate: lastHealthAt ?? null,
      lastSignal: lastSignal
        ? `${lastSignal.symbol} · ${lastSignal.setup_type} · ${lastSignal.status}`
        : "None",
      killSwitch: (autoSettings?.kill_switch_state as string) || "ACTIVE",
      activeBots: activeStrategies.length,
      blockedToday,
      errors: riskEvents ?? [],
    },
  };
}

function buildInsights(summary: ReturnType<typeof summarizeTrades>): DashboardInsight[] {
  const insights: DashboardInsight[] = [];

  const setupRows = Object.entries(summary.bySetup);
  if (setupRows.length) {
    const ranked = setupRows
      .map(([k, v]) => ({ k, pnl: Number(v.pnl), count: v.count }))
      .sort((a, b) => b.pnl - a.pnl);
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    if (best && best.count >= 1) {
      insights.push({
        title: "Strongest setup (realized P&L)",
        detail: `${best.k} — ${best.count} trade(s), cumulative P&L ${best.pnl.toFixed(2)}. Descriptive only; not a forecast.`,
      });
    }
    if (worst && worst.k !== best?.k && worst.count >= 1) {
      insights.push({
        title: "Weakest setup (realized P&L)",
        detail: `${worst.k} — ${worst.count} trade(s), cumulative P&L ${worst.pnl.toFixed(2)}. Review rules and invalidation.`,
      });
    }
  }

  const tfRows = Object.entries(summary.byTimeframe)
    .map(([k, v]) => ({ k, pnl: Number(v.pnl), count: v.count }))
    .sort((a, b) => b.pnl - a.pnl);
  if (tfRows[0] && tfRows[0].count >= 1) {
    insights.push({
      title: "Timeframe with best cumulative P&L",
      detail: `${tfRows[0].k} leads among logged trades (${tfRows[0].count}). Small samples can mislead.`,
    });
  }

  const levRows = Object.entries(summary.byLeverageRange)
    .map(([k, v]) => ({ k, pnl: Number(v.pnl), count: v.count }))
    .sort((a, b) => b.pnl - a.pnl);
  if (levRows[0] && levRows[0].count >= 1) {
    insights.push({
      title: "Leverage range performance",
      detail: `${levRows[0].k} shows the highest cumulative P&L in your journal. Compare against rule-following % before changing size.`,
    });
  }

  if (summary.ruleFollowingPct != null) {
    insights.push({
      title: "Rule-following rate",
      detail: `${Number(summary.ruleFollowingPct).toFixed(1)}% of tagged trades followed the plan. Edge usually compounds from process, not prediction.`,
    });
  }

  if (summary.blockedSignals > 0) {
    insights.push({
      title: "Blocked automation signals",
      detail: `${summary.blockedSignals} signal(s) blocked by risk/decision guards. Blocks protect capital — review reasons in Bots / risk events.`,
    });
  }

  if (insights.length === 0) {
    insights.push({
      title: "Build your sample",
      detail:
        "Insights appear after journaled outcomes exist. Plan → execute (paper/demo) → journal — then patterns become measurable.",
    });
  }

  return insights.slice(0, 6);
}
