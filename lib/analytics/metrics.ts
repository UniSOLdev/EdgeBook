import { D, Decimal } from "@/lib/risk/decimal";
import { maxDrawdown } from "@/lib/risk/calculate";

export interface ClosedTradeStat {
  pnl: string | number;
  rMultiple?: string | number | null;
  assetClass?: string | null;
  setup?: string | null;
  timeframe?: string | null;
  leverage?: string | number | null;
  plannedRisk?: string | number | null;
  actualRisk?: string | number | null;
  rulesFollowed?: boolean | null;
  mistake?: string | null;
  strategyName?: string | null;
  symbol?: string | null;
  side?: string | null;
  automated?: boolean | null;
}

export interface AnalyticsSummary {
  totalTrades: number;
  winRate: string | null;
  averageWin: string | null;
  averageLoss: string | null;
  profitFactor: string | null;
  averageRMultiple: string | null;
  expectancy: string | null;
  maxDrawdown: string;
  ruleFollowingPct: string | null;
  smallSample: boolean;
  byAsset: Record<string, { count: number; pnl: string }>;
  bySetup: Record<string, { count: number; pnl: string }>;
  byTimeframe: Record<string, { count: number; pnl: string }>;
  byLeverageRange: Record<string, { count: number; pnl: string }>;
  byStrategy: Record<string, { count: number; pnl: string }>;
  bySymbol: Record<string, { count: number; pnl: string }>;
  bySide: Record<string, { count: number; pnl: string }>;
  automatedCount: number;
  blockedSignals: number;
  commonMistakes: Array<{ mistake: string; count: number }>;
  caveat: string | null;
}

function leverageBucket(lev: string | number | null | undefined): string {
  if (lev == null || lev === "") return "unspecified";
  const v = D(lev);
  if (v.lte(1)) return "1x";
  if (v.lte(5)) return "1–5x";
  if (v.lte(10)) return "5–10x";
  if (v.lte(25)) return "10–25x";
  return "25x+";
}

function bump(
  map: Record<string, { count: number; pnl: Decimal }>,
  key: string,
  pnl: Decimal,
) {
  const cur = map[key] ?? { count: 0, pnl: D(0) };
  cur.count += 1;
  cur.pnl = cur.pnl.plus(pnl);
  map[key] = cur;
}

function freeze(map: Record<string, { count: number; pnl: Decimal }>) {
  const out: Record<string, { count: number; pnl: string }> = {};
  for (const [k, v] of Object.entries(map)) {
    out[k] = { count: v.count, pnl: v.pnl.toFixed(8) };
  }
  return out;
}

export function summarizeTrades(trades: ClosedTradeStat[]): AnalyticsSummary {
  const n = trades.length;
  const smallSample = n < 30;
  const wins = trades.filter((t) => D(t.pnl).gt(0));
  const losses = trades.filter((t) => D(t.pnl).lt(0));

  const grossWin = wins.reduce((a, t) => a.plus(D(t.pnl)), D(0));
  const grossLoss = losses.reduce((a, t) => a.plus(D(t.pnl).abs()), D(0));

  const averageWin = wins.length ? grossWin.div(wins.length).toFixed(8) : null;
  const averageLoss = losses.length
    ? grossLoss.div(losses.length).toFixed(8)
    : null;
  const winRate = n ? D(wins.length).div(n).mul(100).toFixed(4) : null;
  const profitFactor =
    grossLoss.gt(0) ? grossWin.div(grossLoss).toFixed(6) : wins.length ? null : null;
  // If no losses but wins exist, PF is undefined — show null with UI N/A

  const rVals = trades
    .map((t) => t.rMultiple)
    .filter((r): r is string | number => r != null && r !== "");
  const averageRMultiple = rVals.length
    ? rVals
        .reduce((a, r) => a.plus(D(r)), D(0))
        .div(rVals.length)
        .toFixed(6)
    : null;

  let expectancy: string | null = null;
  if (n && averageWin && averageLoss && winRate) {
    const wr = D(winRate).div(100);
    const lr = D(1).minus(wr);
    expectancy = wr
      .mul(D(averageWin))
      .minus(lr.mul(D(averageLoss)))
      .toFixed(8);
  }

  // Equity curve from cumulative pnl starting at 0
  let equity = D(0);
  const curve: string[] = ["0"];
  for (const t of trades) {
    equity = equity.plus(D(t.pnl));
    curve.push(equity.toFixed(8));
  }

  const answered = trades.filter((t) => t.rulesFollowed != null);
  const followed = answered.filter((t) => t.rulesFollowed === true);
  const ruleFollowingPct = answered.length
    ? D(followed.length).div(answered.length).mul(100).toFixed(4)
    : null;

  const byAssetD: Record<string, { count: number; pnl: Decimal }> = {};
  const bySetupD: Record<string, { count: number; pnl: Decimal }> = {};
  const byTfD: Record<string, { count: number; pnl: Decimal }> = {};
  const byLevD: Record<string, { count: number; pnl: Decimal }> = {};
  const byStrategyD: Record<string, { count: number; pnl: Decimal }> = {};
  const bySymbolD: Record<string, { count: number; pnl: Decimal }> = {};
  const bySideD: Record<string, { count: number; pnl: Decimal }> = {};
  const mistakes = new Map<string, number>();
  let automatedCount = 0;

  for (const t of trades) {
    const pnl = D(t.pnl);
    bump(byAssetD, t.assetClass || "unknown", pnl);
    bump(bySetupD, t.setup || "unspecified", pnl);
    bump(byTfD, t.timeframe || "unspecified", pnl);
    bump(byLevD, leverageBucket(t.leverage), pnl);
    bump(byStrategyD, t.strategyName || "manual", pnl);
    bump(bySymbolD, t.symbol || "unknown", pnl);
    bump(bySideD, t.side || "unspecified", pnl);
    if (t.automated) automatedCount += 1;
    if (t.mistake && t.mistake.trim()) {
      const key = t.mistake.trim();
      mistakes.set(key, (mistakes.get(key) ?? 0) + 1);
    }
  }

  const commonMistakes = [...mistakes.entries()]
    .map(([mistake, count]) => ({ mistake, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    totalTrades: n,
    winRate,
    averageWin,
    averageLoss,
    profitFactor: grossLoss.gt(0) ? profitFactor : null,
    averageRMultiple,
    expectancy,
    maxDrawdown: maxDrawdown(curve),
    ruleFollowingPct,
    smallSample,
    byAsset: freeze(byAssetD),
    bySetup: freeze(bySetupD),
    byTimeframe: freeze(byTfD),
    byLeverageRange: freeze(byLevD),
    byStrategy: freeze(byStrategyD),
    bySymbol: freeze(bySymbolD),
    bySide: freeze(bySideD),
    automatedCount,
    blockedSignals: 0,
    commonMistakes,
    caveat: smallSample
      ? "Small sample — treat statistics cautiously. Patterns may not be meaningful yet."
      : null,
  };
}

/** Overlay blocked/skipped automation signal counts without inflating win rate. */
export function withAutomationSignalStats(
  summary: AnalyticsSummary,
  blockedSignals: number,
): AnalyticsSummary {
  return { ...summary, blockedSignals };
}
