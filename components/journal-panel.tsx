"use client";

import { useState, useTransition } from "react";
import { saveJournalEntryAction } from "@/lib/actions/trades";
import { ScreenshotUploader } from "@/components/screenshot-uploader";

type Plan = { id: string; symbol: string };

export function JournalPanel({ plans }: { plans: Plan[] }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [planId, setPlanId] = useState(plans[0]?.id ?? "");

  if (plans.length === 0) {
    return (
      <p className="text-sm text-slate">Save a trade plan first, then journal outcomes here.</p>
    );
  }

  return (
    <div className="space-y-4">
      <form
        className="eb-panel grid gap-3 rounded-xl p-4 md:grid-cols-2"
        action={(fd) => {
          start(async () => {
            setMessage(null);
            const res = await saveJournalEntryAction(fd);
            if (res && "error" in res) setMessage(res.error ?? "Error");
            else setMessage("Journal entry saved.");
          });
        }}
      >
        <label className="text-sm md:col-span-2">
          <span className="font-semibold">Trade plan</span>
          <select
            name="tradePlanId"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2"
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.symbol} ({p.id.slice(0, 8)})
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Status</span>
          <select name="status" defaultValue="closed" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
            <option value="planned">Planned</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="skipped">Skipped</option>
            <option value="paper">Paper</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Emotional state</span>
          <select name="emotionalState" defaultValue="calm" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
            <option value="calm">Calm</option>
            <option value="anxious">Anxious</option>
            <option value="euphoric">Euphoric</option>
            <option value="frustrated">Frustrated</option>
            <option value="revenge">Revenge</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Actual entry</span>
          <input name="actualEntry" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Actual exit</span>
          <input name="actualExit" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Fees total</span>
          <input name="feesTotal" defaultValue="0" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Funding total</span>
          <input name="fundingTotal" defaultValue="0" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Realized P&amp;L</span>
          <input name="realizedPnl" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Rules followed?</span>
          <select name="rulesFollowed" defaultValue="" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
            <option value="">Not sure</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </label>
        <label className="text-sm md:col-span-2">
          <span className="font-semibold">Mistakes</span>
          <textarea name="mistakes" rows={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm md:col-span-2">
          <span className="font-semibold">Lessons learned</span>
          <textarea name="lessons" rows={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        {message ? <p className="text-sm text-sea-deep md:col-span-2">{message}</p> : null}
        <button disabled={pending} className="rounded-md bg-sea px-4 py-2 text-sm font-bold text-foam md:col-span-2 disabled:opacity-60">
          {pending ? "Saving…" : "Save journal entry"}
        </button>
      </form>
      <ScreenshotUploader tradePlanId={planId} />
    </div>
  );
}
