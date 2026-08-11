import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!hasSupabasePublicEnv()) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-16">
        <div className="eb-panel rounded-xl p-6">
          <h1 className="font-display text-2xl font-semibold text-ink">Connect EdgeBook Supabase</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate">
            This deployment is missing <code className="text-sea">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="text-sea">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (EdgeBook project only — never
            LINKR). Add them in the Vercel project settings, set{" "}
            <code className="text-sea">NEXT_PUBLIC_SITE_URL</code> to this domain, then redeploy.
          </p>
          <p className="mt-3 text-xs text-slate">See <code>.env.example</code> for the full list.</p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  return <AppShell email={user.email}>{children}</AppShell>;
}
