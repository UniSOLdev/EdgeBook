import type { SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_STRATEGY_RULES,
  type StrategyConfig,
  type StrategyRules,
} from "@/lib/automation/types";

export async function loadStrategyConfig(
  supabase: SupabaseClient,
  strategyId: string,
  userId: string,
): Promise<StrategyConfig | null> {
  const { data: row } = await supabase
    .from("strategies")
    .select("*")
    .eq("id", strategyId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!row) return null;

  const { data: levels } = await supabase
    .from("strategy_levels")
    .select("*")
    .eq("strategy_id", strategyId)
    .eq("user_id", userId);

  const rules = {
    ...DEFAULT_STRATEGY_RULES,
    ...((row.rules as Partial<StrategyRules>) ?? {}),
  };

  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    enabled: row.enabled,
    symbol: row.symbol,
    provider: "blofin_demo",
    executionMode: row.execution_mode,
    timeframe: row.timeframe,
    allowedDirection: row.allowed_direction,
    marginMode: row.margin_mode,
    leverage: String(row.leverage),
    accountRiskPercent: String(row.account_risk_percent),
    maximumPositionNotional:
      row.maximum_position_notional != null ? String(row.maximum_position_notional) : null,
    dailyLossLimitPct: row.daily_loss_limit != null ? String(row.daily_loss_limit) : null,
    cooldownMinutes: row.cooldown_minutes,
    maxTradesPerDay: row.max_trades_per_day,
    maxConcurrentPositions: row.max_concurrent_positions,
    levels: (levels ?? []).map((l) => ({
      id: l.id,
      type: l.level_type,
      price: String(l.price),
      tolerancePct: String(l.tolerance_pct),
      timeframe: l.timeframe,
      label: l.label,
      notes: l.notes,
      enabled: l.enabled,
      expiresAt: l.expires_at,
    })),
    rules,
  };
}
