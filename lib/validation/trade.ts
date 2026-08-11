import { z } from "zod";

const money = z.union([z.string(), z.number()]).refine((v) => {
  const n = Number(v);
  return Number.isFinite(n);
}, "Must be a finite number");

const positiveMoney = money.refine((v) => Number(v) > 0, "Must be greater than zero");

export const tradePlanSchema = z.object({
  symbol: z.string().trim().min(1).max(32),
  assetClass: z.enum(["stock", "crypto_spot", "crypto_perp", "options_placeholder"]),
  side: z.enum(["long", "short"]),
  entryPrice: positiveMoney,
  stopLossPrice: money.optional().nullable(),
  targets: z
    .array(
      z.object({
        price: positiveMoney,
        sizePct: money.optional(),
      }),
    )
    .max(5)
    .default([]),
  accountBalance: positiveMoney,
  availableBalance: money.optional().nullable(),
  quantity: money.optional().nullable(),
  notional: money.optional().nullable(),
  marginAmount: money.optional().nullable(),
  leverage: money.optional().nullable(),
  fees: money.optional().nullable(),
  funding: money.optional().nullable(),
  timeframe: z.string().max(32).optional().nullable(),
  thesis: z.string().max(4000).optional().nullable(),
  invalidation: z.string().max(4000).optional().nullable(),
  notes: z.string().max(8000).optional().nullable(),
  marginMode: z.enum(["isolated", "cross", "none"]).default("isolated"),
  supportLevel: money.optional().nullable(),
  resistanceLevel: money.optional().nullable(),
  isPaper: z.boolean().default(true),
  status: z.enum(["planned", "open", "closed", "skipped", "paper"]).default("planned"),
  accountId: z.string().uuid().optional().nullable(),
});

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  experienceLevel: z.enum(["beginner", "intermediate", "advanced"]),
  preferredCurrency: z.string().trim().min(3).max(8).default("USD"),
  accountBalance: positiveMoney,
  defaultRiskPct: z.coerce.number().gt(0).max(100).default(1),
  hardMaxRiskPct: z.coerce.number().gt(0).max(100).default(2),
  maxLeverage: z.coerce.number().min(1).max(125).default(10),
  dailyLossLimitPct: z.coerce.number().gt(0).max(100).default(3),
  disclosureAccepted: z.literal(true, {
    message: "You must confirm the educational-use disclosure",
  }),
}).refine((d) => d.defaultRiskPct <= d.hardMaxRiskPct, {
  message: "Default risk must be ≤ hard maximum risk",
  path: ["defaultRiskPct"],
});

export const riskSettingsSchema = z.object({
  preferredCurrency: z.string().trim().min(3).max(8),
  defaultRiskPct: z.coerce.number().gt(0).max(100),
  hardMaxRiskPct: z.coerce.number().gt(0).max(100),
  maxLeverage: z.coerce.number().min(1).max(125),
  dailyLossLimitPct: z.coerce.number().gt(0).max(100),
  warnBelowRr: z.coerce.number().gt(0).max(100).default(1),
  accountBalance: positiveMoney.optional(),
}).refine((d) => d.defaultRiskPct <= d.hardMaxRiskPct, {
  message: "Default risk must be ≤ hard maximum risk",
  path: ["defaultRiskPct"],
});

export type TradePlanInput = z.infer<typeof tradePlanSchema>;
