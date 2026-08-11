import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { AuthForm } from "@/components/auth-form";

export default function SignUpPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <BrandMark />
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Create your EdgeBook</h1>
        <p className="mt-1 text-sm text-slate">
          Planning, risk, paper & BloFin Demo automation, journaling, and education — not live brokerage.
        </p>
      </div>
      <AuthForm mode="sign-up" next="/onboarding" />
      <p className="text-sm text-slate">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-sea">
          Sign in
        </Link>
      </p>
    </div>
  );
}
