"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createStrategyAction, updateStrategyAction } from "@/lib/actions/strategies";

type LevelDraft = {
  levelType: "SUPPORT" | "RESISTANCE";
  price: string;
  tolerancePct: string;
  label: string;
  enabled: boolean;
};

const emptyLevel = (type: "SUPPORT" | "RESISTANCE", price = ""): LevelDraft => ({
  levelType: type,
  price,
  tolerancePct: "0.10",
  label: "",
  enabled: true,
});

export function StrategyForm({
  mode,
  initial,
}: {
  mode: "create" | "edit";
  initial?: {
    id: string;
    name: string;
    symbol: string;
    timeframe: string;
    allowedDirection: string;
    executionMode: string;
    leverage: string;
    accountRiskPercent: string;
    enabled: boolean;
    levels: LevelDraft[];
  };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(initial?.name ?? "ETH levels");
  const [symbol, setSymbol] = useState(initial?.symbol ?? "ETH-USDT");
  const [timeframe, setTimeframe] = useState(initial?.timeframe ?? "3m");
  const [direction, setDirection] = useState(initial?.allowedDirection ?? "BOTH");
  const [executionMode, setExecutionMode] = useState(initial?.executionMode ?? "DRY_RUN");
  const [leverage, setLeverage] = useState(initial?.leverage ?? "5");
  const [risk, setRisk] = useState(initial?.accountRiskPercent ?? "1");
  const [enabled, setEnabled] = useState(initial?.enabled ?? false);
  const [levels, setLevels] = useState<LevelDraft[]>(
    initial?.levels?.length
      ? initial.levels
      : [emptyLevel("SUPPORT", "1868"), emptyLevel("RESISTANCE", "1880")],
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const payload = {
        name,
        symbol,
        timeframe,
        allowedDirection: direction,
        executionMode,
        leverage,
        accountRiskPercent: risk,
        enabled,
        levels: levels.map((l) => ({
          levelType: l.levelType,
          price: l.price,
          tolerancePct: l.tolerancePct,
          timeframe,
          label: l.label || null,
          enabled: l.enabled,
        })),
      };
      if (mode === "create") {
        const res = await createStrategyAction(payload);
        if ("error" in res && res.error) {
          setError(res.error);
          return;
        }
        if ("id" in res && res.id) router.push(`/strategies/${res.id}`);
      } else if (initial?.id) {
        const res = await updateStrategyAction({ id: initial.id, ...payload });
        if ("error" in res && res.error) {
          setError(res.error);
          return;
        }
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={submit} className="eb-panel space-y-5 rounded-xl p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-slate">Name</span>
          <input
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate">Symbol</span>
          <input
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate">Timeframe</span>
          <select
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
          >
            {["1m", "3m", "5m", "15m", "1H", "4H"].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-slate">Direction</span>
          <select
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
          >
            <option value="BOTH">Both</option>
            <option value="LONG">Long only</option>
            <option value="SHORT">Short only</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-slate">Execution mode</span>
          <select
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={executionMode}
            onChange={(e) => setExecutionMode(e.target.value)}
          >
            <option value="DRY_RUN">Dry run (signals only)</option>
            <option value="PAPER">Paper (EdgeBook simulation)</option>
            <option value="BLOFIN_DEMO">BloFin Demo</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-slate">Account risk %</span>
          <input
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate">Leverage</span>
          <input
            className="mt-1 w-full rounded-md border border-ink/15 bg-white/80 px-3 py-2"
            value={leverage}
            onChange={(e) => setLeverage(e.target.value)}
            required
          />
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          <span>Enabled for worker monitoring</span>
        </label>
      </div>

      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Levels</h2>
          <button
            type="button"
            className="text-sm font-semibold text-sea"
            onClick={() => setLevels((prev) => [...prev, emptyLevel("SUPPORT")])}
          >
            Add level
          </button>
        </div>
        <ul className="mt-3 space-y-3">
          {levels.map((level, idx) => (
            <li key={idx} className="grid gap-2 rounded-md border border-ink/10 bg-white/50 p-3 sm:grid-cols-5">
              <select
                className="rounded-md border border-ink/15 px-2 py-1.5 text-sm"
                value={level.levelType}
                onChange={(e) => {
                  const v = e.target.value as "SUPPORT" | "RESISTANCE";
                  setLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, levelType: v } : l)));
                }}
              >
                <option value="SUPPORT">Support</option>
                <option value="RESISTANCE">Resistance</option>
              </select>
              <input
                className="rounded-md border border-ink/15 px-2 py-1.5 text-sm"
                placeholder="Price"
                value={level.price}
                onChange={(e) =>
                  setLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, price: e.target.value } : l)))
                }
                required
              />
              <input
                className="rounded-md border border-ink/15 px-2 py-1.5 text-sm"
                placeholder="Tolerance %"
                value={level.tolerancePct}
                onChange={(e) =>
                  setLevels((prev) =>
                    prev.map((l, i) => (i === idx ? { ...l, tolerancePct: e.target.value } : l)),
                  )
                }
              />
              <input
                className="rounded-md border border-ink/15 px-2 py-1.5 text-sm"
                placeholder="Label"
                value={level.label}
                onChange={(e) =>
                  setLevels((prev) => prev.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l)))
                }
              />
              <button
                type="button"
                className="text-left text-sm text-danger sm:text-center"
                onClick={() => setLevels((prev) => prev.filter((_, i) => i !== idx))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate">
          Touch alone never enters. The engine waits for break/rejection, retest, and confirmation.
        </p>
      </section>

      {error ? <p className="text-sm text-danger">{error}</p> : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sea px-4 py-2 text-sm font-bold text-foam disabled:opacity-60"
      >
        {pending ? "Saving…" : mode === "create" ? "Create strategy" : "Save changes"}
      </button>
    </form>
  );
}
