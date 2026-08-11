import { describe, expect, it } from "vitest";
import { canPersistAsReady, evaluateTradeDecision } from "@/lib/decision/engine";

const baseSettings = {
  defaultRiskPct: 1,
  hardMaxRiskPct: 2,
  maxLeverage: 10,
  dailyLossLimitPct: 3,
  warnBelowRr: 1,
};

describe("decision engine", () => {
  it("blocks ready without stop", () => {
    const r = evaluateTradeDecision({
      calcInput: {
        side: "long",
        entryPrice: 100,
        stopLossPrice: null,
        accountBalance: 1000,
        quantity: 1,
      },
      settings: baseSettings,
      thesis: "breakout",
      invalidation: "close below level",
    });
    expect(r.status).toBe("blocked");
    expect(r.findings.some((f) => f.code === "no_stop")).toBe(true);
    expect(canPersistAsReady("ready", false)).toBe(false);
  });

  it("blocks above hard max risk", () => {
    const r = evaluateTradeDecision({
      calcInput: {
        side: "short",
        entryPrice: "73.46",
        stopLossPrice: "74.60",
        accountBalance: "294.54",
        marginAmount: "45",
        leverage: "10",
      },
      settings: baseSettings,
      thesis: "mean reversion",
      invalidation: "accept stop",
    });
    // ~2.37% risk > 2% hard max
    expect(r.status).toBe("blocked");
    expect(r.findings.some((f) => f.code === "risk_over_hard_max")).toBe(true);
  });

  it("warns on cross margin and missing thesis", () => {
    const r = evaluateTradeDecision({
      calcInput: {
        side: "long",
        entryPrice: 100,
        stopLossPrice: 99,
        accountBalance: 100000,
        quantity: 10,
        fees: 0,
      },
      settings: { ...baseSettings, hardMaxRiskPct: 5 },
      marginMode: "cross",
      thesis: "",
      invalidation: "x",
    });
    expect(r.findings.some((f) => f.code === "cross_margin")).toBe(true);
    expect(r.findings.some((f) => f.code === "missing_thesis")).toBe(true);
  });

  it("blocks daily loss limit", () => {
    const r = evaluateTradeDecision({
      calcInput: {
        side: "long",
        entryPrice: 100,
        stopLossPrice: 99,
        accountBalance: 10000,
        quantity: 1,
      },
      settings: {
        ...baseSettings,
        dailyPlannedLossPct: 2,
        dailyRealizedLossPct: 1.5,
      },
      thesis: "t",
      invalidation: "i",
    });
    expect(r.status).toBe("blocked");
    expect(r.findings.some((f) => f.code === "daily_loss_limit")).toBe(true);
  });

  it("never claims market direction certainty in explanations", () => {
    const r = evaluateTradeDecision({
      calcInput: {
        side: "long",
        entryPrice: 100,
        stopLossPrice: 95,
        targets: [{ price: 101 }],
        accountBalance: 10000,
        quantity: 1,
      },
      settings: baseSettings,
      thesis: "t",
      invalidation: "i",
    });
    const text = r.findings.map((f) => f.explanation).join(" ");
    expect(text.toLowerCase()).not.toMatch(/will (win|profit)|guaranteed|certain to/);
  });
});
