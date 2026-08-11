import Link from "next/link";
import { BrandMark } from "@/components/brand";

const FEATURES = [
  {
    title: "Plan",
    body: "Define entry, stop, targets, thesis, and invalidation before size. Ready plans require a stop.",
  },
  {
    title: "Risk",
    body: "Decimal-safe sizing from account risk %, hard max, leverage ceilings, and daily loss limits.",
  },
  {
    title: "Automate",
    body: "Level → retest strategies in DRY_RUN, PAPER, or BloFin Demo only — never live-money execution.",
  },
  {
    title: "Journal",
    body: "Every plan and automated fill can be reviewed with snapshots, R-multiples, and rule-following tags.",
  },
  {
    title: "Learn",
    body: "Clear explanations of margin, leverage, funding, and process — education, not advice.",
  },
  {
    title: "Improve",
    body: "Analytics and edge insights from your own outcomes: setups, timeframes, leverage ranges, discipline.",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(125deg, rgba(7,11,16,0.92) 10%, rgba(12,18,25,0.78) 45%, rgba(7,11,16,0.94) 100%), url('https://images.unsplash.com/photo-1642790106117-e829e14a795f?auto=format&fit=crop&w=2000&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="relative mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 text-foam">
        <header className="flex items-center justify-between eb-fade">
          <BrandMark light />
          <div className="flex gap-2 text-sm font-semibold">
            <Link href="/sign-in" className="rounded-md px-3 py-2 text-foam/90 hover:bg-white/10">
              Sign in
            </Link>
            <Link href="/sign-up" className="rounded-md bg-foam px-3 py-2 font-bold text-[var(--eb-bg-0)]">
              Get started
            </Link>
          </div>
        </header>

        <section className="my-auto max-w-2xl pb-10 pt-16 eb-fade">
          <p className="font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
            EdgeBook
          </p>
          <h1 className="mt-5 max-w-xl text-2xl font-medium text-foam/95 md:text-3xl">
            Plan the trade. Know the risk. Learn from every move.
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-foam/80">
            A professional desk for planning, risk control, paper & BloFin Demo automation, journaling,
            analytics, and education — without live brokerage or profit promises.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/sign-up"
              className="rounded-md bg-sand px-5 py-3 text-sm font-bold text-[var(--eb-bg-0)] shadow-sm transition hover:brightness-105"
            >
              Create your desk
            </Link>
            <Link
              href="/sign-in"
              className="rounded-md border border-foam/35 px-5 py-3 text-sm font-semibold text-foam"
            >
              Sign in
            </Link>
          </div>
          <p className="mt-8 max-w-md text-xs leading-relaxed text-foam/60">
            Educational use only. Not investment advice. Execution modes: dry-run, paper simulation, and
            BloFin Demo. Live-money trading is not available.
          </p>
        </section>

        <section className="grid gap-3 pb-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <article
              key={f.title}
              className="eb-panel rounded-xl p-4 eb-metric"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <h2 className="font-display text-lg font-semibold text-ink">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate">{f.body}</p>
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}
