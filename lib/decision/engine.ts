import type {
  DecisionFinding,
  DecisionStatus,
  MarginMode,
  RiskSettingsInput,
} from "@/lib/types";
import { calculateTrade, type TradeCalcInput, type TradeCalcResult } from "@/lib/risk/calculate";
import { D } from "@/lib/risk/decimal";

export interface DecisionInput {
  calcInput: TradeCalcInput;
  settings: RiskSettingsInput;
  thesis?: string | null;
  invalidation?: string | null;
  marginMode?: MarginMode;
  supportLevel?: string | number | null;
  resistanceLevel?: string | number | null;
}

export interface DecisionResult {
  status: DecisionStatus;
  findings: DecisionFinding[];
  calc: TradeCalcResult | null;
  error?: string;
}

const STATUS_RANK: Record<DecisionStatus, number> = {
  ready: 0,
  aggressive: 1,
  wait: 2,
  blocked: 3,
};

function worst(a: DecisionStatus, b: DecisionStatus): DecisionStatus {
  return STATUS_RANK[a] >= STATUS_RANK[b] ? a : b;
}

function statusFromFindings(findings: DecisionFinding[]): DecisionStatus {
  let status: DecisionStatus = "ready";
  for (const f of findings) {
    if (f.severity === "block") status = worst(status, "blocked");
    else if (f.severity === "warn") {
      // missing thesis/invalidation → wait; risk over default → aggressive
      if (
        f.code === "missing_thesis" ||
        f.code === "missing_invalidation" ||
        f.code === "poor_rr" ||
        f.code === "entry_near_level" ||
        f.code === "liq_near_stop"
      ) {
        status = worst(status, "wait");
      } else {
        status = worst(status, "aggressive");
      }
    }
  }
  return status;
}

export function evaluateTradeDecision(input: DecisionInput): DecisionResult {
  const findings: DecisionFinding[] = [];
  const calc = calculateTrade({
    ...input.calcInput,
    marginMode: input.marginMode ?? input.calcInput.marginMode,
  });

  if (!calc.ok) {
    return {
      status: "blocked",
      findings: [
        {
          code: "calc_error",
          severity: "block",
          title: "Calculation error",
          explanation: calc.error,
        },
      ],
      calc: null,
      error: calc.error,
    };
  }

  const hardMax = D(input.settings.hardMaxRiskPct);
  const defaultRisk = D(input.settings.defaultRiskPct);
  const maxLev = D(input.settings.maxLeverage);
  const dailyLimit = D(input.settings.dailyLossLimitPct);
  const warnRr = D(input.settings.warnBelowRr);

  if (!calc.stopLossPrice) {
    findings.push({
      code: "no_stop",
      severity: "block",
      title: "Stop-loss required",
      explanation:
        "A trade cannot be marked Ready without a defined stop-loss. Stops define your maximum planned loss; they do not guarantee fills.",
    });
  }

  if (calc.accountRiskPct) {
    const risk = D(calc.accountRiskPct);
    if (risk.gt(hardMax)) {
      findings.push({
        code: "risk_over_hard_max",
        severity: "block",
        title: "Account risk exceeds hard maximum",
        explanation: `Planned account risk is ${risk.toFixed(2)}%, above your hard maximum of ${hardMax.toFixed(2)}%. Reduce size, widen planning discipline, or adjust the stop.`,
      });
    } else if (risk.gt(defaultRisk)) {
      findings.push({
        code: "risk_over_default",
        severity: "warn",
        title: "Account risk above default",
        explanation: `Planned risk ${risk.toFixed(2)}% is above your default ${defaultRisk.toFixed(2)}% (hard max ${hardMax.toFixed(2)}%). This is aggressive relative to your settings — not a prediction about the market.`,
      });
    }
  }

  if (calc.effectiveLeverage) {
    const lev = D(calc.effectiveLeverage);
    if (lev.gt(maxLev)) {
      findings.push({
        code: "leverage_over_limit",
        severity: "block",
        title: "Leverage above personal limit",
        explanation: `Effective leverage ${lev.toFixed(2)}× exceeds your maximum ${maxLev.toFixed(2)}×.`,
      });
    }
  }

  if (calc.riskRewardRatio) {
    const rr = D(calc.riskRewardRatio);
    if (rr.lt(warnRr)) {
      findings.push({
        code: "poor_rr",
        severity: "warn",
        title: "Reward below planned risk quality",
        explanation: `Reward-to-risk is ${rr.toFixed(2)}, below your warning threshold of ${warnRr.toFixed(2)}. This does not mean the trade will lose — only that payoff vs risk looks weak on paper.`,
      });
    }
  }

  if (!input.thesis || !input.thesis.trim()) {
    findings.push({
      code: "missing_thesis",
      severity: "warn",
      title: "Missing setup thesis",
      explanation:
        "Write why this setup is valid. EdgeBook does not evaluate market direction; a thesis is for your process discipline.",
    });
  }

  if (!input.invalidation || !input.invalidation.trim()) {
    findings.push({
      code: "missing_invalidation",
      severity: "warn",
      title: "Missing invalidation",
      explanation:
        "Define what proves the idea wrong. Invalidation is process control, not a price prediction guarantee.",
    });
  }

  const mode = input.marginMode ?? input.calcInput.marginMode ?? "none";
  if (mode === "cross") {
    findings.push({
      code: "cross_margin",
      severity: "warn",
      title: "Cross-margin warning",
      explanation:
        "Cross margin can put more of the account at risk than the isolated position margin. Prefer isolated when learning position risk.",
    });
  }

  const dailyPlanned = D(input.settings.dailyPlannedLossPct ?? 0);
  const dailyRealized = D(input.settings.dailyRealizedLossPct ?? 0);
  const dailyUsed = dailyPlanned.plus(dailyRealized);
  if (dailyUsed.gte(dailyLimit)) {
    findings.push({
      code: "daily_loss_limit",
      severity: "block",
      title: "Daily loss limit reached",
      explanation: `Combined planned and realized losses today (${dailyUsed.toFixed(2)}% of account) meet or exceed your daily limit of ${dailyLimit.toFixed(2)}%.`,
    });
  }

  // Entry too close to manual S/R
  if (input.supportLevel != null && input.supportLevel !== "" && input.calcInput.side === "long") {
    const support = D(input.supportLevel);
    const entry = D(calc.entryPrice);
    const dist = entry.minus(support).abs();
    const near = entry.mul("0.002"); // 0.2%
    if (dist.lte(near)) {
      findings.push({
        code: "entry_near_level",
        severity: "warn",
        title: "Entry close to support",
        explanation:
          "Entry is within ~0.2% of your manually provided support. This is a proximity check only — not a claim that support will hold.",
      });
    }
  }
  if (
    input.resistanceLevel != null &&
    input.resistanceLevel !== "" &&
    input.calcInput.side === "short"
  ) {
    const resistance = D(input.resistanceLevel);
    const entry = D(calc.entryPrice);
    const dist = resistance.minus(entry).abs();
    const near = entry.mul("0.002");
    if (dist.lte(near)) {
      findings.push({
        code: "entry_near_level",
        severity: "warn",
        title: "Entry close to resistance",
        explanation:
          "Entry is within ~0.2% of your manually provided resistance. Proximity warning only — not a directional forecast.",
      });
    }
  }

  // Liquidation vs stop proximity
  if (calc.liquidationEstimate && calc.stopLossPrice && calc.stopDistance) {
    const liq = D(calc.liquidationEstimate);
    const stop = D(calc.stopLossPrice);
    const stopDist = D(calc.stopDistance);
    const gap = liq.minus(stop).abs();
    if (gap.lte(stopDist.mul("0.10"))) {
      findings.push({
        code: "liq_near_stop",
        severity: "warn",
        title: "Liquidation near stop",
        explanation:
          "Approximate liquidation is close to your stop (within ~10% of stop distance). Venue formulas differ — treat this as a caution, not an exact exchange price.",
      });
    }
    // Wrong side risk
    if (input.calcInput.side === "long" && liq.gte(stop)) {
      findings.push({
        code: "liq_wrong_side",
        severity: "warn",
        title: "Estimated liquidation above stop",
        explanation:
          "On a long, approximate liq ≥ stop suggests the stop may not protect margin under this generic model.",
      });
    }
    if (input.calcInput.side === "short" && liq.lte(stop)) {
      findings.push({
        code: "liq_wrong_side",
        severity: "warn",
        title: "Estimated liquidation below stop",
        explanation:
          "On a short, approximate liq ≤ stop suggests the stop may not protect margin under this generic model.",
      });
    }
  }

  if (input.settings.averagingDown) {
    findings.push({
      code: "averaging_down",
      severity: "warn",
      title: "Averaging-down warning",
      explanation:
        "Adding to a losing position increases risk concentration. EdgeBook does not endorse averaging down as a strategy.",
    });
  }

  if (input.settings.revengeTradingSuspected || (input.settings.consecutiveLosses ?? 0) >= 3) {
    findings.push({
      code: "emotional_revenge",
      severity: "warn",
      title: "Emotional / revenge-trading caution",
      explanation:
        "Recent losses or a revenge flag suggest pausing. This is a process warning, not a market call.",
    });
  }

  // Risk concentration: margin vs available
  if (calc.marginAmount) {
    const m = D(calc.marginAmount);
    const avail = D(calc.availableBalance);
    if (avail.gt(0) && m.div(avail).gte("0.5")) {
      findings.push({
        code: "risk_concentration",
        severity: "warn",
        title: "High margin concentration",
        explanation:
          "This plan commits ≥50% of available balance as margin. Concentration increases account-level stress if the trade fails.",
      });
    }
  }

  // Cannot be ready without stop
  let status = statusFromFindings(findings);
  if (!calc.stopLossPrice && status === "ready") status = "blocked";
  if (!calc.stopLossPrice && status !== "blocked") {
    // already blocked via finding
    status = worst(status, "blocked");
  }

  return { status, findings, calc };
}

/** Ready trades must have a stop — hard rule for persistence layer */
export function canPersistAsReady(status: DecisionStatus, hasStop: boolean): boolean {
  if (status === "ready" && !hasStop) return false;
  return true;
}
