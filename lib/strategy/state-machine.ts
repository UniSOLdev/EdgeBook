import type { Candle, SetupType, StateTransition, StrategyState } from "@/lib/automation/types";
import { AutomationError } from "@/lib/automation/errors";

/** Allowed directed edges for the strategy state machine. */
const ALLOWED: Record<StrategyState, StrategyState[]> = {
  IDLE: ["APPROACHING_LEVEL", "LEVEL_TOUCHED", "COOLDOWN", "ERROR"],
  APPROACHING_LEVEL: ["IDLE", "LEVEL_TOUCHED", "COOLDOWN", "ERROR"],
  LEVEL_TOUCHED: [
    "WAITING_FOR_REACTION",
    "BREAK_DETECTED",
    "REJECTION_DETECTED",
    "IDLE",
    "INVALIDATED",
    "ERROR",
  ],
  WAITING_FOR_REACTION: [
    "BREAK_DETECTED",
    "REJECTION_DETECTED",
    "IDLE",
    "INVALIDATED",
    "ERROR",
  ],
  BREAK_DETECTED: ["WAITING_FOR_RETEST", "INVALIDATED", "ERROR"],
  REJECTION_DETECTED: ["WAITING_FOR_RETEST", "SIGNAL_READY", "INVALIDATED", "ERROR"],
  WAITING_FOR_RETEST: ["RETEST_IN_PROGRESS", "INVALIDATED", "IDLE", "ERROR"],
  RETEST_IN_PROGRESS: ["RETEST_CONFIRMED", "WAITING_FOR_RETEST", "INVALIDATED", "IDLE", "ERROR"],
  RETEST_CONFIRMED: ["SIGNAL_READY", "INVALIDATED", "ERROR"],
  SIGNAL_READY: ["ENTRY_PENDING", "COOLDOWN", "INVALIDATED", "ERROR"],
  ENTRY_PENDING: ["POSITION_OPEN", "COOLDOWN", "INVALIDATED", "ERROR"],
  POSITION_OPEN: ["POSITION_MANAGING", "POSITION_CLOSED", "ERROR"],
  POSITION_MANAGING: ["POSITION_CLOSED", "ERROR"],
  POSITION_CLOSED: ["COOLDOWN", "IDLE", "ERROR"],
  COOLDOWN: ["IDLE", "ERROR"],
  INVALIDATED: ["IDLE", "COOLDOWN", "ERROR"],
  ERROR: ["IDLE", "COOLDOWN"],
};

export function canTransition(from: StrategyState, to: StrategyState): boolean {
  if (from === to) return true;
  return ALLOWED[from]?.includes(to) ?? false;
}

export type TransitionArgs = {
  from: StrategyState;
  to: StrategyState;
  price: string;
  candle: Candle | null;
  reasonCode: string;
  explanation: string;
  levelId?: string | null;
  setupType?: SetupType | null;
};

/**
 * Build an audited state transition. Throws if the edge is not allowed
 * (fail closed — callers must not force invalid graphs).
 */
export function transition(args: TransitionArgs): StateTransition {
  if (!canTransition(args.from, args.to)) {
    throw new AutomationError(
      "INVALID_STRATEGY_STATE",
      `Illegal transition ${args.from} → ${args.to}: ${args.reasonCode}`,
    );
  }
  return {
    timestamp: args.candle?.ts ?? Date.now(),
    previousState: args.from,
    newState: args.to,
    triggeringPrice: args.price,
    candle: args.candle,
    reasonCode: args.reasonCode,
    explanation: args.explanation,
    levelId: args.levelId ?? null,
    setupType: args.setupType ?? null,
  };
}
