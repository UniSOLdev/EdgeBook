import type { SupabaseClient } from "@supabase/supabase-js";
import type { StrategyConfig, StrategySignal } from "@/lib/automation/types";
import type { TradeCalcResult } from "@/lib/risk/calculate";
import { logger } from "@/lib/logger";

/**
 * Create trade_plan + journal entry for an automated signal/order.
 * Links strategy_signals.trade_plan_id. Immutable execution fields stay on automation_* tables.
 */
export async function journalAutomatedSignal(
  supabase: SupabaseClient,
  args: {
    userId: string;
    signal: StrategySignal;
    config: StrategyConfig;
    calc: TradeCalcResult;
    status: "paper" | "planned" | "open";
    executionMode: string;
    venueOrderId?: string | null;
  },
): Promise<string | null> {
  const { signal, calc, config } = args;

  const planRow = {
    user_id: args.userId,
    symbol: signal.symbol,
    asset_class: "crypto_perp",
    side: signal.side,
    status: args.status,
    entry_price: signal.entryPrice,
    stop_loss_price: signal.stopLossPrice,
    account_balance_snapshot: calc.accountBalance,
    quantity: calc.quantity,
    notional: calc.notional,
    margin_amount: calc.marginAmount,
    leverage: calc.effectiveLeverage,
    fees_estimated: calc.fees,
    funding_estimated: calc.funding,
    timeframe: signal.timeframe,
    thesis: `[AUTO ${config.name}] ${signal.thesis}`,
    invalidation: signal.invalidation,
    notes: `Setup: ${signal.setupType}. Mode: ${args.executionMode}. Level: ${signal.levelPrice}.`,
    margin_mode: config.marginMode,
    support_level: signal.setupType.includes("SUPPORT") ? signal.levelPrice : null,
    resistance_level: signal.setupType.includes("RESISTANCE") ? signal.levelPrice : null,
    decision_status: "ready",
    decision_payload: { source: "automation", setupType: signal.setupType },
    calc_payload: calc,
    plan_snapshot: {
      signal,
      configSnapshot: {
        id: config.id,
        name: config.name,
        executionMode: config.executionMode,
        leverage: config.leverage,
        accountRiskPercent: config.accountRiskPercent,
        rules: config.rules,
      },
      calc,
    },
    is_paper: args.executionMode === "PAPER" || args.executionMode === "DRY_RUN",
  };

  const { data: plan, error } = await supabase
    .from("trade_plans")
    .insert(planRow)
    .select("id")
    .single();

  if (error || !plan) {
    logger.error("journal_bridge_plan_failed", { code: error?.code, message: error?.message });
    return null;
  }

  await supabase.from("trade_targets").insert({
    trade_plan_id: plan.id,
    user_id: args.userId,
    price: signal.takeProfitPrice,
    size_pct: 100,
    sort_order: 0,
  });

  await supabase.from("trade_journal_entries").insert({
    user_id: args.userId,
    trade_plan_id: plan.id,
    status: args.status,
    actual_entry: signal.entryPrice,
    rules_followed: true,
    lessons: `Automated ${signal.setupType}. Confirmation candle ${signal.confirmationCandleTs}.`,
    plan_snapshot_ref: { signalKey: signal.signalKey, setupType: signal.setupType },
  });

  if (args.venueOrderId && (args.status === "open" || args.status === "paper")) {
    await supabase.from("trade_executions").insert({
      user_id: args.userId,
      trade_plan_id: plan.id,
      execution_type: "entry",
      price: signal.entryPrice,
      quantity: calc.quantity,
      fees: calc.fees,
      notes: `venue_order_id=${args.venueOrderId}; mode=${args.executionMode}`,
    });
  }

  await supabase
    .from("strategy_signals")
    .update({ trade_plan_id: plan.id })
    .eq("signal_key", signal.signalKey)
    .eq("user_id", args.userId);

  return plan.id as string;
}
