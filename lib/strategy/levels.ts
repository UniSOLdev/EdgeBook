import { D } from "@/lib/risk/decimal";
import type { Candle, StrategyLevel } from "@/lib/automation/types";

export function zoneBounds(level: StrategyLevel): { low: string; high: string } {
  const price = D(level.price);
  const tol = D(level.tolerancePct).div(100);
  return {
    low: price.mul(D(1).minus(tol)).toFixed(),
    high: price.mul(D(1).plus(tol)).toFixed(),
  };
}

export function inZone(price: string | number, level: StrategyLevel): boolean {
  const p = D(price);
  const { low, high } = zoneBounds(level);
  return p.gte(low) && p.lte(high);
}

export function candleTouchesZone(
  candle: Candle,
  level: StrategyLevel,
  wickTouchAllowed: boolean,
  closeInsideCounts: boolean,
): boolean {
  const { low, high } = zoneBounds(level);
  const lo = D(low);
  const hi = D(high);
  const closeIn = D(candle.close).gte(lo) && D(candle.close).lte(hi);
  if (closeInsideCounts && closeIn) return true;
  if (!wickTouchAllowed) return closeIn;
  const highIn = D(candle.high).gte(lo);
  const lowIn = D(candle.low).lte(hi);
  return highIn && lowIn && (D(candle.high).gte(lo) && D(candle.low).lte(hi));
}

export function closeBeyondSupport(candle: Candle, level: StrategyLevel, minBreakPct: string): boolean {
  const min = D(level.price).mul(D(1).minus(D(minBreakPct).div(100)));
  return D(candle.close).lt(min);
}

export function closeBeyondResistance(candle: Candle, level: StrategyLevel, minBreakPct: string): boolean {
  const min = D(level.price).mul(D(1).plus(D(minBreakPct).div(100)));
  return D(candle.close).gt(min);
}

export function isLevelExpired(level: StrategyLevel, nowMs: number): boolean {
  if (!level.expiresAt) return false;
  return nowMs >= new Date(level.expiresAt).getTime();
}
