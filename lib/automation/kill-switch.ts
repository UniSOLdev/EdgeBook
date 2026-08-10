import type { AutomationGlobalState } from "@/lib/automation/types";
import { AutomationError } from "@/lib/automation/errors";

let globalState: AutomationGlobalState = "ACTIVE";

export function getKillSwitchState(): AutomationGlobalState {
  return globalState;
}

export function setKillSwitchState(state: AutomationGlobalState): void {
  globalState = state;
}

export function assertOrdersAllowed(): void {
  if (globalState === "PAUSED") {
    throw new AutomationError(
      "KILL_SWITCH_ACTIVE",
      "Automation is paused — new orders blocked.",
    );
  }
  if (globalState === "EMERGENCY_STOP") {
    throw new AutomationError(
      "KILL_SWITCH_ACTIVE",
      "Emergency stop active — new orders blocked.",
    );
  }
}

export function canGenerateEntries(): boolean {
  return globalState === "ACTIVE";
}
