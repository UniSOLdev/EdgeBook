"use client";

import { useState, useTransition } from "react";
import { completeOnboardingAction } from "@/lib/actions/onboarding";

export function OnboardingForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="eb-panel flex flex-col gap-4 rounded-xl p-5"
      action={(fd) => {
        start(async () => {
          setError(null);
          const res = await completeOnboardingAction(fd);
          if (res?.error) setError(res.error);
        });
      }}
    >
      <label className="text-sm">
        <span className="font-semibold">Display name</span>
        <input name="displayName" required className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
      </label>
      <label className="text-sm">
        <span className="font-semibold">Experience level</span>
        <select name="experienceLevel" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" defaultValue="beginner">
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="font-semibold">Currency</span>
          <input name="preferredCurrency" defaultValue="USD" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Account balance</span>
          <input name="accountBalance" required inputMode="decimal" placeholder="294.54" className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="font-semibold">Default risk %</span>
          <input name="defaultRiskPct" type="number" step="0.1" defaultValue={1} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
          <span className="mt-1 block text-xs text-slate">Typical starting point for position risk.</span>
        </label>
        <label className="text-sm">
          <span className="font-semibold">Hard max risk %</span>
          <input name="hardMaxRiskPct" type="number" step="0.1" defaultValue={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
          <span className="mt-1 block text-xs text-slate">Plans above this are blocked.</span>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-sm">
          <span className="font-semibold">Max leverage</span>
          <input name="maxLeverage" type="number" step="0.1" defaultValue={10} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="text-sm">
          <span className="font-semibold">Daily loss limit %</span>
          <input name="dailyLossLimitPct" type="number" step="0.1" defaultValue={3} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input name="disclosureAccepted" type="checkbox" required className="mt-1" />
        <span>
          I understand EdgeBook is for education and personal process control. It does not provide personalized investment advice, guarantee profits, or execute live trades in V1.
        </span>
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button disabled={pending} className="rounded-md bg-sea px-4 py-2.5 text-sm font-bold text-foam disabled:opacity-60">
        {pending ? "Saving…" : "Save and open dashboard"}
      </button>
    </form>
  );
}
