import { describe, expect, it } from "vitest";
import { calculateTrade, maxDrawdown, rMultiple } from "@/lib/risk/calculate";
import { D } from "@/lib/risk/decimal";

describe("worked example — short $294.54 account", () => {
  const result = calculateTrade({
    side: "short",
    entryPrice: "73.46",
    stopLossPrice: "74.60",
    targets: [{ price: "71.20", sizePct: 100 }],
    accountBalance: "294.54",
    marginAmount: "45",
    leverage: "10",
    fees: "0",
    marginMode: "isolated",
  });

  it("computes ~$450 notional from $45 margin at 10x (not confusing margin with notional)", () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(D(result.notional).toFixed(2)).toBe("450.00");
    expect(D(result.marginAmount!).toFixed(2)).toBe("45.00");
    expect(D(result.effectiveLeverage!).toFixed(0)).toBe("10");
  });

  it("sizes quantity from notional / entry", () => {
    if (!result.ok) return;
    const q = D(result.quantity);
    expect(q.toFixed(5)).toBe(D("450").div("73.46").toFixed(5));
  });

  it("calculates stop loss, account risk, target profit, R:R, ROM", () => {
    if (!result.ok) return;
    const q = D(result.quantity);
    const loss = q.mul(D("1.14"));
    expect(D(result.maxLossAtStop!).toFixed(3)).toBe(loss.toFixed(3));
    expect(D(result.accountRiskPct!).toFixed(2)).toBe(
      loss.div("294.54").mul(100).toFixed(2),
    );
    const profit = q.mul(D("2.26"));
    expect(D(result.primaryReward!).toFixed(3)).toBe(profit.toFixed(3));
    expect(D(result.riskRewardRatio!).toFixed(2)).toBe(
      profit.div(loss).toFixed(2),
    );
    expect(D(result.returnOnMarginPct!).toFixed(1)).toBe(
      profit.div("45").mul(100).toFixed(1),
    );
  });
});

describe("long / short P&L geometry", () => {
  it("long stop below entry; profit above", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 95,
      targets: [{ price: 110 }],
      accountBalance: 10000,
      quantity: 10,
      fees: 0,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.maxLossAtStop!).toFixed(2)).toBe("50.00");
    expect(D(r.primaryReward!).toFixed(2)).toBe("100.00");
    expect(D(r.riskRewardRatio!).toFixed(2)).toBe("2.00");
  });

  it("rejects long stop above entry", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 105,
      accountBalance: 1000,
      quantity: 1,
    });
    expect(r.ok).toBe(false);
  });

  it("short stop above entry", () => {
    const r = calculateTrade({
      side: "short",
      entryPrice: 100,
      stopLossPrice: 105,
      targets: [{ price: 90 }],
      accountBalance: 1000,
      quantity: 2,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.maxLossAtStop!).toFixed(2)).toBe("10.00");
    expect(D(r.primaryReward!).toFixed(2)).toBe("20.00");
  });
});

describe("leverage, margin, sizing", () => {
  it("sizes from account risk percent and stop distance", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 50,
      stopLossPrice: 45,
      accountBalance: 1000,
      sizeFromRiskPct: 1,
      fees: 0,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // loss budget 10; stop dist 5 → qty 2; notional 100
    expect(D(r.quantity).toFixed(2)).toBe("2.00");
    expect(D(r.notional).toFixed(2)).toBe("100.00");
    expect(D(r.accountRiskPct!).toFixed(2)).toBe("1.00");
  });

  it("derives margin from notional and leverage", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 90,
      accountBalance: 5000,
      notional: 1000,
      leverage: 5,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.marginAmount!).toFixed(2)).toBe("200.00");
  });
});

describe("fees, funding, break-even, multi-target", () => {
  it("includes fees in risk and break-even", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 90,
      accountBalance: 10000,
      quantity: 10,
      fees: 5,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.maxLossAtStop!).toFixed(2)).toBe("100.00");
    expect(D(r.maxLossAtStopWithFees!).toFixed(2)).toBe("105.00");
    expect(D(r.breakEvenPrice!).toFixed(2)).toBe("100.50");
  });

  it("tracks funding as separate signed estimate", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 95,
      accountBalance: 1000,
      quantity: 1,
      funding: "-0.25",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.funding).toBe("-0.25000000");
  });

  it("supports multiple targets", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 90,
      accountBalance: 10000,
      quantity: 10,
      fees: 0,
      targets: [
        { price: 110, sizePct: 50 },
        { price: 120, sizePct: 50 },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.targets).toHaveLength(2);
    // 5*(10) + 5*(20) = 50+100 = 150; risk 100 → RR 1.5
    expect(D(r.primaryReward!).toFixed(2)).toBe("150.00");
    expect(D(r.riskRewardRatio!).toFixed(2)).toBe("1.50");
  });
});

describe("R-multiple and drawdown", () => {
  it("computes R-multiple", () => {
    expect(rMultiple(20, 10)).toBe("2.000000");
    expect(rMultiple(-5, 10)).toBe("-0.500000");
    expect(rMultiple(1, 0)).toBeNull();
  });

  it("computes max drawdown on equity curve", () => {
    expect(maxDrawdown([100, 110, 90, 95])).toBe("20.00000000");
    expect(maxDrawdown([])).toBe("0");
  });
});

describe("edge cases", () => {
  it("rejects zero and negative prices", () => {
    expect(calculateTrade({
      side: "long",
      entryPrice: 0,
      stopLossPrice: -1,
      accountBalance: 100,
      quantity: 1,
    }).ok).toBe(false);
  });

  it("rejects missing size inputs", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 10,
      stopLossPrice: 9,
      accountBalance: 100,
    });
    expect(r.ok).toBe(false);
  });

  it("handles high precision crypto prices", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: "0.00001234",
      stopLossPrice: "0.00001100",
      accountBalance: "500",
      marginAmount: "25",
      leverage: "3",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.notional).toFixed(2)).toBe("75.00");
  });

  it("rejects extreme leverage above ceiling", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 1,
      stopLossPrice: "0.5",
      accountBalance: 100,
      marginAmount: 10,
      leverage: 200,
    });
    expect(r.ok).toBe(false);
  });

  it("labels liquidation as approximate", () => {
    const r = calculateTrade({
      side: "long",
      entryPrice: 100,
      stopLossPrice: 90,
      accountBalance: 1000,
      marginAmount: 50,
      leverage: 10,
      marginMode: "isolated",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.liquidationIsApproximate).toBe(true);
    expect(r.liquidationEstimate).toBeTruthy();
    expect(r.warnings.some((w) => w.includes("approximate"))).toBe(true);
  });
});
