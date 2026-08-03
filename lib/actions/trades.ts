"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { tradePlanSchema } from "@/lib/validation/trade";
import { evaluateTradeDecision, canPersistAsReady } from "@/lib/decision/engine";
import { logger } from "@/lib/logger";
import type { DecisionStatus } from "@/lib/types";

export async function saveTradePlanAction(raw: unknown) {
  const parsed = tradePlanSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid trade plan" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in required." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("disclosure_accepted_at, onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.disclosure_accepted_at || !profile.onboarding_completed_at) {
    return { error: "Complete onboarding and educational disclosure first." };
  }

  const { data: settings } = await supabase
    .from("user_risk_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const { data: snapshot } = await supabase
    .from("daily_risk_snapshots")
    .select("*")
    .eq("user_id", user.id)
    .eq("snapshot_date", new Date().toISOString().slice(0, 10))
    .maybeSingle();

  const d = parsed.data;
  const decision = evaluateTradeDecision({
    calcInput: {
      side: d.side,
      entryPrice: d.entryPrice,
      stopLossPrice: d.stopLossPrice,
      targets: d.targets,
      accountBalance: d.accountBalance,
      availableBalance: d.availableBalance,
      quantity: d.quantity,
      notional: d.notional,
      marginAmount: d.marginAmount,
      leverage: d.leverage,
      fees: d.fees,
      funding: d.funding,
      marginMode: d.marginMode,
    },
    settings: {
      defaultRiskPct: settings?.default_risk_pct ?? 1,
      hardMaxRiskPct: settings?.hard_max_risk_pct ?? 2,
      maxLeverage: settings?.max_leverage ?? 10,
      dailyLossLimitPct: settings?.daily_loss_limit_pct ?? 3,
      warnBelowRr: settings?.warn_below_rr ?? 1,
      dailyPlannedLossPct: snapshot
        ? (Number(snapshot.planned_loss_total) /
            Number(d.accountBalance)) *
          100
        : 0,
      dailyRealizedLossPct: snapshot
        ? (Number(snapshot.realized_loss_total) /
            Number(d.accountBalance)) *
          100
        : 0,
    },
    thesis: d.thesis,
    invalidation: d.invalidation,
    marginMode: d.marginMode,
    supportLevel: d.supportLevel,
    resistanceLevel: d.resistanceLevel,
  });

  if (!decision.calc) {
    return { error: decision.error ?? "Calculation failed", decision };
  }

  let status = decision.status as DecisionStatus;
  if (!canPersistAsReady(status, Boolean(d.stopLossPrice))) {
    status = "blocked";
  }

  // Never persist "ready" without stop (DB constraint + app rule)
  if (status === "ready" && !d.stopLossPrice) {
    return { error: "Ready trades require a stop-loss.", decision };
  }

  const planRow = {
    user_id: user.id,
    account_id: d.accountId ?? null,
    symbol: d.symbol.toUpperCase(),
    asset_class: d.assetClass,
    side: d.side,
    status: d.isPaper ? "paper" : d.status,
    entry_price: d.entryPrice,
    stop_loss_price: d.stopLossPrice ?? null,
    account_balance_snapshot: d.accountBalance,
    quantity: decision.calc.quantity,
    notional: decision.calc.notional,
    margin_amount: decision.calc.marginAmount,
    leverage: decision.calc.effectiveLeverage,
    fees_estimated: decision.calc.fees,
    funding_estimated: decision.calc.funding,
    timeframe: d.timeframe,
    thesis: d.thesis,
    invalidation: d.invalidation,
    notes: d.notes,
    margin_mode: d.marginMode,
    support_level: d.supportLevel ?? null,
    resistance_level: d.resistanceLevel ?? null,
    decision_status: status,
    decision_payload: { findings: decision.findings },
    calc_payload: decision.calc,
    plan_snapshot: { input: d, calc: decision.calc, decision },
    is_paper: d.isPaper,
  };

  const { data: inserted, error } = await supabase
    .from("trade_plans")
    .insert(planRow)
    .select("id")
    .single();

  if (error || !inserted) {
    logger.error("save trade failed", { message: error?.message });
    return { error: "Unable to save trade plan." };
  }

  if (d.targets?.length) {
    const rows = d.targets.map((t, i) => ({
      trade_plan_id: inserted.id,
      user_id: user.id,
      sort_order: i,
      price: t.price,
      size_pct: t.sizePct ?? 100,
    }));
    await supabase.from("trade_targets").insert(rows);
  }

  await supabase.from("audit_events").insert({
    user_id: user.id,
    entity_type: "trade_plan",
    entity_id: inserted.id,
    action: "created",
    after: planRow.plan_snapshot,
  });

  // Update daily planned loss snapshot
  if (decision.calc.maxLossAtStopWithFees) {
    const loss = Number(decision.calc.maxLossAtStopWithFees);
    const date = new Date().toISOString().slice(0, 10);
    if (snapshot) {
      await supabase
        .from("daily_risk_snapshots")
        .update({
          planned_loss_total: Number(snapshot.planned_loss_total) + loss,
          trade_count: Number(snapshot.trade_count) + 1,
        })
        .eq("id", snapshot.id);
    } else {
      await supabase.from("daily_risk_snapshots").insert({
        user_id: user.id,
        account_id: d.accountId ?? null,
        snapshot_date: date,
        planned_loss_total: loss,
        realized_loss_total: 0,
        trade_count: 1,
      });
    }
  }

  revalidatePath("/journal");
  revalidatePath("/dashboard");
  revalidatePath("/plan");
  return { ok: true as const, id: inserted.id, decision };
}

export async function saveJournalEntryAction(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in required." };

  const tradePlanId = String(formData.get("tradePlanId") ?? "");
  if (!tradePlanId) return { error: "Trade plan required." };

  const { data: plan } = await supabase
    .from("trade_plans")
    .select("*")
    .eq("id", tradePlanId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) return { error: "Trade not found." };

  const status = String(formData.get("status") ?? plan.status);
  const actualEntry = formData.get("actualEntry");
  const actualExit = formData.get("actualExit");
  const fees = Number(formData.get("feesTotal") ?? 0);
  const funding = Number(formData.get("fundingTotal") ?? 0);
  const realized = formData.get("realizedPnl");
  const rules = formData.get("rulesFollowed");

  const { data: entry, error } = await supabase
    .from("trade_journal_entries")
    .insert({
      trade_plan_id: tradePlanId,
      user_id: user.id,
      status,
      actual_entry: actualEntry ? Number(actualEntry) : null,
      actual_exit: actualExit ? Number(actualExit) : null,
      fees_total: fees,
      funding_total: funding,
      realized_pnl: realized ? Number(realized) : null,
      r_multiple:
        realized && plan.calc_payload?.maxLossAtStopWithFees
          ? Number(realized) / Number(plan.calc_payload.maxLossAtStopWithFees)
          : null,
      mistakes: String(formData.get("mistakes") ?? "") || null,
      lessons: String(formData.get("lessons") ?? "") || null,
      emotional_state: String(formData.get("emotionalState") ?? "") || null,
      rules_followed: rules === "" ? null : rules === "true",
      plan_snapshot_ref: plan.plan_snapshot,
    })
    .select("id")
    .single();

  if (error || !entry) {
    logger.error("journal save failed", { message: error?.message });
    return { error: "Unable to save journal entry." };
  }

  await supabase
    .from("trade_plans")
    .update({ status })
    .eq("id", tradePlanId)
    .eq("user_id", user.id);

  await supabase.from("audit_events").insert({
    user_id: user.id,
    entity_type: "trade_journal_entry",
    entity_id: entry.id,
    action: "created",
    after: { tradePlanId, status },
  });

  revalidatePath("/journal");
  revalidatePath("/analytics");
  return { ok: true as const, id: entry.id };
}
