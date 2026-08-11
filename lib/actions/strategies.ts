"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  assertSafeExecutionMode,
  createStrategySchema,
  defaultRulesJson,
  killSwitchSchema,
  updateStrategySchema,
} from "@/lib/validation/strategy";
import { logger } from "@/lib/logger";
import { audit } from "@/lib/automation/audit";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in required." as const, supabase, user: null };
  return { supabase, user, error: null };
}

export async function createStrategyAction(raw: unknown) {
  const parsed = createStrategySchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid strategy" };
  }
  assertSafeExecutionMode(parsed.data.executionMode);

  const auth = await requireUser();
  if (auth.error || !auth.user) return { error: auth.error ?? "Sign in required." };
  const { supabase, user } = auth;

  const d = parsed.data;
  const { data: strategy, error } = await supabase
    .from("strategies")
    .insert({
      user_id: user.id,
      name: d.name,
      enabled: d.enabled,
      symbol: d.symbol,
      provider: "blofin_demo",
      execution_mode: d.executionMode,
      timeframe: d.timeframe,
      allowed_direction: d.allowedDirection,
      margin_mode: d.marginMode,
      leverage: d.leverage,
      account_risk_percent: d.accountRiskPercent,
      maximum_position_notional: d.maximumPositionNotional ?? null,
      daily_loss_limit: d.dailyLossLimit ?? null,
      cooldown_minutes: d.cooldownMinutes,
      max_trades_per_day: d.maxTradesPerDay,
      max_concurrent_positions: d.maxConcurrentPositions,
      rules: defaultRulesJson(),
    })
    .select("id")
    .single();

  if (error || !strategy) {
    logger.error("strategy_create_failed", { code: error?.code });
    return { error: error?.message ?? "Failed to create strategy" };
  }

  const levelRows = d.levels.map((l) => ({
    strategy_id: strategy.id,
    user_id: user.id,
    level_type: l.levelType,
    price: l.price,
    tolerance_pct: l.tolerancePct,
    timeframe: l.timeframe || d.timeframe,
    label: l.label ?? null,
    notes: l.notes ?? null,
    enabled: l.enabled,
    expires_at: l.expiresAt ?? null,
  }));

  const { error: levelErr } = await supabase.from("strategy_levels").insert(levelRows);
  if (levelErr) {
    await supabase.from("strategies").delete().eq("id", strategy.id);
    return { error: levelErr.message };
  }

  await supabase.from("strategy_runtime_state").upsert({
    strategy_id: strategy.id,
    user_id: user.id,
    state: "IDLE",
  });

  await audit(supabase, {
    userId: user.id,
    action: "strategy_created",
    entityType: "strategy",
    entityId: strategy.id,
    payload: { symbol: d.symbol, executionMode: d.executionMode },
  });

  revalidatePath("/strategies");
  revalidatePath("/bots");
  return { id: strategy.id as string };
}

export async function updateStrategyAction(raw: unknown) {
  const parsed = updateStrategySchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid strategy" };
  }
  if (parsed.data.executionMode) assertSafeExecutionMode(parsed.data.executionMode);

  const auth = await requireUser();
  if (auth.error || !auth.user) return { error: auth.error ?? "Sign in required." };
  const { supabase, user } = auth;
  const d = parsed.data;

  const patch: Record<string, unknown> = {};
  if (d.name != null) patch.name = d.name;
  if (d.enabled != null) patch.enabled = d.enabled;
  if (d.symbol != null) patch.symbol = d.symbol;
  if (d.timeframe != null) patch.timeframe = d.timeframe;
  if (d.allowedDirection != null) patch.allowed_direction = d.allowedDirection;
  if (d.executionMode != null) patch.execution_mode = d.executionMode;
  if (d.marginMode != null) patch.margin_mode = d.marginMode;
  if (d.leverage != null) patch.leverage = d.leverage;
  if (d.accountRiskPercent != null) patch.account_risk_percent = d.accountRiskPercent;
  if (d.maximumPositionNotional !== undefined) {
    patch.maximum_position_notional = d.maximumPositionNotional;
  }
  if (d.dailyLossLimit !== undefined) patch.daily_loss_limit = d.dailyLossLimit;
  if (d.cooldownMinutes != null) patch.cooldown_minutes = d.cooldownMinutes;
  if (d.maxTradesPerDay != null) patch.max_trades_per_day = d.maxTradesPerDay;
  if (d.maxConcurrentPositions != null) {
    patch.max_concurrent_positions = d.maxConcurrentPositions;
  }

  const { error } = await supabase
    .from("strategies")
    .update(patch)
    .eq("id", d.id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  if (d.levels) {
    await supabase.from("strategy_levels").delete().eq("strategy_id", d.id).eq("user_id", user.id);
    const levelRows = d.levels.map((l) => ({
      strategy_id: d.id,
      user_id: user.id,
      level_type: l.levelType,
      price: l.price,
      tolerance_pct: l.tolerancePct,
      timeframe: l.timeframe || d.timeframe || "3m",
      label: l.label ?? null,
      notes: l.notes ?? null,
      enabled: l.enabled,
      expires_at: l.expiresAt ?? null,
    }));
    const { error: levelErr } = await supabase.from("strategy_levels").insert(levelRows);
    if (levelErr) return { error: levelErr.message };
    await audit(supabase, {
      userId: user.id,
      action: "level_changed",
      entityType: "strategy",
      entityId: d.id,
      payload: { count: d.levels.length },
    });
  }

  if (d.enabled === true) {
    await audit(supabase, {
      userId: user.id,
      action: "strategy_enabled",
      entityType: "strategy",
      entityId: d.id,
    });
  } else if (d.enabled === false) {
    await audit(supabase, {
      userId: user.id,
      action: "strategy_disabled",
      entityType: "strategy",
      entityId: d.id,
    });
  }
  if (d.executionMode) {
    await audit(supabase, {
      userId: user.id,
      action: "execution_mode_changed",
      entityType: "strategy",
      entityId: d.id,
      payload: { executionMode: d.executionMode },
    });
  }

  revalidatePath("/strategies");
  revalidatePath(`/strategies/${d.id}`);
  revalidatePath("/bots");
  return { ok: true };
}

export async function setStrategyEnabledAction(id: string, enabled: boolean) {
  return updateStrategyAction({ id, enabled });
}

export async function setKillSwitchAction(raw: unknown) {
  const parsed = killSwitchSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid kill switch state" };

  const auth = await requireUser();
  if (auth.error || !auth.user) return { error: auth.error ?? "Sign in required." };
  const { supabase, user } = auth;

  const { error } = await supabase.from("user_automation_settings").upsert({
    user_id: user.id,
    kill_switch_state: parsed.data.state,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: error.message };

  await supabase.from("automation_kill_switch_events").insert({
    user_id: user.id,
    state: parsed.data.state,
    reason: parsed.data.reason ?? null,
  });

  await audit(supabase, {
    userId: user.id,
    action: parsed.data.state === "ACTIVE" ? "kill_switch_disabled" : "kill_switch_enabled",
    entityType: "automation",
    entityId: user.id,
    payload: { state: parsed.data.state, reason: parsed.data.reason },
  });

  revalidatePath("/bots");
  revalidatePath("/strategies");
  return { ok: true };
}
