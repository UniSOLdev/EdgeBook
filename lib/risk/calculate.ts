import type { MarginMode, TradeSide } from "@/lib/types";
import { D, Decimal, isPositive } from "@/lib/risk/decimal";

export interface TradeTargetInput {
  price: string | number;
  sizePct?: string | number;
}

export interface TradeCalcInput {
  side: TradeSide;
  entryPrice: string | number;
  stopLossPrice: string | number | null | undefined;
  targets?: TradeTargetInput[];
  accountBalance: string | number;
  availableBalance?: string | number | null;
  quantity?: string | number | null;
  notional?: string | number | null;
  marginAmount?: string | number | null;
  leverage?: string | number | null;
  fees?: string | number | null;
  funding?: string | number | null;
  marginMode?: MarginMode;
  /** When true, size position from account risk % and stop distance */
  sizeFromRiskPct?: string | number | null;
}

export interface TargetResult {
  price: string;
  sizePct: string;
  quantity: string;
  profit: string;
  rewardToRisk: string | null;
}

export interface TradeCalcResult {
  ok: true;
  side: TradeSide;
  entryPrice: string;
  stopLossPrice: string | null;
  stopDistance: string | null;
  quantity: string;
  notional: string;
  marginAmount: string | null;
  leverageInput: string | null;
  effectiveLeverage: string | null;
  accountBalance: string;
  availableBalance: string;
  fees: string;
  funding: string;
  maxLossAtStop: string | null;
  maxLossAtStopWithFees: string | null;
  accountRiskPct: string | null;
  targets: TargetResult[];
  primaryReward: string | null;
  riskRewardRatio: string | null;
  breakEvenPrice: string | null;
  liquidationEstimate: string | null;
  liquidationIsApproximate: boolean;
  returnOnMarginPct: string | null;
  returnOnAccountPct: string | null;
  warnings: string[];
}

export interface TradeCalcError {
  ok: false;
  error: string;
}

const MAX = D("1e12");

function assertBound(name: string, d: Decimal) {
  if (!d.isFinite()) throw new Error(`${name} must be finite`);
  if (d.lte(0)) throw new Error(`${name} must be greater than zero`);
  if (d.gt(MAX)) throw new Error(`${name} exceeds maximum allowed value`);
}

function stopDistance(side: TradeSide, entry: Decimal, stop: Decimal): Decimal {
  if (side === "long") {
    const d = entry.minus(stop);
    if (!d.gt(0)) throw new Error("Long stop-loss must be below entry");
    return d;
  }
  const d = stop.minus(entry);
  if (!d.gt(0)) throw new Error("Short stop-loss must be above entry");
  return d;
}

function resolveQuantityAndNotional(input: TradeCalcInput, entry: Decimal): {
  quantity: Decimal;
  notional: Decimal;
  margin: Decimal | null;
  leverage: Decimal | null;
  warnings: string[];
} {
  const warnings: string[] = [];
  const fees = input.fees != null && input.fees !== "" ? D(input.fees) : D(0);
  if (fees.lt(0)) throw new Error("Fees cannot be negative");

  let leverage =
    input.leverage != null && input.leverage !== "" ? D(input.leverage) : null;
  let margin =
    input.marginAmount != null && input.marginAmount !== ""
      ? D(input.marginAmount)
      : null;
  let notional =
    input.notional != null && input.notional !== "" ? D(input.notional) : null;
  let quantity =
    input.quantity != null && input.quantity !== "" ? D(input.quantity) : null;

  if (leverage) {
    if (leverage.lt(1)) throw new Error("Leverage must be at least 1");
    if (leverage.gt(125)) throw new Error("Leverage exceeds hard ceiling of 125");
  }
  if (margin) assertBound("Margin", margin);
  if (notional) assertBound("Notional", notional);
  if (quantity) assertBound("Quantity", quantity);

  // Size from risk % takes precedence when stop exists
  if (
    input.sizeFromRiskPct != null &&
    input.sizeFromRiskPct !== "" &&
    input.stopLossPrice != null &&
    input.stopLossPrice !== ""
  ) {
    const riskPct = D(input.sizeFromRiskPct);
    if (!riskPct.gt(0) || riskPct.gt(100)) {
      throw new Error("Risk percent must be between 0 and 100");
    }
    const balance = D(input.accountBalance);
    assertBound("Account balance", balance);
    const stop = D(input.stopLossPrice);
    assertBound("Stop-loss", stop);
    const dist = stopDistance(input.side, entry, stop);
    const lossBudget = balance.mul(riskPct).div(100);
    quantity = lossBudget.div(dist);
    notional = quantity.mul(entry);
    if (leverage && leverage.gt(0)) {
      margin = notional.div(leverage);
    } else if (margin) {
      leverage = notional.div(margin);
    }
    return { quantity, notional, margin, leverage, warnings };
  }

  // Prefer margin + leverage → notional (explicit product requirement)
  if (margin && leverage) {
    notional = margin.mul(leverage);
    quantity = notional.div(entry);
    return { quantity, notional, margin, leverage, warnings };
  }

  if (notional && leverage) {
    margin = notional.div(leverage);
    quantity = notional.div(entry);
    warnings.push("Notional and leverage provided; margin derived as notional ÷ leverage.");
    return { quantity, notional, margin, leverage, warnings };
  }

  if (quantity) {
    notional = quantity.mul(entry);
    if (margin && margin.gt(0)) {
      leverage = notional.div(margin);
    } else if (leverage && leverage.gt(0)) {
      margin = notional.div(leverage);
    }
    return { quantity, notional, margin, leverage, warnings };
  }

  if (notional) {
    quantity = notional.div(entry);
    if (margin && margin.gt(0)) leverage = notional.div(margin);
    else if (leverage && leverage.gt(0)) margin = notional.div(leverage);
    return { quantity, notional, margin, leverage, warnings };
  }

  if (margin) {
    // margin alone without leverage — treat as 1x cash/spot style
    leverage = D(1);
    notional = margin;
    quantity = notional.div(entry);
    warnings.push("Margin provided without leverage; treating exposure as 1× margin.");
    return { quantity, notional, margin, leverage, warnings };
  }

  throw new Error(
    "Provide margin+leverage, quantity, notional, or risk% sizing inputs",
  );
}

export function calculateTrade(input: TradeCalcInput): TradeCalcResult | TradeCalcError {
  try {
    const entry = D(input.entryPrice);
    assertBound("Entry price", entry);
    const balance = D(input.accountBalance);
    assertBound("Account balance", balance);
    const available =
      input.availableBalance != null && input.availableBalance !== ""
        ? D(input.availableBalance)
        : balance;
    if (!available.isFinite() || available.lt(0)) {
      throw new Error("Available balance must be finite and ≥ 0");
    }

    const fees =
      input.fees != null && input.fees !== "" ? D(input.fees) : D(0);
    if (fees.lt(0)) throw new Error("Fees cannot be negative");
    const funding =
      input.funding != null && input.funding !== "" ? D(input.funding) : D(0);
    if (!funding.isFinite()) throw new Error("Funding must be finite");

    const resolved = resolveQuantityAndNotional(input, entry);
    const { quantity, notional, margin, leverage, warnings } = resolved;

    let stop: Decimal | null = null;
    let dist: Decimal | null = null;
    let maxLoss: Decimal | null = null;
    let maxLossFees: Decimal | null = null;
    let accountRiskPct: Decimal | null = null;

    if (input.stopLossPrice != null && input.stopLossPrice !== "") {
      stop = D(input.stopLossPrice);
      assertBound("Stop-loss", stop);
      dist = stopDistance(input.side, entry, stop);
      maxLoss = quantity.mul(dist);
      maxLossFees = maxLoss.plus(fees);
      accountRiskPct = maxLossFees.div(balance).mul(100);
    }

    const targetsIn = input.targets ?? [];
    const targets: TargetResult[] = [];
    let primaryReward: Decimal | null = null;

    for (const t of targetsIn) {
      const price = D(t.price);
      assertBound("Target price", price);
      const sizePct = t.sizePct != null && t.sizePct !== "" ? D(t.sizePct) : D(100);
      if (sizePct.lte(0) || sizePct.gt(100)) {
        throw new Error("Target size percent must be in (0, 100]");
      }
      const q = quantity.mul(sizePct).div(100);
      const move =
        input.side === "long" ? price.minus(entry) : entry.minus(price);
      if (!move.gt(0)) {
        throw new Error("Target must be in profitable direction for the side");
      }
      const profit = q.mul(move).minus(fees.mul(sizePct).div(100));
      const rr =
        maxLossFees && maxLossFees.gt(0)
          ? profit.div(maxLossFees)
          : null;
      if (primaryReward == null) primaryReward = profit;
      else primaryReward = primaryReward.plus(profit);
      targets.push({
        price: price.toFixed(),
        sizePct: sizePct.toFixed(4),
        quantity: q.toFixed(12),
        profit: profit.toFixed(8),
        rewardToRisk: rr ? rr.toFixed(6) : null,
      });
    }

    // If multiple targets with size pct summing, primaryReward already summed.
    // For RR use primary target only when single; else total reward / risk
    let riskRewardRatio: string | null = null;
    if (maxLossFees && maxLossFees.gt(0) && primaryReward) {
      // Recalculate total reward across targets without double-counting fees oddly:
      const totalReward = targets.reduce(
        (acc, t) => acc.plus(D(t.profit)),
        D(0),
      );
      riskRewardRatio = totalReward.div(maxLossFees).toFixed(6);
      primaryReward = totalReward;
    }

    let breakEven: Decimal | null = null;
    if (quantity.gt(0) && fees.gte(0)) {
      const perUnit = fees.div(quantity);
      breakEven =
        input.side === "long" ? entry.plus(perUnit) : entry.minus(perUnit);
    }

    let liquidationEstimate: string | null = null;
    const liquidationIsApproximate = true;
    const effLev =
      margin && margin.gt(0) ? notional.div(margin) : leverage;
    if (effLev && effLev.gte(1) && input.marginMode !== "none") {
      // Generic isolated estimate — NOT exchange-exact
      if (input.side === "long") {
        liquidationEstimate = entry.mul(D(1).minus(D(1).div(effLev))).toFixed(8);
      } else {
        liquidationEstimate = entry.mul(D(1).plus(D(1).div(effLev))).toFixed(8);
      }
      warnings.push(
        "Liquidation price is an approximate isolated-margin estimate — not exchange-exact.",
      );
    }

    let returnOnMarginPct: string | null = null;
    let returnOnAccountPct: string | null = null;
    if (primaryReward) {
      if (margin && margin.gt(0)) {
        returnOnMarginPct = primaryReward.div(margin).mul(100).toFixed(6);
      }
      returnOnAccountPct = primaryReward.div(balance).mul(100).toFixed(6);
    }

    return {
      ok: true,
      side: input.side,
      entryPrice: entry.toFixed(),
      stopLossPrice: stop ? stop.toFixed() : null,
      stopDistance: dist ? dist.toFixed() : null,
      quantity: quantity.toFixed(12),
      notional: notional.toFixed(8),
      marginAmount: margin ? margin.toFixed(8) : null,
      leverageInput: leverage ? leverage.toFixed(8) : null,
      effectiveLeverage: effLev ? effLev.toFixed(8) : null,
      accountBalance: balance.toFixed(8),
      availableBalance: available.toFixed(8),
      fees: fees.toFixed(8),
      funding: funding.toFixed(8),
      maxLossAtStop: maxLoss ? maxLoss.toFixed(8) : null,
      maxLossAtStopWithFees: maxLossFees ? maxLossFees.toFixed(8) : null,
      accountRiskPct: accountRiskPct ? accountRiskPct.toFixed(6) : null,
      targets,
      primaryReward: primaryReward ? primaryReward.toFixed(8) : null,
      riskRewardRatio,
      breakEvenPrice: breakEven ? breakEven.toFixed(8) : null,
      liquidationEstimate,
      liquidationIsApproximate,
      returnOnMarginPct,
      returnOnAccountPct,
      warnings,
    };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Calculation failed",
    };
  }
}

export function rMultiple(
  realizedPnl: string | number,
  plannedRiskDollars: string | number,
): string | null {
  const risk = D(plannedRiskDollars);
  if (!risk.gt(0)) return null;
  return D(realizedPnl).div(risk).toFixed(6);
}

export function maxDrawdown(equityCurve: Array<string | number>): string {
  if (equityCurve.length === 0) return "0";
  let peak = D(equityCurve[0]!);
  let maxDd = D(0);
  for (const p of equityCurve) {
    const v = D(p);
    if (v.gt(peak)) peak = v;
    const dd = peak.minus(v);
    if (dd.gt(maxDd)) maxDd = dd;
  }
  return maxDd.toFixed(8);
}

export { isPositive };
