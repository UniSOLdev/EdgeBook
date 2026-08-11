import { describe, expect, it } from "vitest";
import { assertSafeExecutionMode, createStrategySchema } from "@/lib/validation/strategy";

describe("strategy validation safety", () => {
  it("rejects LIVE execution mode", () => {
    expect(() => assertSafeExecutionMode("LIVE")).toThrow(/Live-money/);
    expect(() => assertSafeExecutionMode("BLOFIN_LIVE")).toThrow(/Live-money/);
  });

  it("accepts DRY_RUN PAPER BLOFIN_DEMO", () => {
    expect(() => assertSafeExecutionMode("DRY_RUN")).not.toThrow();
    expect(() => assertSafeExecutionMode("PAPER")).not.toThrow();
    expect(() => assertSafeExecutionMode("BLOFIN_DEMO")).not.toThrow();
  });

  it("parses eth strategy with levels", () => {
    const parsed = createStrategySchema.safeParse({
      name: "ETH levels",
      symbol: "eth-usdt",
      timeframe: "3m",
      allowedDirection: "BOTH",
      executionMode: "DRY_RUN",
      leverage: "5",
      accountRiskPercent: "1",
      levels: [
        { levelType: "SUPPORT", price: "1868", tolerancePct: "0.10", timeframe: "3m" },
        { levelType: "RESISTANCE", price: "1880", tolerancePct: "0.10", timeframe: "3m" },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.symbol).toBe("ETH-USDT");
      expect(parsed.data.executionMode).toBe("DRY_RUN");
    }
  });

  it("rejects LIVE in schema enum", () => {
    const parsed = createStrategySchema.safeParse({
      name: "bad",
      symbol: "ETH-USDT",
      executionMode: "LIVE",
      levels: [{ levelType: "SUPPORT", price: "1", timeframe: "3m" }],
    });
    expect(parsed.success).toBe(false);
  });
});
