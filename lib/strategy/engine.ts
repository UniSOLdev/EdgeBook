import { D } from "@/lib/risk/decimal";
import { buildSignalKey } from "@/lib/automation/idempotency";
import type {
  Candle,
  SetupType,
  StateTransition,
  StrategyConfig,
  StrategyLevel,
  StrategySignal,
  StrategyState,
} from "@/lib/automation/types";
import {
  candleTouchesZone,
  closeBeyondResistance,
  closeBeyondSupport,
  inZone,
  isLevelExpired,
} from "@/lib/strategy/levels";
import { transition } from "@/lib/strategy/state-machine";

export interface EngineRuntime {
  state: StrategyState;
  activeLevelId: string | null;
  setupType: SetupType | null;
  breakSide: "above" | "below" | null;
  barsSinceBreak: number;
  retestHoldBars: number;
  lastPrice: string | null;
  cooldownUntil: number | null;
  transitions: StateTransition[];
  pendingSignal: StrategySignal | null;
}

export function createRuntime(): EngineRuntime {
  return {
    state: "IDLE",
    activeLevelId: null,
    setupType: null,
    breakSide: null,
    barsSinceBreak: 0,
    retestHoldBars: 0,
    lastPrice: null,
    cooldownUntil: null,
    transitions: [],
    pendingSignal: null,
  };
}

function apply(rt: EngineRuntime, t: StateTransition): void {
  rt.transitions.push(t);
  rt.state = t.newState;
  if (t.levelId) rt.activeLevelId = t.levelId;
  if (t.setupType) rt.setupType = t.setupType;
}

function levelById(cfg: StrategyConfig, id: string | null): StrategyLevel | null {
  if (!id) return null;
  return cfg.levels.find((l) => l.id === id) ?? null;
}

function opposingTarget(cfg: StrategyConfig, level: StrategyLevel, side: "long" | "short"): string | null {
  if (cfg.rules.targetMode === "FIXED_R") return null;
  if (side === "long") {
    const resists = cfg.levels
      .filter((l) => l.enabled && l.type === "RESISTANCE")
      .map((l) => D(l.price))
      .filter((p) => p.gt(level.price))
      .sort((a, b) => a.cmp(b));
    return resists[0]?.toFixed() ?? null;
  }
  const supports = cfg.levels
    .filter((l) => l.enabled && l.type === "SUPPORT")
    .map((l) => D(l.price))
    .filter((p) => p.lt(level.price))
    .sort((a, b) => b.cmp(a));
  return supports[0]?.toFixed() ?? null;
}

function buildSignal(
  cfg: StrategyConfig,
  level: StrategyLevel,
  setupType: SetupType,
  side: "long" | "short",
  entry: string,
  candle: Candle,
): StrategySignal {
  const buffer = D(cfg.rules.stopBufferPct).div(100);
  let stop: string;
  if (side === "long") {
    stop = D(level.price).mul(D(1).minus(buffer)).toFixed();
  } else {
    stop = D(level.price).mul(D(1).plus(buffer)).toFixed();
  }
  const risk = D(entry).minus(stop).abs();
  const fixedTp =
    side === "long"
      ? D(entry).plus(risk.mul(cfg.rules.fixedRMultiple)).toFixed()
      : D(entry).minus(risk.mul(cfg.rules.fixedRMultiple)).toFixed();
  const next = opposingTarget(cfg, level, side);
  const tp = next ?? fixedTp;
  const signalKey = buildSignalKey({
    strategyId: cfg.id,
    symbol: cfg.symbol,
    levelId: level.id,
    setupType,
    confirmationCandleTs: candle.ts,
  });
  return {
    signalKey,
    strategyId: cfg.id,
    symbol: cfg.symbol,
    setupType,
    side,
    levelId: level.id,
    levelPrice: level.price,
    entryPrice: entry,
    stopLossPrice: stop,
    takeProfitPrice: tp,
    confirmationCandleTs: candle.ts,
    thesis: `${setupType} at ${level.type} ${level.price} on ${cfg.timeframe}`,
    invalidation: `Close beyond stop ${stop}`,
    timeframe: cfg.timeframe,
  };
}

function directionAllowed(cfg: StrategyConfig, side: "long" | "short"): boolean {
  if (cfg.allowedDirection === "BOTH") return true;
  if (cfg.allowedDirection === "LONG") return side === "long";
  return side === "short";
}

/**
 * Process one candle. Only confirmed candles advance break/retest/signal.
 * In-progress candles may only move IDLE ↔ APPROACHING / TOUCH hints.
 */
export function processCandle(
  cfg: StrategyConfig,
  rt: EngineRuntime,
  candle: Candle,
): EngineRuntime {
  const price = candle.close;
  rt.lastPrice = price;
  const now = candle.ts;

  if (rt.cooldownUntil && now < rt.cooldownUntil) {
    if (rt.state !== "COOLDOWN") {
      apply(
        rt,
        transition({
          from: rt.state,
          to: "COOLDOWN",
          price,
          candle,
          reasonCode: "COOLDOWN",
          explanation: "Cooldown still in cooldown after prior trade/setup.",
        }),
      );
    }
    return rt;
  }
  if (rt.state === "COOLDOWN" && (!rt.cooldownUntil || now >= rt.cooldownUntil)) {
    apply(
      rt,
      transition({
        from: "COOLDOWN",
        to: "IDLE",
        price,
        candle,
        reasonCode: "COOLDOWN_END",
        explanation: "Cooldown ended; returning to idle watch.",
      }),
    );
    rt.activeLevelId = null;
    rt.setupType = null;
    rt.breakSide = null;
    rt.barsSinceBreak = 0;
    rt.retestHoldBars = 0;
    rt.pendingSignal = null;
  }

  const enabledLevels = cfg.levels.filter((l) => l.enabled && !isLevelExpired(l, now));
  if (enabledLevels.length === 0 && rt.state === "IDLE") return rt;

  // Expire active level
  const active = levelById(cfg, rt.activeLevelId);
  if (active && isLevelExpired(active, now)) {
    apply(
      rt,
      transition({
        from: rt.state,
        to: "INVALIDATED",
        price,
        candle,
        reasonCode: "LEVEL_EXPIRED",
        explanation: "Active level expired.",
        levelId: active.id,
      }),
    );
    apply(
      rt,
      transition({
        from: "INVALIDATED",
        to: "IDLE",
        price,
        candle,
        reasonCode: "RESET",
        explanation: "Reset after level expiration.",
      }),
    );
    rt.activeLevelId = null;
    return rt;
  }

  // Find nearest touch among levels when idle-ish
  if (rt.state === "IDLE" || rt.state === "APPROACHING_LEVEL") {
    let touched: StrategyLevel | null = null;
    let approaching: StrategyLevel | null = null;
    for (const level of enabledLevels) {
      const dist = D(price).minus(level.price).abs().div(level.price).mul(100);
      if (
        candleTouchesZone(
          candle,
          level,
          cfg.rules.wickTouchAllowed,
          cfg.rules.closeInsideCounts,
        )
      ) {
        touched = level;
        break;
      }
      if (dist.lte(D(level.tolerancePct).mul(3))) approaching = level;
    }
    if (touched) {
      apply(
        rt,
        transition({
          from: rt.state,
          to: "LEVEL_TOUCHED",
          price,
          candle,
          reasonCode: "LEVEL_TOUCH",
          explanation: `Price interacted with ${touched.type} ${touched.price}. Touch alone does not enter.`,
          levelId: touched.id,
        }),
      );
      apply(
        rt,
        transition({
          from: "LEVEL_TOUCHED",
          to: "WAITING_FOR_REACTION",
          price,
          candle,
          reasonCode: "AWAIT_REACTION",
          explanation: "Waiting for break or rejection confirmation on completed candles.",
          levelId: touched.id,
        }),
      );
      return rt;
    }
    if (approaching && rt.state === "IDLE") {
      apply(
        rt,
        transition({
          from: "IDLE",
          to: "APPROACHING_LEVEL",
          price,
          candle,
          reasonCode: "APPROACHING",
          explanation: `Price approaching ${approaching.type} ${approaching.price}.`,
          levelId: approaching.id,
        }),
      );
    } else if (!approaching && rt.state === "APPROACHING_LEVEL") {
      apply(
        rt,
        transition({
          from: "APPROACHING_LEVEL",
          to: "IDLE",
          price,
          candle,
          reasonCode: "APPROACH_LEFT",
          explanation: "Price left approach range without a touch.",
        }),
      );
      rt.activeLevelId = null;
    }
    return rt;
  }

  // From here, prefer confirmed candles for structural decisions
  if (!candle.confirmed) return rt;

  const level = levelById(cfg, rt.activeLevelId);
  if (!level) {
    apply(
      rt,
      transition({
        from: rt.state,
        to: "ERROR",
        price,
        candle,
        reasonCode: "MISSING_LEVEL",
        explanation: "Active level missing from configuration.",
      }),
    );
    return rt;
  }

  if (rt.state === "WAITING_FOR_REACTION" || rt.state === "LEVEL_TOUCHED") {
    if (level.type === "SUPPORT") {
      if (closeBeyondSupport(candle, level, cfg.rules.minBreakDistancePct)) {
        rt.breakSide = "below";
        rt.barsSinceBreak = 0;
        rt.setupType = "SUPPORT_BREAKDOWN_SHORT";
        apply(
          rt,
          transition({
            from: rt.state,
            to: "BREAK_DETECTED",
            price,
            candle,
            reasonCode: "SUPPORT_BREAK",
            explanation: "Confirmed close below support — breakdown path, awaiting retest.",
            levelId: level.id,
            setupType: "SUPPORT_BREAKDOWN_SHORT",
          }),
        );
        apply(
          rt,
          transition({
            from: "BREAK_DETECTED",
            to: "WAITING_FOR_RETEST",
            price,
            candle,
            reasonCode: "AWAIT_RETEST",
            explanation: "Waiting for retest of broken support from underneath.",
            levelId: level.id,
            setupType: "SUPPORT_BREAKDOWN_SHORT",
          }),
        );
        return rt;
      }
      // Rejection / reclaim: traded below mid but closed back above level
      if (D(candle.low).lt(level.price) && D(candle.close).gt(level.price)) {
        rt.setupType = "SUPPORT_RECLAIM_LONG";
        rt.breakSide = "below";
        rt.barsSinceBreak = 0;
        apply(
          rt,
          transition({
            from: rt.state,
            to: "REJECTION_DETECTED",
            price,
            candle,
            reasonCode: "SUPPORT_RECLAIM",
            explanation: "Wick/dip below support with close back above — reclaim path.",
            levelId: level.id,
            setupType: "SUPPORT_RECLAIM_LONG",
          }),
        );
        apply(
          rt,
          transition({
            from: "REJECTION_DETECTED",
            to: "WAITING_FOR_RETEST",
            price,
            candle,
            reasonCode: "AWAIT_RETEST",
            explanation: "Waiting for retest of reclaimed support from above.",
            levelId: level.id,
            setupType: "SUPPORT_RECLAIM_LONG",
          }),
        );
        return rt;
      }
    } else {
      // RESISTANCE
      if (closeBeyondResistance(candle, level, cfg.rules.minBreakDistancePct)) {
        rt.breakSide = "above";
        rt.barsSinceBreak = 0;
        rt.setupType = "RESISTANCE_BREAKOUT_LONG";
        apply(
          rt,
          transition({
            from: rt.state,
            to: "BREAK_DETECTED",
            price,
            candle,
            reasonCode: "RESISTANCE_BREAK",
            explanation: "Confirmed close above resistance — breakout path, awaiting retest.",
            levelId: level.id,
            setupType: "RESISTANCE_BREAKOUT_LONG",
          }),
        );
        apply(
          rt,
          transition({
            from: "BREAK_DETECTED",
            to: "WAITING_FOR_RETEST",
            price,
            candle,
            reasonCode: "AWAIT_RETEST",
            explanation: "Waiting for retest of broken resistance from above.",
            levelId: level.id,
            setupType: "RESISTANCE_BREAKOUT_LONG",
          }),
        );
        return rt;
      }
      if (D(candle.high).gt(level.price) && D(candle.close).lt(level.price)) {
        rt.setupType = "RESISTANCE_REJECTION_SHORT";
        rt.breakSide = "above";
        rt.barsSinceBreak = 0;
        apply(
          rt,
          transition({
            from: rt.state,
            to: "REJECTION_DETECTED",
            price,
            candle,
            reasonCode: "RESISTANCE_REJECT",
            explanation: "Wick above resistance with close back below — rejection short path.",
            levelId: level.id,
            setupType: "RESISTANCE_REJECTION_SHORT",
          }),
        );
        // Rejection short can proceed to retest/hold below
        apply(
          rt,
          transition({
            from: "REJECTION_DETECTED",
            to: "WAITING_FOR_RETEST",
            price,
            candle,
            reasonCode: "AWAIT_RETEST",
            explanation: "Waiting for hold/retest below resistance.",
            levelId: level.id,
            setupType: "RESISTANCE_REJECTION_SHORT",
          }),
        );
        return rt;
      }
    }
    return rt;
  }

  if (rt.state === "WAITING_FOR_RETEST" || rt.state === "RETEST_IN_PROGRESS") {
    rt.barsSinceBreak += 1;
    if (rt.barsSinceBreak > cfg.rules.retestMaxBars) {
      apply(
        rt,
        transition({
          from: rt.state,
          to: "INVALIDATED",
          price,
          candle,
          reasonCode: "RETEST_EXPIRED",
          explanation: "Retest window expired without confirmation.",
          levelId: level.id,
          setupType: rt.setupType,
        }),
      );
      apply(
        rt,
        transition({
          from: "INVALIDATED",
          to: "IDLE",
          price,
          candle,
          reasonCode: "RESET",
          explanation: "Reset after expired retest.",
        }),
      );
      rt.activeLevelId = null;
      rt.setupType = null;
      rt.pendingSignal = null;
      return rt;
    }

    const near = inZone(price, level) || D(price).minus(level.price).abs().div(level.price).mul(100).lte(cfg.rules.retestMaxDistancePct);
    if (near && rt.state === "WAITING_FOR_RETEST") {
      apply(
        rt,
        transition({
          from: "WAITING_FOR_RETEST",
          to: "RETEST_IN_PROGRESS",
          price,
          candle,
          reasonCode: "RETEST_START",
          explanation: "Price returned to level zone for retest.",
          levelId: level.id,
          setupType: rt.setupType,
        }),
      );
    }

    if (rt.state === "RETEST_IN_PROGRESS" || near) {
      let holdOk = false;
      if (rt.setupType === "SUPPORT_RECLAIM_LONG") {
        holdOk = D(candle.close).gte(level.price);
      } else if (rt.setupType === "SUPPORT_BREAKDOWN_SHORT") {
        holdOk = D(candle.close).lte(level.price);
      } else if (rt.setupType === "RESISTANCE_BREAKOUT_LONG") {
        holdOk = D(candle.close).gte(level.price);
      } else if (rt.setupType === "RESISTANCE_REJECTION_SHORT") {
        holdOk = D(candle.close).lte(level.price);
      }
      if (holdOk) {
        rt.retestHoldBars += 1;
      } else {
        rt.retestHoldBars = 0;
      }
      if (rt.retestHoldBars >= cfg.rules.retestHoldBars) {
        apply(
          rt,
          transition({
            from: rt.state === "RETEST_IN_PROGRESS" ? "RETEST_IN_PROGRESS" : "WAITING_FOR_RETEST",
            to: "RETEST_CONFIRMED",
            price,
            candle,
            reasonCode: "RETEST_CONFIRMED",
            explanation: "Retest hold confirmed on completed candle(s).",
            levelId: level.id,
            setupType: rt.setupType,
          }),
        );
        const side =
          rt.setupType === "SUPPORT_RECLAIM_LONG" || rt.setupType === "RESISTANCE_BREAKOUT_LONG"
            ? "long"
            : "short";
        if (!directionAllowed(cfg, side) || !rt.setupType) {
          apply(
            rt,
            transition({
              from: "RETEST_CONFIRMED",
              to: "INVALIDATED",
              price,
              candle,
              reasonCode: "DIRECTION_FILTER",
              explanation: "Setup direction not allowed by strategy.",
              levelId: level.id,
            }),
          );
          apply(
            rt,
            transition({
              from: "INVALIDATED",
              to: "IDLE",
              price,
              candle,
              reasonCode: "RESET",
              explanation: "Reset after direction filter.",
            }),
          );
          return rt;
        }
        const signal = buildSignal(cfg, level, rt.setupType, side, price, candle);
        rt.pendingSignal = signal;
        apply(
          rt,
          transition({
            from: "RETEST_CONFIRMED",
            to: "SIGNAL_READY",
            price,
            candle,
            reasonCode: "SIGNAL_READY",
            explanation: `Signal ready: ${rt.setupType}. Risk/decision engines must still approve.`,
            levelId: level.id,
            setupType: rt.setupType,
          }),
        );
      }
    }
  }

  return rt;
}

/** Feed candles sequentially (replay / live). */
export function processCandles(cfg: StrategyConfig, candles: Candle[], rt = createRuntime()): EngineRuntime {
  for (const c of candles) {
    processCandle(cfg, rt, c);
  }
  return rt;
}
