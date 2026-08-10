import type { StrategyState } from "@/lib/automation/types";

/** Calm, non-casino labels for UI. */
export function humanStrategyState(state: StrategyState | string | null | undefined): string {
  switch (state) {
    case "IDLE":
      return "Watching";
    case "APPROACHING_LEVEL":
      return "Approaching level";
    case "LEVEL_TOUCHED":
      return "Touched";
    case "WAITING_FOR_REACTION":
      return "Waiting for reaction";
    case "BREAK_DETECTED":
      return "Break detected";
    case "REJECTION_DETECTED":
      return "Rejection detected";
    case "WAITING_FOR_RETEST":
      return "Waiting for retest";
    case "RETEST_IN_PROGRESS":
      return "Retest in progress";
    case "RETEST_CONFIRMED":
      return "Retest confirmed";
    case "SIGNAL_READY":
      return "Signal ready";
    case "ENTRY_PENDING":
      return "Order pending";
    case "POSITION_OPEN":
      return "Position open";
    case "POSITION_MANAGING":
      return "Managing position";
    case "POSITION_CLOSED":
      return "Position closed";
    case "COOLDOWN":
      return "Cooldown";
    case "INVALIDATED":
      return "Invalidated";
    case "ERROR":
      return "Error";
    default:
      return state || "Unknown";
  }
}
