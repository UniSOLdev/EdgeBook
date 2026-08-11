"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { riskSettingsSchema } from "@/lib/validation/trade";
import { logger } from "@/lib/logger";

export async function updateRiskSettingsAction(formData: FormData) {
  const parsed = riskSettingsSchema.safeParse({
    preferredCurrency: formData.get("preferredCurrency") || "USD",
    defaultRiskPct: formData.get("defaultRiskPct"),
    hardMaxRiskPct: formData.get("hardMaxRiskPct"),
    maxLeverage: formData.get("maxLeverage"),
    dailyLossLimitPct: formData.get("dailyLossLimitPct"),
    warnBelowRr: formData.get("warnBelowRr") || 1,
    accountBalance: formData.get("accountBalance") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid settings" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in required." };

  const d = parsed.data;
  const { error } = await supabase.from("user_risk_settings").upsert({
    user_id: user.id,
    preferred_currency: d.preferredCurrency,
    default_risk_pct: d.defaultRiskPct,
    hard_max_risk_pct: d.hardMaxRiskPct,
    max_leverage: d.maxLeverage,
    daily_loss_limit_pct: d.dailyLossLimitPct,
    warn_below_rr: d.warnBelowRr,
  });
  if (error) {
    logger.error("settings update failed", { message: error.message });
    return { error: "Unable to save settings." };
  }

  if (d.accountBalance != null) {
    const bal = Number(d.accountBalance);
    const { data: acct } = await supabase
      .from("trading_accounts")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_default", true)
      .maybeSingle();
    if (acct) {
      await supabase
        .from("trading_accounts")
        .update({ balance: bal, available_balance: bal })
        .eq("id", acct.id);
    }
  }

  await supabase.from("audit_events").insert({
    user_id: user.id,
    entity_type: "user_risk_settings",
    entity_id: user.id,
    action: "updated",
    after: d,
  });

  revalidatePath("/settings");
  revalidatePath("/plan");
  return { ok: true as const };
}
