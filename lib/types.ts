export type AssetClass = "stock" | "crypto_spot" | "crypto_perp" | "options_placeholder";
export type TradeSide = "long" | "short";
export type TradeStatus = "planned" | "open" | "closed" | "skipped" | "paper";
export type DecisionStatus = "ready" | "aggressive" | "wait" | "blocked";
export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type MarginMode = "isolated" | "cross" | "none";
export type EmotionalState =
  | "calm"
  | "anxious"
  | "euphoric"
  | "frustrated"
  | "revenge"
  | "other";

export type DecisionSeverity = "info" | "warn" | "block";

export interface DecisionFinding {
  code: string;
  severity: DecisionSeverity;
  title: string;
  explanation: string;
}

export interface RiskSettingsInput {
  defaultRiskPct: string | number;
  hardMaxRiskPct: string | number;
  maxLeverage: string | number;
  dailyLossLimitPct: string | number;
  warnBelowRr: string | number;
  dailyPlannedLossPct?: string | number;
  dailyRealizedLossPct?: string | number;
  consecutiveLosses?: number;
  averagingDown?: boolean;
  revengeTradingSuspected?: boolean;
}
