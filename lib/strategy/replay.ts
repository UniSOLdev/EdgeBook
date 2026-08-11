import type { Candle, StrategyConfig } from "@/lib/automation/types";
import { createRuntime, processCandle, type EngineRuntime } from "@/lib/strategy/engine";

/**
 * Historical replay harness — same state machine as live.
 * Candles must be ascending by ts. Only past/current candle visible each step (no lookahead).
 */
export function replayStrategy(
  cfg: StrategyConfig,
  candles: Candle[],
): EngineRuntime {
  const sorted = [...candles].sort((a, b) => a.ts - b.ts);
  const rt = createRuntime();
  for (let i = 0; i < sorted.length; i++) {
    // Explicitly only pass the current candle; engine never sees future bars
    processCandle(cfg, rt, sorted[i]!);
  }
  return rt;
}
