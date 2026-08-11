import { z } from "zod";
import { DEFAULT_STRATEGY_RULES } from "@/lib/automation/types";

const executionMode = z.enum(["DRY_RUN", "PAPER", "BLOFIN_DEMO"]);

export const strategyLevelSchema = z.object({
  id: z.string().uuid().optional(),
  levelType: z.enum(["SUPPORT", "RESISTANCE"]),
  price: z.string().regex(/^\d+(\.\d+)?$/, "Invalid price"),
  tolerancePct: z.string().regex(/^\d+(\.\d+)?$/).default("0.10"),
  timeframe: z.string().min(1).max(16),
  label: z.string().max(80).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  enabled: z.boolean().default(true),
  expiresAt: z.string().datetime().optional().nullable(),
});

export const createStrategySchema = z.object({
  name: z.string().min(1).max(80),
  symbol: z
    .string()
    .min(3)
    .max(32)
    .transform((s) => s.toUpperCase().replace("/", "-")),
  timeframe: z.enum(["1m", "3m", "5m", "15m", "1H", "4H"]).default("3m"),
  allowedDirection: z.enum(["LONG", "SHORT", "BOTH"]).default("BOTH"),
  executionMode: executionMode.default("DRY_RUN"),
  marginMode: z.enum(["isolated", "cross"]).default("isolated"),
  leverage: z.string().regex(/^\d+(\.\d+)?$/).default("5"),
  accountRiskPercent: z.string().regex(/^\d+(\.\d+)?$/).default("1"),
  maximumPositionNotional: z.string().regex(/^\d+(\.\d+)?$/).optional().nullable(),
  dailyLossLimit: z.string().regex(/^\d+(\.\d+)?$/).optional().nullable(),
  cooldownMinutes: z.coerce.number().int().min(0).max(1440).default(15),
  maxTradesPerDay: z.coerce.number().int().min(1).max(100).default(5),
  maxConcurrentPositions: z.coerce.number().int().min(1).max(10).default(1),
  levels: z.array(strategyLevelSchema).min(1).max(20),
  enabled: z.boolean().default(false),
});

export const updateStrategySchema = createStrategySchema.partial().extend({
  id: z.string().uuid(),
});

export const killSwitchSchema = z.object({
  state: z.enum(["ACTIVE", "PAUSED", "EMERGENCY_STOP"]),
  reason: z.string().max(500).optional(),
});

/** Reject any attempt to smuggle LIVE / production modes. */
export function assertSafeExecutionMode(mode: string): asserts mode is "DRY_RUN" | "PAPER" | "BLOFIN_DEMO" {
  if (mode === "LIVE" || mode === "PRODUCTION" || mode === "BLOFIN_LIVE") {
    throw new Error("Live-money execution modes are not supported.");
  }
  if (mode !== "DRY_RUN" && mode !== "PAPER" && mode !== "BLOFIN_DEMO") {
    throw new Error(`Unsupported execution mode: ${mode}`);
  }
}

export function defaultRulesJson() {
  return { ...DEFAULT_STRATEGY_RULES };
}
