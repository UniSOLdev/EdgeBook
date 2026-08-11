import { evaluateTradeDecision } from "@/lib/decision/engine";
import { calculateTrade } from "@/lib/risk/calculate";
import { D } from "@/lib/risk/decimal";
import { AutomationError } from "@/lib/automation/errors";
import { buildExecutionAttemptKey } from "@/lib/automation/idempotency";
import { assertOrdersAllowed, canGenerateEntries } from "@/lib/automation/kill-switch";
import { roundPrice, toVenueSize } from "@/lib/automation/precision";
import type { StrategyConfig, StrategySignal } from "@/lib/automation/types";
import type { ExecutionProvider } from "@/lib/providers/execution";
import type { MarketDataProviderV2 } from "@/lib/providers/market-data";
import { DryRunExecutionProvider } from "@/lib/providers/dry-run-execution";
import { PaperExecutionProvider } from "@/lib/providers/paper-execution";
import type { RiskSettingsInput } from "@/lib/types";

export interface PipelineContext {
  config: StrategyConfig;
  signal: StrategySignal;
  accountBalance: string;
  riskSettings: RiskSettingsInput;
  market: MarketDataProviderV2;
  execution: ExecutionProvider;
  tradesToday: number;
  openPositions: number;
  seenSignalKeys: Set<string>;
  dailyLossPctUsed: number;
}

export interface PipelineResult {
  status: "signal_only" | "blocked" | "order_placed" | "error";
  signalKey: string;
  reason?: string;
  orderId?: string;
  calc?: ReturnType<typeof calculateTrade>;
  decision?: ReturnType<typeof evaluateTradeDecision>;
  attemptKey?: string;
}

export function createExecutionProvider(
  mode: StrategyConfig["executionMode"],
  paperEquity?: string,
): ExecutionProvider {
  if (mode === "DRY_RUN") return new DryRunExecutionProvider();
  if (mode === "PAPER") return new PaperExecutionProvider(paperEquity || "10000");
  // Dynamic import avoided — caller supplies BlofinDemoExecutionProvider for BLOFIN_DEMO in worker
  throw new AutomationError(
    "CONFIG_REJECTED",
    "BLOFIN_DEMO provider must be constructed in server/worker context.",
  );
}

export async function runSignalPipeline(ctx: PipelineContext): Promise<PipelineResult> {
  const { signal, config } = ctx;

  if (!canGenerateEntries()) {
    return {
      status: "blocked",
      signalKey: signal.signalKey,
      reason: "Kill switch not ACTIVE — entries paused.",
    };
  }

  if (ctx.seenSignalKeys.has(signal.signalKey)) {
    return {
      status: "blocked",
      signalKey: signal.signalKey,
      reason: "Duplicate signal key.",
    };
  }

  const health = ctx.market.health();
  if (!health.ok) {
    throw new AutomationError("STALE_MARKET_DATA", health.message || "Market data unhealthy");
  }
  const execHealth = ctx.execution.health();
  if (!execHealth.ok && config.executionMode === "BLOFIN_DEMO") {
    throw new AutomationError("PROVIDER_OFFLINE", execHealth.message || "Execution unhealthy");
  }

  if (ctx.tradesToday >= config.maxTradesPerDay) {
    throw new AutomationError("MAX_TRADES_REACHED", "Max trades per day reached");
  }
  if (ctx.openPositions >= config.maxConcurrentPositions) {
    throw new AutomationError("MAX_CONCURRENT", "Max concurrent positions reached");
  }
  if (
    config.dailyLossLimitPct != null &&
    ctx.dailyLossPctUsed >= Number(config.dailyLossLimitPct)
  ) {
    throw new AutomationError("DAILY_LOSS_LIMIT", "Strategy daily loss limit reached");
  }

  if (!signal.stopLossPrice) {
    throw new AutomationError("MISSING_STOP", "Automated trades require a stop-loss");
  }

  const instrument = await ctx.execution.getInstrument(signal.symbol);
  const calc = calculateTrade({
    side: signal.side,
    entryPrice: signal.entryPrice,
    stopLossPrice: signal.stopLossPrice,
    targets: [{ price: signal.takeProfitPrice, sizePct: 100 }],
    accountBalance: ctx.accountBalance,
    sizeFromRiskPct: config.accountRiskPercent,
    leverage: config.leverage,
    marginMode: config.marginMode,
    fees: "0",
  });
  if (!calc.ok) {
    throw new AutomationError("RISK_LIMIT_EXCEEDED", calc.error);
  }

  if (
    config.maximumPositionNotional &&
    D(calc.notional).gt(config.maximumPositionNotional)
  ) {
    throw new AutomationError(
      "RISK_LIMIT_EXCEEDED",
      "Notional exceeds strategy maximumPositionNotional",
    );
  }

  const decision = evaluateTradeDecision({
    calcInput: {
      side: signal.side,
      entryPrice: signal.entryPrice,
      stopLossPrice: signal.stopLossPrice,
      targets: [{ price: signal.takeProfitPrice }],
      accountBalance: ctx.accountBalance,
      sizeFromRiskPct: config.accountRiskPercent,
      leverage: config.leverage,
      marginMode: config.marginMode,
    },
    settings: {
      ...ctx.riskSettings,
      warnBelowRr: Math.max(
        Number(ctx.riskSettings.warnBelowRr),
        Number(config.rules.minRewardToRisk),
      ),
      dailyPlannedLossPct: ctx.dailyLossPctUsed,
    },
    thesis: signal.thesis,
    invalidation: signal.invalidation,
    marginMode: config.marginMode,
    supportLevel: signal.setupType.includes("SUPPORT") ? signal.levelPrice : null,
    resistanceLevel: signal.setupType.includes("RESISTANCE") ? signal.levelPrice : null,
  });

  if (decision.status === "blocked") {
    return {
      status: "blocked",
      signalKey: signal.signalKey,
      reason: decision.findings.map((f) => f.title).join("; ") || "Decision blocked",
      calc,
      decision,
    };
  }

  // Mark seen before execution attempt (idempotency)
  ctx.seenSignalKeys.add(signal.signalKey);

  if (config.executionMode === "DRY_RUN") {
    return {
      status: "signal_only",
      signalKey: signal.signalKey,
      reason: "DRY_RUN — signal recorded, no order.",
      calc,
      decision,
    };
  }

  assertOrdersAllowed();

  const venueSize = toVenueSize(calc.quantity, instrument);
  const entry = roundPrice(signal.entryPrice, instrument);
  const stop = roundPrice(signal.stopLossPrice, instrument);
  const tp = roundPrice(signal.takeProfitPrice, instrument);
  const attemptKey = buildExecutionAttemptKey(signal.signalKey, 1);
  const side = signal.side === "long" ? "buy" : "sell";

  const order = await ctx.execution.placeOrder({
    symbol: signal.symbol,
    side,
    size: venueSize,
    orderType: config.rules.orderType,
    price: config.rules.orderType === "limit" ? entry : undefined,
    marginMode: config.marginMode,
    leverage: config.leverage,
    clientOrderId: attemptKey.slice(0, 32),
    stopLoss: stop,
    takeProfit: tp,
    positionSide: "net",
  });

  if (order.status === "rejected") {
    throw new AutomationError("ORDER_REJECTED", order.message || "Order rejected");
  }

  // Confirm protection — if SL not attached on place, try explicit TPSL
  try {
    if (!order.message?.includes("paper")) {
      const closeSide = side === "buy" ? "sell" : "buy";
      await ctx.execution.setOrPlaceStopLoss({
        symbol: signal.symbol,
        side: closeSide,
        size: venueSize,
        triggerPrice: stop,
        marginMode: config.marginMode,
      });
    }
  } catch {
    // Critical: stop protection failed
    try {
      await ctx.execution.closePosition(signal.symbol);
    } catch {
      /* best effort */
    }
    throw new AutomationError(
      "STOP_PROTECTION_FAILED",
      "Stop protection failed — attempted position close; new entries should halt.",
    );
  }

  return {
    status: "order_placed",
    signalKey: signal.signalKey,
    orderId: order.venueOrderId,
    calc,
    decision,
    attemptKey,
  };
}
