"use client";

import { useState, useTransition } from "react";
import { completeOnboardingAction } from "@/lib/actions/onboarding";

const STEPS = ["Identity", "Capital", "Risk limits", "Acknowledgement"] as const;

export function OnboardingForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);

  function validateStep(form: HTMLFormElement, current: number): string | null {
    const fd = new FormData(form);
    if (current === 0 && !String(fd.get("displayName") ?? "").trim()) {
      return "Enter a display name to continue.";
    }
    if (current === 1 && !String(fd.get("accountBalance") ?? "").trim()) {
      return "Enter account equity to continue.";
    }
    if (current === 2) {
      const def = Number(fd.get("defaultRiskPct"));
      const hard = Number(fd.get("hardMaxRiskPct"));
      if (!(def > 0) || !(hard > 0)) return "Risk percentages must be greater than zero.";
      if (def > hard) return "Default risk must be ≤ hard maximum risk.";
    }
    return null;
  }

  return (
    <form
      className="eb-panel flex flex-col gap-5 rounded-xl p-5 sm:p-6"
      action={(fd) => {
        start(async () => {
          setError(null);
          const res = await completeOnboardingAction(fd);
          if (res?.error) setError(res.error);
        });
      }}
    >
      <ol className="grid grid-cols-4 gap-2 text-[10px] font-semibold uppercase tracking-wide">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`rounded-md border px-2 py-1.5 text-center ${
              i === step
                ? "border-sea/50 bg-sea/15 text-sea"
                : i < step
                  ? "border-[var(--eb-border)] text-ink"
                  : "border-[var(--eb-border)] text-slate"
            }`}
          >
            {label}
          </li>
        ))}
      </ol>

      {/* All fields remain mounted so submit always includes full FormData */}
      <div className={step === 0 ? "space-y-4" : "hidden"}>
        <label className="block text-sm">
          <span className="font-semibold">Display name</span>
          <input name="displayName" required className="eb-input mt-1" placeholder="How you’ll appear" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Experience level</span>
          <select name="experienceLevel" className="eb-input mt-1" defaultValue="beginner">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </label>
      </div>

      <div className={step === 1 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <label className="block text-sm">
          <span className="font-semibold">Preferred currency</span>
          <select name="preferredCurrency" className="eb-input mt-1" defaultValue="USD">
            <option value="USD">USD</option>
            <option value="USDT">USDT</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Account / equity</span>
          <input
            name="accountBalance"
            required
            inputMode="decimal"
            placeholder="400"
            className="eb-input mt-1"
          />
          <span className="mt-1 block text-xs text-slate">
            Starting equity for risk math (paper/demo planning).
          </span>
        </label>
      </div>

      <div className={step === 2 ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
        <label className="block text-sm">
          <span className="font-semibold">Default risk %</span>
          <input name="defaultRiskPct" type="number" step="0.1" defaultValue={1} className="eb-input mt-1" />
          <span className="mt-1 block text-xs text-slate">Typical risk per planned trade.</span>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Hard max risk %</span>
          <input name="hardMaxRiskPct" type="number" step="0.1" defaultValue={2} className="eb-input mt-1" />
          <span className="mt-1 block text-xs text-slate">Plans above this are blocked.</span>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Max leverage</span>
          <input name="maxLeverage" type="number" step="0.1" defaultValue={10} className="eb-input mt-1" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Daily loss limit %</span>
          <input name="dailyLossLimitPct" type="number" step="0.1" defaultValue={3} className="eb-input mt-1" />
        </label>
      </div>

      <div className={step === 3 ? "space-y-4" : "hidden"}>
        <div className="rounded-md border border-[var(--eb-border)] bg-[rgba(7,11,16,0.35)] p-4 text-sm leading-relaxed text-slate">
          EdgeBook is for education and personal process control. It does not provide personalized
          investment advice or guarantee profits. Automation supports dry-run, paper simulation, and
          BloFin Demo only — live-money trading is not available.
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input name="disclosureAccepted" type="checkbox" required className="mt-1" />
          <span>I acknowledge educational use and accept these limits.</span>
        </label>
      </div>

      {error ? (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-between gap-2">
        <button
          type="button"
          className="eb-btn-ghost"
          disabled={step === 0 || pending}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Back
        </button>
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            className="eb-btn-primary"
            onClick={(e) => {
              const form = (e.target as HTMLElement).closest("form");
              if (!form) return;
              const msg = validateStep(form, step);
              if (msg) {
                setError(msg);
                return;
              }
              setError(null);
              setStep((s) => s + 1);
            }}
          >
            Continue
          </button>
        ) : (
          <button type="submit" disabled={pending} className="eb-btn-primary disabled:opacity-60">
            {pending ? "Saving…" : "Save and open dashboard"}
          </button>
        )}
      </div>
    </form>
  );
}
