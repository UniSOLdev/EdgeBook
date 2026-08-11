import { describe, expect, it } from "vitest";
import { summarizeTrades } from "@/lib/analytics/metrics";

describe("analytics", () => {
  it("computes win rate, PF, expectancy, drawdown, rule %", () => {
    const s = summarizeTrades([
      { pnl: 100, rMultiple: 2, rulesFollowed: true, assetClass: "stock", setup: "breakout" },
      { pnl: -50, rMultiple: -1, rulesFollowed: false, assetClass: "stock", setup: "breakout", mistake: "moved stop" },
      { pnl: 25, rMultiple: 0.5, rulesFollowed: true, assetClass: "crypto_spot", setup: "fade" },
    ]);
    expect(s.totalTrades).toBe(3);
    expect(s.smallSample).toBe(true);
    expect(s.caveat).toBeTruthy();
    expect(Number(s.winRate)).toBeCloseTo(66.6667, 2);
    expect(Number(s.profitFactor)).toBeCloseTo(2.5, 5);
    expect(s.commonMistakes[0]?.mistake).toBe("moved stop");
    expect(Number(s.ruleFollowingPct)).toBeCloseTo(66.6667, 2);
    expect(Number(s.maxDrawdown)).toBeGreaterThan(0);
  });

  it("handles empty set", () => {
    const s = summarizeTrades([]);
    expect(s.totalTrades).toBe(0);
    expect(s.winRate).toBeNull();
  });
});
