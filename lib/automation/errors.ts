export type AutomationErrorCode =
  | "STALE_MARKET_DATA"
  | "PROVIDER_OFFLINE"
  | "RISK_LIMIT_EXCEEDED"
  | "INVALID_STRATEGY_STATE"
  | "ORDER_REJECTED"
  | "ORDER_TIMEOUT"
  | "STOP_PROTECTION_FAILED"
  | "DUPLICATE_SIGNAL"
  | "KILL_SWITCH_ACTIVE"
  | "DAILY_LOSS_LIMIT"
  | "INVALID_INSTRUMENT_PRECISION"
  | "LIVE_TRADING_FORBIDDEN"
  | "MISSING_STOP"
  | "COOLDOWN_ACTIVE"
  | "MAX_TRADES_REACHED"
  | "MAX_CONCURRENT"
  | "CONFIG_REJECTED";

export class AutomationError extends Error {
  readonly code: AutomationErrorCode;
  readonly retryable: boolean;

  constructor(code: AutomationErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "AutomationError";
    this.code = code;
    this.retryable = retryable;
  }
}

export function isAutomationError(e: unknown): e is AutomationError {
  return e instanceof AutomationError;
}
