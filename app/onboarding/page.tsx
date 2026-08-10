import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { OnboardingForm } from "@/components/onboarding-form";
import { createClient } from "@/lib/supabase/server";

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarding_completed_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.onboarding_completed_at) redirect("/dashboard");

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <BrandMark />
      <h1 className="mt-6 font-display text-3xl font-semibold text-ink">Set your desk baseline</h1>
      <p className="mt-2 text-sm text-slate">
        Equity, currency, risk defaults, and educational acknowledgement. Defaults: 1% risk, 2% hard max —
        editable, explained, never a promise of returns.
      </p>
      <div className="mt-6">
        <OnboardingForm />
      </div>
    </div>
  );
}
