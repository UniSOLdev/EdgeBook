import Link from "next/link";

export function BotHealthPanel({
  health,
}: {
  health: {
    connectionOk: boolean | null;
    connectionMessage: string | null;
    workerStatus: string;
    lastMarketUpdate: string | null;
    lastSignal: string;
    killSwitch: string;
    activeBots: number;
    blockedToday: number;
    errors: Array<{ code: string; message: string; created_at: string }>;
  };
}) {
  const killTone =
    health.killSwitch === "EMERGENCY_STOP"
      ? "text-danger"
      : health.killSwitch === "PAUSED"
        ? "text-warn"
        : "text-ok";

  return (
    <section className="eb-panel rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Bot health</h2>
        <Link href="/bots" className="text-xs font-semibold text-sea">
          Open bots
        </Link>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <Row
          label="BloFin Demo"
          value={
            health.connectionOk == null
              ? "No health events"
              : health.connectionOk
                ? "Connected"
                : "Unhealthy"
          }
          tone={health.connectionOk === false ? "neg" : health.connectionOk ? "pos" : "muted"}
        />
        <Row label="Worker" value={health.workerStatus} />
        <Row
          label="Last market update"
          value={
            health.lastMarketUpdate
              ? new Date(health.lastMarketUpdate).toLocaleString()
              : "—"
          }
        />
        <Row label="Last signal" value={health.lastSignal} />
        <Row label="Kill switch" value={health.killSwitch.replace("_", " ")} className={killTone} />
        <Row label="Active bots" value={String(health.activeBots)} />
        <Row label="Blocked trades today" value={String(health.blockedToday)} />
        <Row
          label="Error state"
          value={health.errors[0] ? `${health.errors[0].code}: ${health.errors[0].message}` : "None"}
          tone={health.errors[0] ? "neg" : "muted"}
        />
      </dl>
      <p className="mt-4 text-[11px] text-slate">
        Worker command: <code className="rounded bg-mist px-1">npm run worker:strategy</code> — not
        a browser tab.
      </p>
    </section>
  );
}

function Row({
  label,
  value,
  tone,
  className = "",
}: {
  label: string;
  value: string;
  tone?: "pos" | "neg" | "muted";
  className?: string;
}) {
  const toneClass =
    tone === "pos" ? "eb-pos" : tone === "neg" ? "eb-neg" : tone === "muted" ? "eb-muted" : "";
  return (
    <div className="rounded-md border border-[var(--eb-border)] bg-[rgba(7,11,16,0.3)] px-3 py-2">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate">{label}</dt>
      <dd className={`mt-1 text-sm font-medium ${toneClass} ${className}`}>{value}</dd>
    </div>
  );
}
