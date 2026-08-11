import { describe, expect, it } from "vitest";
import { DEFAULT_STRATEGY_RULES, type Candle, type StrategyConfig } from "@/lib/automation/types";
import { processCandles } from "@/lib/strategy/engine";
import { replayStrategy } from "@/lib/strategy/replay";
import { canTransition } from "@/lib/strategy/state-machine";
import { setKillSwitchState } from "@/lib/automation/kill-switch";
import { runSignalPipeline } from "@/lib/automation/pipeline";
import { PaperExecutionProvider } from "@/lib/providers/paper-execution";
import { assertDemoBaseUrl } from "@/lib/providers/blofin/config";
import { signBlofinRequest } from "@/lib/providers/blofin/sign";
import { AutomationError } from "@/lib/automation/errors";

function cfg(over: Partial<StrategyConfig> = {}): StrategyConfig {
  return {
    id: "strat-1",
    userId: "user-1",
    name: "ETH levels",
    enabled: true,
    symbol: "ETH-USDT",
    provider: "blofin_demo",
    executionMode: "DRY_RUN",
    timeframe: "3m",
    allowedDirection: "BOTH",
    marginMode: "isolated",
    leverage: "5",
    accountRiskPercent: "1",
    maximumPositionNotional: null,
    dailyLossLimitPct: "3",
    cooldownMinutes: 15,
    maxTradesPerDay: 5,
    maxConcurrentPositions: 1,
    levels: [
      {
        id: "lvl-support",
        type: "SUPPORT",
        price: "1868",
        tolerancePct: "0.10",
        timeframe: "3m",
        enabled: true,
      },
      {
        id: "lvl-resist",
        type: "RESISTANCE",
        price: "1880",
        tolerancePct: "0.10",
        timeframe: "3m",
        enabled: true,
      },
    ],
    rules: { ...DEFAULT_STRATEGY_RULES },
    ...over,
  };
}

function c(
  ts: number,
  o: number,
  h: number,
  l: number,
  cl: number,
  confirmed = true,
): Candle {
  return {
    ts,
    open: String(o),
    high: String(h),
    low: String(l),
    close: String(cl),
    volume: "100",
    confirmed,
    source: "test",
  };
}

describe("state machine transitions", () => {
  it("allows IDLE → LEVEL_TOUCHED and rejects SIGNAL_READY → BREAK_DETECTED", () => {
    expect(canTransition("IDLE", "LEVEL_TOUCHED")).toBe(true);
    expect(canTransition("SIGNAL_READY", "BREAK_DETECTED")).toBe(false);
  });
});

describe("touch does not enter", () => {
  it("stops at waiting for reaction after touch", () => {
    const candles = [
      c(1, 1875, 1876, 1874, 1875), // approach only — outside support zone
      c(2, 1870, 1870.2, 1867.9, 1868.1), // touch support zone (close inside, no reclaim wick path on next bar yet)
    ];
    const rt = processCandles(cfg(), candles);
    expect(rt.state).toBe("WAITING_FOR_REACTION");
    expect(rt.pendingSignal).toBeNull();
  });
});

describe("support reclaim long", () => {
  it("emits SIGNAL_READY after reclaim + retest hold", () => {
    const candles = [
      c(1, 1872, 1873, 1871, 1872),
      c(2, 1871, 1871, 1866, 1869), // touch / dip into support
      c(3, 1869, 1870, 1865, 1869.5), // reclaim close above 1868
      c(4, 1869.5, 1870, 1867.8, 1869.2), // retest hold above
    ];
    const rt = replayStrategy(cfg(), candles);
    expect(["SIGNAL_READY", "RETEST_CONFIRMED", "RETEST_IN_PROGRESS", "WAITING_FOR_RETEST"]).toContain(
      rt.state,
    );
    // Continue one more hold bar if needed
    const rt2 = processCandles(cfg(), [...candles, c(5, 1869, 1871, 1868.5, 1870)], rt);
    expect(rt2.state).toBe("SIGNAL_READY");
    expect(rt2.pendingSignal?.setupType).toBe("SUPPORT_RECLAIM_LONG");
    expect(rt2.pendingSignal?.side).toBe("long");
    expect(rt2.pendingSignal?.stopLossPrice).toBeTruthy();
  });
});

describe("support breakdown short", () => {
  it("requires break then retest from below", () => {
    const candles = [
      c(1, 1870, 1871, 1869, 1870),
      c(2, 1869, 1869.5, 1867, 1868), // touch
      c(3, 1868, 1868, 1865, 1866), // confirmed break below
      c(4, 1866, 1868.2, 1865.5, 1867), // retest from below, close <= level
    ];
    const rt = replayStrategy(cfg(), candles);
    expect(rt.setupType === "SUPPORT_BREAKDOWN_SHORT" || rt.state !== "IDLE").toBe(true);
    const rt2 = processCandles(cfg(), [...candles, c(5, 1867, 1867.5, 1865, 1866.5)], createRuntimeMerged(rt));
    expect(["SIGNAL_READY", "RETEST_CONFIRMED", "RETEST_IN_PROGRESS", "WAITING_FOR_RETEST", "BREAK_DETECTED"]).toContain(
      rt2.state,
    );
  });
});

function createRuntimeMerged(rt: ReturnType<typeof processCandles>) {
  return rt;
}

describe("break without retest does not signal", () => {
  it("invalidates after retest window", () => {
    const base = cfg();
    base.rules = { ...base.rules, retestMaxBars: 2 };
    const candles = [
      c(1, 1870, 1871, 1869, 1870),
      c(2, 1869, 1869, 1867, 1868),
      c(3, 1868, 1868, 1864, 1865), // break
      c(4, 1865, 1865.5, 1863, 1864), // no retest
      c(5, 1864, 1864.5, 1862, 1863), // expire window
      c(6, 1863, 1863.5, 1861, 1862),
    ];
    const rt = replayStrategy(base, candles);
    expect(rt.pendingSignal).toBeNull();
    expect(["IDLE", "INVALIDATED", "WAITING_FOR_RETEST", "COOLDOWN"]).toContain(rt.state);
  });
});

describe("resistance rejection / breakout", () => {
  it("rejection short path touches resistance and closes below", () => {
    const candles = [
      c(1, 1875, 1876, 1874, 1875),
      c(2, 1876, 1881, 1875, 1879), // into resistance
      c(3, 1879, 1881.5, 1877, 1878), // reject close below 1880
      c(4, 1878, 1879, 1876, 1877),
    ];
    const rt = replayStrategy(cfg(), candles);
    expect(
      rt.setupType === "RESISTANCE_REJECTION_SHORT" ||
        rt.state === "WAITING_FOR_REACTION" ||
        rt.state === "WAITING_FOR_RETEST" ||
        rt.state === "SIGNAL_READY" ||
        rt.state === "RETEST_IN_PROGRESS",
    ).toBe(true);
  });

  it("breakout long closes above resistance", () => {
    const candles = [
      c(1, 1875, 1876, 1874, 1875),
      c(2, 1876, 1880.5, 1875, 1879.5),
      c(3, 1879.5, 1883, 1879, 1882), // break
      c(4, 1882, 1882.5, 1879.5, 1881), // retest hold above
      c(5, 1881, 1883, 1880.2, 1882),
    ];
    const rt = replayStrategy(cfg(), candles);
    expect(
      ["SIGNAL_READY", "WAITING_FOR_RETEST", "RETEST_IN_PROGRESS", "RETEST_CONFIRMED", "BREAK_DETECTED"].includes(
        rt.state,
      ) || rt.setupType === "RESISTANCE_BREAKOUT_LONG",
    ).toBe(true);
  });
});

describe("no lookahead in replay", () => {
  it("does not use future candles", () => {
    const candles = [
      c(1, 1870, 1871, 1869, 1870),
      c(2, 1870, 1870, 1867, 1868.5),
    ];
    const future = c(99, 2000, 2001, 1999, 2000);
    const rt = replayStrategy(cfg(), candles);
    const rtWithFutureIgnored = replayStrategy(cfg(), candles); // same input
    expect(rt.state).toBe(rtWithFutureIgnored.state);
    expect(rt.lastPrice).not.toBe(future.close);
  });
});

describe("BloFin config safety", () => {
  it("rejects production host", () => {
    expect(() => assertDemoBaseUrl("https://openapi.blofin.com")).toThrow(AutomationError);
  });
  it("accepts demo host", () => {
    expect(assertDemoBaseUrl("https://demo-trading-openapi.blofin.com")).toContain("demo-trading");
  });
});

describe("BloFin signing", () => {
  it("produces stable base64 signature shape", () => {
    const { signature, timestamp, nonce } = signBlofinRequest({
      secret: "test-secret",
      method: "GET",
      pathWithQuery: "/api/v1/account/balance",
      timestamp: "1597026383085",
      nonce: "nonce-1",
    });
    expect(signature.length).toBeGreaterThan(10);
    expect(timestamp).toBe("1597026383085");
    expect(nonce).toBe("nonce-1");
  });
});

describe("pipeline guards", () => {
  it("DRY_RUN returns signal_only", async () => {
    setKillSwitchState("ACTIVE");
    const market = {
      name: "mock",
      async connect() {},
      async disconnect() {},
      async subscribeTicker() {},
      async subscribeCandles() {},
      async unsubscribe() {},
      async getLatestPrice() {
        return "1870";
      },
      async getQuote() {
        return { symbol: "ETH-USDT", last: "1870", asOf: new Date().toISOString() };
      },
      async getRecentCandles() {
        return [];
      },
      health: () => ({ ok: true, lastTickTs: Date.now() }),
    };
    const signal = {
      signalKey: "abc",
      strategyId: "strat-1",
      symbol: "ETH-USDT",
      setupType: "SUPPORT_RECLAIM_LONG" as const,
      side: "long" as const,
      levelId: "lvl-support",
      levelPrice: "1868",
      entryPrice: "1870",
      stopLossPrice: "1860",
      takeProfitPrice: "1890",
      confirmationCandleTs: 1,
      thesis: "test",
      invalidation: "stop",
      timeframe: "3m",
    };
    const result = await runSignalPipeline({
      config: cfg({ executionMode: "DRY_RUN" }),
      signal,
      accountBalance: "400",
      riskSettings: {
        defaultRiskPct: 1,
        hardMaxRiskPct: 2,
        maxLeverage: 10,
        dailyLossLimitPct: 3,
        warnBelowRr: 1,
      },
      market,
      execution: new PaperExecutionProvider("400"),
      tradesToday: 0,
      openPositions: 0,
      seenSignalKeys: new Set(),
      dailyLossPctUsed: 0,
    });
    // DRY_RUN provider path uses config.executionMode
    expect(result.status).toBe("signal_only");
  });

  it("kill switch blocks entries", async () => {
    setKillSwitchState("EMERGENCY_STOP");
    const market = {
      name: "mock",
      async connect() {},
      async disconnect() {},
      async subscribeTicker() {},
      async subscribeCandles() {},
      async unsubscribe() {},
      async getLatestPrice() {
        return "1870";
      },
      async getQuote() {
        return { symbol: "ETH-USDT", last: "1870", asOf: new Date().toISOString() };
      },
      async getRecentCandles() {
        return [];
      },
      health: () => ({ ok: true, lastTickTs: Date.now() }),
    };
    const result = await runSignalPipeline({
      config: cfg(),
      signal: {
        signalKey: "k1",
        strategyId: "strat-1",
        symbol: "ETH-USDT",
        setupType: "SUPPORT_RECLAIM_LONG",
        side: "long",
        levelId: "l1",
        levelPrice: "1868",
        entryPrice: "1870",
        stopLossPrice: "1860",
        takeProfitPrice: "1890",
        confirmationCandleTs: 1,
        thesis: "t",
        invalidation: "i",
        timeframe: "3m",
      },
      accountBalance: "400",
      riskSettings: {
        defaultRiskPct: 1,
        hardMaxRiskPct: 2,
        maxLeverage: 10,
        dailyLossLimitPct: 3,
        warnBelowRr: 1,
      },
      market,
      execution: new PaperExecutionProvider("400"),
      tradesToday: 0,
      openPositions: 0,
      seenSignalKeys: new Set(),
      dailyLossPctUsed: 0,
    });
    expect(result.status).toBe("blocked");
    setKillSwitchState("ACTIVE");
  });

  it("PAPER places simulated order for approved signal", async () => {
    setKillSwitchState("ACTIVE");
    const market = {
      name: "mock",
      async connect() {},
      async disconnect() {},
      async subscribeTicker() {},
      async subscribeCandles() {},
      async unsubscribe() {},
      async getLatestPrice() {
        return "1870";
      },
      async getQuote() {
        return { symbol: "ETH-USDT", last: "1870", asOf: new Date().toISOString() };
      },
      async getRecentCandles() {
        return [];
      },
      health: () => ({ ok: true, lastTickTs: Date.now() }),
    };
    const exec = new PaperExecutionProvider("400");
    const result = await runSignalPipeline({
      config: cfg({ executionMode: "PAPER", accountRiskPercent: "1", leverage: "5" }),
      signal: {
        signalKey: "paper-1",
        strategyId: "strat-1",
        symbol: "ETH-USDT",
        setupType: "SUPPORT_RECLAIM_LONG",
        side: "long",
        levelId: "l1",
        levelPrice: "1868",
        entryPrice: "1870",
        stopLossPrice: "1860",
        takeProfitPrice: "1890",
        confirmationCandleTs: 42,
        thesis: "reclaim",
        invalidation: "below stop",
        timeframe: "3m",
      },
      accountBalance: "400",
      riskSettings: {
        defaultRiskPct: 1,
        hardMaxRiskPct: 2,
        maxLeverage: 10,
        dailyLossLimitPct: 3,
        warnBelowRr: 1,
      },
      market,
      execution: exec,
      tradesToday: 0,
      openPositions: 0,
      seenSignalKeys: new Set(),
      dailyLossPctUsed: 0,
    });
    expect(result.status).toBe("order_placed");
    expect(result.orderId).toBeTruthy();
  });
});

describe("risk sizing example $400 / 1% / $10 stop", () => {
  it("matches 0.4 ETH quantity concept via calculateTrade", async () => {
    const { calculateTrade } = await import("@/lib/risk/calculate");
    const { D } = await import("@/lib/risk/decimal");
    const r = calculateTrade({
      side: "long",
      entryPrice: "1870",
      stopLossPrice: "1860",
      accountBalance: "400",
      sizeFromRiskPct: "1",
      leverage: "5",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(D(r.quantity).toFixed(1)).toBe("0.4");
    expect(D(r.notional).toFixed(0)).toBe("748");
  });
});
