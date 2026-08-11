import Link from "next/link";
import { BrandMark } from "@/components/brand";
import { AuthForm } from "@/components/auth-form";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <BrandMark />
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Sign in</h1>
        <p className="mt-1 text-sm text-slate">Continue planning with discipline — not hype.</p>
      </div>
      <AuthForm mode="sign-in" next={sp.next ?? "/dashboard"} />
      <p className="text-sm text-slate">
        New here?{" "}
        <Link href="/sign-up" className="font-semibold text-sea">
          Create an account
        </Link>
      </p>
    </div>
  );
}
