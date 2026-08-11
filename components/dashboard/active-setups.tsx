import Link from "next/link";

type Setup = {
  id: string;
  name: string;
  symbol: string;
  timeframe: string;
  executionMode: string;
  riskPct: string;
  leverage: string;
  price: string | null;
  state: string;
  setupType: string | null;
  watchedLabel: string;
  entry: string | null;
  stop: string | null;
  target: string | null;
  rr: string | null;
  lastEvent: string;
  healthOk: boolean | null;
};

export function ActiveSetupsPanel({ setups }: { setups: Setup[] }) {
  return (
    <section className="eb-panel rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Active setups</h2>
          <p className="mt-0.5 text-xs text-slate">Live strategy state — touch alone never enters.</p>
        </div>
        <Link href="/strategies" className="text-xs font-semibold text-sea">
          Manage
        </Link>
      </div>

      {setups.length === 0 ? (
        <p className="mt-6 text-sm text-slate">
          No enabled strategies.{" "}
          <Link href="/strategies/new" className="font-semibold text-sea">
            Create one
          </Link>{" "}
          and run the worker for live transitions.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {setups.map((s) => (
            <li
              key={s.id}
              className="rounded-lg border border-[var(--eb-border)] bg-[rgba(7,11,16,0.35)] p-3 sm:p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/bots/${s.id}`} className="font-display text-lg font-semibold">
                    {s.symbol}
                  </Link>
                  <p className="text-xs text-slate">
                    {s.name} · {s.timeframe} · {s.executionMode}
                  </p>
                </div>
                <span className="eb-pill text-sea">{s.state}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
                <Field label="Price" value={s.price ? `$${s.price}` : "—"} mono />
                <Field label="Watching" value={s.watchedLabel} />
                <Field label="Setup" value={s.setupType || "—"} />
                <Field label="Risk / lev" value={`${s.riskPct}% / ${s.leverage}x`} mono />
                <Field label="Entry" value={s.entry || "—"} mono />
                <Field label="Stop" value={s.stop || "—"} mono />
                <Field label="Target" value={s.target || "—"} mono />
                <Field label="Est. R:R" value={s.rr ? `${s.rr}:1` : "—"} mono />
              </dl>
              <p className="mt-3 truncate text-[11px] text-slate">{s.lastEvent}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="uppercase tracking-wide text-slate">{label}</dt>
      <dd className={`mt-0.5 font-medium text-ink ${mono ? "eb-num" : ""}`}>{value}</dd>
    </div>
  );
}
