"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";

export async function signUpAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || password.length < 8) {
    return { error: "Use a valid email and password (8+ characters)." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    logger.warn("signup failed", { code: error.message });
    if (error.message.toLowerCase().includes("rate limit")) {
      return {
        error:
          "Supabase email rate limit reached. Wait about an hour, or turn off “Confirm email” in Supabase Auth settings and try again.",
      };
    }
    return { error: error.message || "Unable to create account." };
  }
  if (data.user && !data.session) {
    return {
      error:
        "Account created. Check your inbox for a confirmation link, then sign in. For instant access, disable “Confirm email” in Supabase → Authentication → Email.",
    };
  }
  redirect("/onboarding");
}

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/dashboard");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    logger.warn("signin failed", { code: error.message });
    return { error: "Invalid email or password." };
  }
  redirect(next.startsWith("/") ? next : "/dashboard");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
