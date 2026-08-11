import type { DecisionStatus, TradeStatus } from "@/lib/types";

const decisionStyles: Record<DecisionStatus, string> = {
  ready: "bg-ok/15 text-ok border-ok/30",
  aggressive: "bg-warn/15 text-warn border-warn/30",
  wait: "bg-sand/15 text-sand border-sand/30",
  blocked: "bg-danger/15 text-danger border-danger/30",
};

const tradeStyles: Record<TradeStatus, string> = {
  planned: "bg-mist text-slate",
  open: "bg-sea/15 text-sea",
  closed: "bg-mist text-ink",
  skipped: "bg-mist text-slate",
  paper: "bg-sand/20 text-sand",
};

export function DecisionBadge({ status }: { status: DecisionStatus }) {
  return (
    <span
      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${decisionStyles[status]}`}
    >
      {status}
    </span>
  );
}

export function TradeStatusBadge({ status }: { status: TradeStatus }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${tradeStyles[status]}`}
    >
      {status}
    </span>
  );
}
