import type { DecisionStatus, TradeStatus } from "@/lib/types";

const decisionStyles: Record<DecisionStatus, string> = {
  ready: "bg-ok/10 text-ok border-ok/20",
  aggressive: "bg-warn/10 text-warn border-warn/30",
  wait: "bg-sand/20 text-ink border-sand/40",
  blocked: "bg-danger/10 text-danger border-danger/25",
};

const tradeStyles: Record<TradeStatus, string> = {
  planned: "bg-mist text-slate",
  open: "bg-sea/10 text-sea-deep",
  closed: "bg-ink/5 text-ink",
  skipped: "bg-mist text-slate",
  paper: "bg-sand/25 text-ink",
};

export function DecisionBadge({ status }: { status: DecisionStatus }) {
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${decisionStyles[status]}`}>
      {status}
    </span>
  );
}

export function TradeStatusBadge({ status }: { status: TradeStatus }) {
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${tradeStyles[status]}`}>
      {status}
    </span>
  );
}
