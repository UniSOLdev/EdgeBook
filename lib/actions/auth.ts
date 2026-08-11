"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { getSiteUrl } from "@/lib/supabase/env";

function mapAuthError(message: string, mode: "sign-up" | "sign-in" | "reset"): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("user already")) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (m.includes("invalid login") || m.includes("invalid credentials")) {
    return "Invalid email or password.";
  }
  if (m.includes("email not confirmed")) {
    return "Confirm your email before signing in. Check your inbox for the EdgeBook link.";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Too many attempts. Wait a moment and try again.";
  }
  if (mode === "reset") {
    return "Unable to send reset email. Check the address and try again.";
  }
  if (mode === "sign-up") return "Unable to create account. Check your details and try again.";
  return "Unable to sign in. Check your details and try again.";
}

export async function signUpAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || password.length < 8) {
    return { error: "Use a valid email and password (8+ characters)." };
  }

  const supabase = await createClient();
  const siteUrl = getSiteUrl();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/onboarding`,
    },
  });

  if (error) {
    logger.warn("signup failed", { code: error.message });
    return { error: mapAuthError(error.message, "sign-up") };
  }

  // Supabase returns a user with empty identities when the email is already taken
  // and "Confirm email" is enabled (anti-enumeration). Treat as duplicate.
  const identities = data.user?.identities ?? [];
  if (data.user && identities.length === 0) {
    return {
      error: "An account with this email already exists. Sign in instead.",
    };
  }

  if (!data.session) {
    return {
      ok: true as const,
      needsConfirmation: true as const,
      message:
        "Check your email to confirm your account. After confirming, you’ll finish onboarding.",
    };
  }

  redirect("/onboarding");
}

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");
  if (!email || !password) {
    return { error: "Enter email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    logger.warn("signin failed", { code: error.message });
    return { error: mapAuthError(error.message, "sign-in") };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Unable to establish session." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.onboarding_completed_at) {
    redirect("/onboarding");
  }

  redirect(next.startsWith("/") ? next : "/dashboard");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordResetAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Enter the email for your account." };

  const supabase = await createClient();
  const siteUrl = getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  if (error) {
    logger.warn("password reset failed", { code: error.message });
    return { error: mapAuthError(error.message, "reset") };
  }

  // Always show success to avoid email enumeration
  return {
    ok: true as const,
    message: "If an account exists for that email, a reset link is on the way.",
  };
}

export async function updatePasswordAction(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }
  if (password !== confirm) {
    return { error: "Passwords do not match." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Session expired. Request a new reset link." };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    logger.warn("password update failed", { code: error.message });
    return { error: "Unable to update password. Try again." };
  }

  redirect("/dashboard");
}
