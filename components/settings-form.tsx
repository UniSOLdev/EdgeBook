"use client";

import { useState, useTransition } from "react";
import { updateRiskSettingsAction } from "@/lib/actions/settings";

export function SettingsForm({
  settings,
}: {
  settings: {
    preferredCurrency: string;
    defaultRiskPct: number;
    hardMaxRiskPct: number;
    maxLeverage: number;
    dailyLossLimitPct: number;
    warnBelowRr: number;
    accountBalance: number;
  };
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="eb-panel grid gap-3 rounded-xl p-4 sm:grid-cols-2"
      action={(fd) => {
        start(async () => {
          setMsg(null);
          const res = await updateRiskSettingsAction(fd);
          if (res && "error" in res) setMsg(res.error ?? "Error");
          else setMsg("Settings saved.");
        });
      }}
    >
      <label className="text-sm">
        <span className="font-semibold">Currency</span>
        <input
          name="preferredCurrency"
          defaultValue={settings.preferredCurrency}
          className="eb-input mt-1"
        />
      </label>
      <label className="text-sm">
        <span className="font-semibold">Account balance</span>
        <input
          name="accountBalance"
          defaultValue={settings.accountBalance}
          className="eb-input mt-1"
        />
      </label>
      <label className="text-sm">
        <span className="font-semibold">Default risk %</span>
        <input
          name="defaultRiskPct"
          type="number"
          step="0.1"
          defaultValue={settings.defaultRiskPct}
          className="eb-input mt-1"
        />
        <span className="text-xs text-slate">Warn when a plan exceeds this.</span>
      </label>
      <label className="text-sm">
        <span className="font-semibold">Hard max risk %</span>
        <input
          name="hardMaxRiskPct"
          type="number"
          step="0.1"
          defaultValue={settings.hardMaxRiskPct}
          className="eb-input mt-1"
        />
        <span className="text-xs text-slate">Block plans above this.</span>
      </label>
      <label className="text-sm">
        <span className="font-semibold">Max leverage</span>
        <input
          name="maxLeverage"
          type="number"
          step="0.1"
          defaultValue={settings.maxLeverage}
          className="eb-input mt-1"
        />
      </label>
      <label className="text-sm">
        <span className="font-semibold">Daily loss limit %</span>
        <input
          name="dailyLossLimitPct"
          type="number"
          step="0.1"
          defaultValue={settings.dailyLossLimitPct}
          className="eb-input mt-1"
        />
      </label>
      <label className="text-sm sm:col-span-2">
        <span className="font-semibold">Warn below R:R</span>
        <input
          name="warnBelowRr"
          type="number"
          step="0.1"
          defaultValue={settings.warnBelowRr}
          className="eb-input mt-1"
        />
      </label>
      {msg ? <p className="text-sm text-sea sm:col-span-2">{msg}</p> : null}
      <button disabled={pending} className="eb-btn-primary sm:col-span-2 disabled:opacity-60">
        {pending ? "Saving…" : "Save settings"}
      </button>
    </form>
  );
}
