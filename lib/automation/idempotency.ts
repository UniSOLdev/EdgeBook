import { createHash } from "node:crypto";
import type { SetupType } from "@/lib/automation/types";

export function buildSignalKey(input: {
  strategyId: string;
  symbol: string;
  levelId: string;
  setupType: SetupType;
  confirmationCandleTs: number;
}): string {
  const raw = [
    input.strategyId,
    input.symbol,
    input.levelId,
    input.setupType,
    String(input.confirmationCandleTs),
  ].join("|");
  return createHash("sha256").update(raw).digest("hex");
}

export function buildExecutionAttemptKey(signalKey: string, attempt: number): string {
  return createHash("sha256").update(`${signalKey}|attempt|${attempt}`).digest("hex");
}
