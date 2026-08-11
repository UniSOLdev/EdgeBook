import Link from "next/link";
import { BrandMark } from "@/components/brand";

export default function HomePage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 eb-fade"
        style={{
          backgroundImage:
            "linear-gradient(120deg, rgba(19,78,86,0.55), rgba(20,33,43,0.35)), url('https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=2000&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="relative mx-auto flex min-h-dvh max-w-5xl flex-col px-5 py-6 text-foam">
        <header className="flex items-center justify-between">
          <div className="[&_span]:text-foam [&_.bg-sea]:bg-foam/20">
            <BrandMark />
          </div>
          <div className="flex gap-3 text-sm font-semibold">
            <Link href="/sign-in" className="rounded-md px-3 py-2 hover:bg-white/10">
              Sign in
            </Link>
            <Link href="/sign-up" className="rounded-md bg-foam px-3 py-2 text-sea-deep">
              Get started
            </Link>
          </div>
        </header>

        <section className="my-auto max-w-xl pb-16 pt-20 eb-fade">
          <p className="font-display text-5xl font-semibold leading-tight md:text-6xl">EdgeBook</p>
          <h1 className="mt-4 text-2xl font-medium text-foam/95 md:text-3xl">
            Plan the trade. Know the risk. Learn from every move.
          </h1>
          <p className="mt-4 max-w-md text-base text-foam/85">
            Manual trade planning, risk checks, journaling, and education — without live execution or profit promises.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/sign-up"
              className="rounded-md bg-sand px-5 py-3 text-sm font-bold text-ink shadow-sm transition hover:brightness-105"
            >
              Start planning
            </Link>
            <Link
              href="/sign-in"
              className="rounded-md border border-foam/40 px-5 py-3 text-sm font-semibold text-foam"
            >
              I already have an account
            </Link>
          </div>
          <p className="mt-8 text-xs text-foam/70">
            Educational use only. Not investment advice. No broker connections in V1.
          </p>
        </section>
      </div>
    </div>
  );
}
