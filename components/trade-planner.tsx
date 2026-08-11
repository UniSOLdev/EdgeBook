"use client";

import { useMemo, useState, useTransition } from "react";
import { evaluateTradeDecision } from "@/lib/decision/engine";
import { saveTradePlanAction } from "@/lib/actions/trades";
import { DecisionBadge } from "@/components/status-badge";
import type { DecisionStatus } from "@/lib/types";

type Settings = {
  defaultRiskPct: number;
  hardMaxRiskPct: number;
  maxLeverage: number;
  dailyLossLimitPct: number;
  warnBelowRr: number;
};

export function TradePlanner({
  settings,
  accountBalance,
  accountId,
}: {
  settings: Settings;
  accountBalance: number;
  accountId?: string | null;
}) {
  const [symbol, setSymbol] = useState("EXAMPLE");
  const [assetClass, setAssetClass] = useState<"stock" | "crypto_spot" | "crypto_perp" | "options_placeholder">("crypto_perp");
  const [side, setSide] = useState<"long" | "short">("short");
  const [entry, setEntry] = useState("73.46");
  const [stop, setStop] = useState("74.60");
  const [target, setTarget] = useState("71.20");
  const [balance, setBalance] = useState(String(accountBalance || "294.54"));
  const [margin, setMargin] = useState("45");
  const [leverage, setLeverage] = useState("10");
  const [fees, setFees] = useState("0");
  const [funding, setFunding] = useState("0");
  const [thesis, setThesis] = useState("");
  const [invalidation, setInvalidation] = useState("");
  const [notes, setNotes] = useState("");
  const [timeframe, setTimeframe] = useState("4h");
  const [marginMode, setMarginMode] = useState<"isolated" | "cross" | "none">("isolated");
  const [isPaper, setIsPaper] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const decision = useMemo(() => {
    return evaluateTradeDecision({
      calcInput: {
        side,
        entryPrice: entry || 0,
        stopLossPrice: stop || null,
        targets: target ? [{ price: target, sizePct: 100 }] : [],
        accountBalance: balance || 0,
        marginAmount: margin || null,
        leverage: leverage || null,
        fees: fees || 0,
        funding: funding || 0,
        marginMode,
      },
      settings,
      thesis,
      invalidation,
      marginMode,
    });
  }, [side, entry, stop, target, balance, margin, leverage, fees, funding, marginMode, settings, thesis, invalidation]);

  const calc = decision.calc;
  const status = (decision.status || "wait") as DecisionStatus;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <form
        className="eb-panel space-y-3 rounded-xl p-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setMessage(null);
            const res = await saveTradePlanAction({
              symbol,
              assetClass,
              side,
              entryPrice: entry,
              stopLossPrice: stop || null,
              targets: target ? [{ price: target, sizePct: 100 }] : [],
              accountBalance: balance,
              marginAmount: margin,
              leverage,
              fees,
              funding,
              timeframe,
              thesis,
              invalidation,
              notes,
              marginMode,
              isPaper,
              status: isPaper ? "paper" : "planned",
              accountId: accountId ?? null,
            });
            if (res && "error" in res && res.error) setMessage(res.error);
            else if (res && "ok" in res) setMessage("Trade plan saved to journal.");
          });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm col-span-2 sm:col-span-1">
            <span className="font-semibold">Symbol</span>
            <input value={symbol} onChange={(e) => setSymbol(e.target.value)} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="font-semibold">Asset class</span>
            <select value={assetClass} onChange={(e) => setAssetClass(e.target.value as typeof assetClass)} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
              <option value="stock">Stocks</option>
              <option value="crypto_spot">Crypto spot</option>
              <option value="crypto_perp">Crypto perpetual</option>
              <option value="options_placeholder">Options (placeholder)</option>
            </select>
          </label>
        </div>
        {assetClass === "options_placeholder" ? (
          <p className="rounded-md bg-mist px-3 py-2 text-xs text-slate">
            Options mode is a planning placeholder only — no execution, pricing engine, or Greeks calculator in V1.
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            <span className="font-semibold">Side</span>
            <select value={side} onChange={(e) => setSide(e.target.value as "long" | "short")} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="font-semibold">Margin mode</span>
            <select value={marginMode} onChange={(e) => setMarginMode(e.target.value as typeof marginMode)} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2">
              <option value="isolated">Isolated</option>
              <option value="cross">Cross</option>
              <option value="none">None / cash</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Entry" value={entry} onChange={setEntry} />
          <Field label="Stop-loss" value={stop} onChange={setStop} />
          <Field label="Target" value={target} onChange={setTarget} />
          <Field label="Account balance" value={balance} onChange={setBalance} />
          <Field label="Margin" value={margin} onChange={setMargin} />
          <Field label="Leverage" value={leverage} onChange={setLeverage} />
          <Field label="Fees" value={fees} onChange={setFees} />
          <Field label="Est. funding" value={funding} onChange={setFunding} />
          <Field label="Timeframe" value={timeframe} onChange={setTimeframe} />
        </div>
        <label className="block text-sm">
          <span className="font-semibold">Setup thesis</span>
          <textarea value={thesis} onChange={(e) => setThesis(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Invalidation</span>
          <textarea value={invalidation} onChange={(e) => setInvalidation(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Notes</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isPaper} onChange={(e) => setIsPaper(e.target.checked)} />
          Save as paper / manual plan (no live execution)
        </label>
        {message ? <p className="text-sm text-sea-deep">{message}</p> : null}
        <button disabled={pending} className="w-full rounded-md bg-sea px-4 py-2.5 text-sm font-bold text-foam disabled:opacity-60">
          {pending ? "Saving…" : "Save plan"}
        </button>
      </form>

      <aside className="space-y-3">
        <div className="eb-panel rounded-xl p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Setup status</h2>
            <DecisionBadge status={status} />
          </div>
          <p className="mt-1 text-xs text-slate">Process evaluation only — not a market prediction.</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Metric label="Exposure (notional)" value={calc ? money(calc.notional) : "—"} />
            <Metric label="Margin" value={calc?.marginAmount ? money(calc.marginAmount) : "—"} />
            <Metric label="Risk at stop" value={calc?.maxLossAtStopWithFees ? money(calc.maxLossAtStopWithFees) : "—"} />
            <Metric label="Account risk" value={calc?.accountRiskPct ? `${Number(calc.accountRiskPct).toFixed(2)}%` : "—"} />
            <Metric label="Target reward" value={calc?.primaryReward ? money(calc.primaryReward) : "—"} />
            <Metric label="Reward : risk" value={calc?.riskRewardRatio ? Number(calc.riskRewardRatio).toFixed(2) : "—"} />
          </dl>
          {calc ? (
            <ul className="mt-4 space-y-1 text-xs text-slate">
              <li>Qty {Number(calc.quantity).toPrecision(6)} · Eff. lev {calc.effectiveLeverage ? `${Number(calc.effectiveLeverage).toFixed(2)}×` : "—"}</li>
              <li>ROM {calc.returnOnMarginPct ? `${Number(calc.returnOnMarginPct).toFixed(1)}%` : "—"} · ROA {calc.returnOnAccountPct ? `${Number(calc.returnOnAccountPct).toFixed(2)}%` : "—"}</li>
              {calc.liquidationEstimate ? (
                <li>
                  Approx. liquidation {Number(calc.liquidationEstimate).toPrecision(6)} (not exchange-exact)
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-danger">{decision.error}</p>
          )}
        </div>
        <div className="eb-panel rounded-xl p-4">
          <h3 className="font-semibold text-ink">Checklist</h3>
          <ul className="mt-3 space-y-3">
            {decision.findings.length === 0 ? (
              <li className="text-sm text-ok">No warnings — still verify thesis and fills yourself.</li>
            ) : (
              decision.findings.map((f) => (
                <li key={f.code} className="text-sm">
                  <p className="font-semibold text-ink">{f.title}</p>
                  <p className="text-slate">{f.explanation}</p>
                </li>
              ))
            )}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="text-sm">
      <span className="font-semibold">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-md border border-ink/15 px-3 py-2" />
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="eb-metric rounded-md bg-mist/70 px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wide text-slate">{label}</dt>
      <dd className="font-display text-lg font-semibold text-ink">{value}</dd>
    </div>
  );
}

function money(v: string) {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}
