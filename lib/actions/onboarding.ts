"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/validation/trade";
import { logger } from "@/lib/logger";

export async function completeOnboardingAction(formData: FormData) {
  const parsed = onboardingSchema.safeParse({
    displayName: formData.get("displayName"),
    experienceLevel: formData.get("experienceLevel"),
    preferredCurrency: formData.get("preferredCurrency") || "USD",
    accountBalance: formData.get("accountBalance"),
    defaultRiskPct: formData.get("defaultRiskPct") || 1,
    hardMaxRiskPct: formData.get("hardMaxRiskPct") || 2,
    maxLeverage: formData.get("maxLeverage") || 10,
    dailyLossLimitPct: formData.get("dailyLossLimitPct") || 3,
    disclosureAccepted: formData.get("disclosureAccepted") === "on" ? true : false,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid onboarding data" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in required." };

  const d = parsed.data;
  const now = new Date().toISOString();

  const { error: profileError } = await supabase.from("profiles").upsert({
    id: user.id,
    email: user.email,
    display_name: d.displayName,
    experience_level: d.experienceLevel,
    disclosure_accepted_at: now,
    onboarding_completed_at: now,
  });

  if (profileError) {
    logger.error("onboarding profile failed", { message: profileError.message });
    return { error: "Unable to save profile." };
  }

  const { error: riskError } = await supabase.from("user_risk_settings").upsert({
    user_id: user.id,
    preferred_currency: d.preferredCurrency,
    default_risk_pct: d.defaultRiskPct,
    hard_max_risk_pct: d.hardMaxRiskPct,
    max_leverage: d.maxLeverage,
    daily_loss_limit_pct: d.dailyLossLimitPct,
  });

  if (riskError) {
    logger.error("onboarding risk failed", { message: riskError.message });
    return { error: "Unable to save risk settings." };
  }

  const balance = Number(d.accountBalance);
  const { data: existing } = await supabase
    .from("trading_accounts")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_default", true)
    .maybeSingle();

  if (existing?.id) {
    const { error: acctError } = await supabase
      .from("trading_accounts")
      .update({
        currency: d.preferredCurrency,
        balance,
        available_balance: balance,
      })
      .eq("id", existing.id)
      .eq("user_id", user.id);
    if (acctError) {
      logger.error("onboarding account update failed", { message: acctError.message });
      return { error: "Unable to update trading account." };
    }
  } else {
    const { error: acctError } = await supabase.from("trading_accounts").insert({
      user_id: user.id,
      name: "Primary",
      currency: d.preferredCurrency,
      balance,
      available_balance: balance,
      is_default: true,
    });
    if (acctError) {
      logger.error("onboarding account failed", { message: acctError.message });
      return { error: "Unable to create trading account." };
    }
  }

  await supabase.from("audit_events").insert({
    user_id: user.id,
    entity_type: "profile",
    entity_id: user.id,
    action: "onboarding_completed",
    after: { experienceLevel: d.experienceLevel, currency: d.preferredCurrency },
  });

  redirect("/dashboard");
}
