export type ExecutionMode = "DRY_RUN" | "PAPER" | "BLOFIN_DEMO";
export type AutomationGlobalState = "ACTIVE" | "PAUSED" | "EMERGENCY_STOP";
export type StrategyDirection = "LONG" | "SHORT" | "BOTH";
export type LevelType = "SUPPORT" | "RESISTANCE";
export type SetupType =
  | "SUPPORT_RECLAIM_LONG"
  | "SUPPORT_BREAKDOWN_SHORT"
  | "RESISTANCE_REJECTION_SHORT"
  | "RESISTANCE_BREAKOUT_LONG";
export type FilterMode = "OFF" | "WARNING_ONLY" | "REQUIRED";
export type MarginModeAuto = "isolated" | "cross";

export type StrategyState =
  | "IDLE"
  | "APPROACHING_LEVEL"
  | "LEVEL_TOUCHED"
  | "WAITING_FOR_REACTION"
  | "BREAK_DETECTED"
  | "REJECTION_DETECTED"
  | "WAITING_FOR_RETEST"
  | "RETEST_IN_PROGRESS"
  | "RETEST_CONFIRMED"
  | "SIGNAL_READY"
  | "ENTRY_PENDING"
  | "POSITION_OPEN"
  | "POSITION_MANAGING"
  | "POSITION_CLOSED"
  | "COOLDOWN"
  | "INVALIDATED"
  | "ERROR";

export interface Candle {
  ts: number; // ms open time
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  confirmed: boolean;
  source: string;
}

export interface StrategyLevel {
  id: string;
  type: LevelType;
  price: string;
  tolerancePct: string;
  timeframe: string;
  label?: string | null;
  notes?: string | null;
  enabled: boolean;
  expiresAt?: string | null;
}

export interface StrategyRules {
  wickTouchAllowed: boolean;
  closeInsideCounts: boolean;
  minBreakDistancePct: string;
  retestMaxBars: number;
  retestMaxDistancePct: string;
  retestHoldBars: number;
  stopBufferPct: string;
  minRewardToRisk: string;
  orderType: "market" | "limit";
  btcFilter: FilterMode;
  rsiFilter: FilterMode;
  maFilter: FilterMode;
  volumeFilter: FilterMode;
  targetMode: "NEXT_LEVEL" | "FIXED_R";
  fixedRMultiple: string;
}

export interface StrategyConfig {
  id: string;
  userId: string;
  name: string;
  enabled: boolean;
  symbol: string;
  provider: "blofin_demo";
  executionMode: ExecutionMode;
  timeframe: string;
  allowedDirection: StrategyDirection;
  marginMode: MarginModeAuto;
  leverage: string;
  accountRiskPercent: string;
  maximumPositionNotional: string | null;
  dailyLossLimitPct: string | null;
  cooldownMinutes: number;
  maxTradesPerDay: number;
  maxConcurrentPositions: number;
  levels: StrategyLevel[];
  rules: StrategyRules;
}

export interface StateTransition {
  timestamp: number;
  previousState: StrategyState;
  newState: StrategyState;
  triggeringPrice: string;
  candle: Candle | null;
  reasonCode: string;
  explanation: string;
  levelId?: string | null;
  setupType?: SetupType | null;
}

export interface StrategySignal {
  signalKey: string;
  strategyId: string;
  symbol: string;
  setupType: SetupType;
  side: "long" | "short";
  levelId: string;
  levelPrice: string;
  entryPrice: string;
  stopLossPrice: string;
  takeProfitPrice: string;
  confirmationCandleTs: number;
  thesis: string;
  invalidation: string;
  timeframe: string;
}

export const DEFAULT_STRATEGY_RULES: StrategyRules = {
  wickTouchAllowed: true,
  closeInsideCounts: true,
  minBreakDistancePct: "0.05",
  retestMaxBars: 12,
  retestMaxDistancePct: "0.20",
  retestHoldBars: 1,
  stopBufferPct: "0.05",
  minRewardToRisk: "1.0",
  orderType: "market",
  btcFilter: "OFF",
  rsiFilter: "OFF",
  maFilter: "OFF",
  volumeFilter: "OFF",
  targetMode: "FIXED_R",
  fixedRMultiple: "2",
};
