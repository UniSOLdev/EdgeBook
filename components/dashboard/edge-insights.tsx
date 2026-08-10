import type { DashboardInsight } from "@/lib/dashboard/load";

export function EdgeInsightsPanel({ insights }: { insights: DashboardInsight[] }) {
  return (
    <section className="eb-panel rounded-xl p-4 sm:p-5">
      <h2 className="font-display text-xl font-semibold">Learning / edge insights</h2>
      <p className="mt-0.5 text-xs text-slate">
        Deterministic summaries from your journal and analytics. No AI predictions.
      </p>
      <ul className="mt-4 space-y-3">
        {insights.map((insight) => (
          <li
            key={insight.title}
            className="rounded-md border border-[var(--eb-border)] bg-[rgba(7,11,16,0.3)] px-3 py-3"
          >
            <p className="text-sm font-semibold text-ink">{insight.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate">{insight.detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
