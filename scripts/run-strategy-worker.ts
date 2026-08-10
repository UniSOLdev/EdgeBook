/**
 * EdgeBook strategy worker — local / long-running process.
 *
 * Vercel serverless cannot hold persistent WebSockets. Production should run
 * this (or an equivalent) on a durable host (VM, container, Railway, Fly, etc.).
 *
 * Modes: DRY_RUN | PAPER | BLOFIN_DEMO only. No live trading.
 *
 * Usage:
 *   npm run worker:strategy
 *   STRATEGY_USER_ID=<uuid> npm run worker:strategy
 */

import { createClient } from "@supabase/supabase-js";
import { loadStrategyConfig } from "../lib/strategy/load-config";
import { createRuntime, processCandle } from "../lib/strategy/engine";
import { runSignalPipeline } from "../lib/automation/pipeline";
import { setKillSwitchState } from "../lib/automation/kill-switch";
import { journalAutomatedSignal } from "../lib/automation/journal-bridge";
import { BlofinDemoMarketDataProvider } from "../lib/providers/blofin/market-data";
import { BlofinDemoExecutionProvider } from "../lib/providers/blofin/execution";
import { DryRunExecutionProvider } from "../lib/providers/dry-run-execution";
import { PaperExecutionProvider } from "../lib/providers/paper-execution";
import { logger } from "../lib/logger";
import type { Candle, StrategyConfig } from "../lib/automation/types";
import type { EngineRuntime } from "../lib/strategy/engine";
import type { ExecutionProvider } from "../lib/providers/execution";

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}`);
  return v;
}

function executionFor(cfg: StrategyConfig, equity: string): ExecutionProvider {
  if (cfg.executionMode === "DRY_RUN") return new DryRunExecutionProvider();
  if (cfg.executionMode === "PAPER") return new PaperExecutionProvider(equity);
  return new BlofinDemoExecutionProvider();
}

async function main() {
  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const userIdRaw = process.env.STRATEGY_USER_ID || process.env.EDGEBOOK_OWNER_USER_ID;
  if (!userIdRaw) {
    throw new Error("Set STRATEGY_USER_ID (or EDGEBOOK_OWNER_USER_ID) for the single-owner worker.");
  }
  const userId: string = userIdRaw;

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: settings } = await supabase
    .from("user_automation_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  setKillSwitchState((settings?.kill_switch_state as "ACTIVE" | "PAUSED" | "EMERGENCY_STOP") || "ACTIVE");

  const { data: strategies } = await supabase
    .from("strategies")
    .select("id")
    .eq("user_id", userId)
    .eq("enabled", true);

  if (!strategies?.length) {
    logger.warn("worker_no_enabled_strategies", { userId });
  }

  const { data: account } = await supabase
    .from("trading_accounts")
    .select("balance")
    .eq("user_id", userId)
    .eq("is_default", true)
    .maybeSingle();
  const equity = String(account?.balance ?? "10000");

  const { data: riskSettings } = await supabase
    .from("user_risk_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  const risk = {
    defaultRiskPct: Number(riskSettings?.default_risk_pct ?? 1),
    hardMaxRiskPct: Number(riskSettings?.hard_max_risk_pct ?? 2),
    maxLeverage: Number(riskSettings?.max_leverage ?? 10),
    dailyLossLimitPct: Number(riskSettings?.daily_loss_limit_pct ?? 3),
    warnBelowRr: Number(riskSettings?.warn_below_rr ?? 1),
  };

  type Bot = {
    cfg: StrategyConfig;
    rt: EngineRuntime;
    market: BlofinDemoMarketDataProvider;
    execution: ExecutionProvider;
    seen: Set<string>;
  };

  const bots: Bot[] = [];
  for (const s of strategies ?? []) {
    const cfg = await loadStrategyConfig(supabase, s.id, userId);
    if (!cfg) continue;
    const market = new BlofinDemoMarketDataProvider();
    await market.connect();
    await market.subscribeCandles(cfg.symbol, cfg.timeframe);
    await market.subscribeTicker(cfg.symbol);
    bots.push({
      cfg,
      rt: createRuntime(),
      market,
      execution: executionFor(cfg, equity),
      seen: new Set(),
    });
    logger.info("worker_strategy_loaded", {
      strategy_id: cfg.id,
      symbol: cfg.symbol,
      execution_mode: cfg.executionMode,
    });
  }

  const pollMs = Number(process.env.STRATEGY_POLL_MS || 5000);

  async function persistTransitions(bot: Bot, fromLen: number) {
    const fresh = bot.rt.transitions.slice(fromLen);
    for (const t of fresh) {
      await supabase.from("strategy_state_events").insert({
        strategy_id: bot.cfg.id,
        user_id: userId,
        previous_state: t.previousState,
        new_state: t.newState,
        triggering_price: t.triggeringPrice,
        reason_code: t.reasonCode,
        explanation: t.explanation,
        candle: t.candle,
        level_id: t.levelId,
        setup_type: t.setupType,
      });
    }
    await supabase.from("strategy_runtime_state").upsert({
      strategy_id: bot.cfg.id,
      user_id: userId,
      state: bot.rt.state,
      active_level_id: bot.rt.activeLevelId,
      setup_type: bot.rt.setupType,
      last_price: bot.rt.lastPrice,
      pending_signal_key: bot.rt.pendingSignal?.signalKey ?? null,
      updated_at: new Date().toISOString(),
    });
  }

  async function tick() {
    // Refresh kill switch each loop
    const { data: ks } = await supabase
      .from("user_automation_settings")
      .select("kill_switch_state")
      .eq("user_id", userId)
      .maybeSingle();
    if (ks?.kill_switch_state) {
      setKillSwitchState(ks.kill_switch_state as "ACTIVE" | "PAUSED" | "EMERGENCY_STOP");
    }

    for (const bot of bots) {
      try {
        const health = bot.market.health();
        await supabase.from("provider_health_events").insert({
          user_id: userId,
          provider: "blofin_demo",
          ok: health.ok,
          message: health.message ?? null,
        });
        if (!health.ok) {
          logger.warn("worker_stale_market", { strategy_id: bot.cfg.id, message: health.message });
          continue;
        }

        const candles = await bot.market.getRecentCandles(bot.cfg.symbol, bot.cfg.timeframe, 3);
        const last = candles[candles.length - 1] as Candle | undefined;
        if (!last) continue;

        const before = bot.rt.transitions.length;
        processCandle(bot.cfg, bot.rt, { ...last, confirmed: true });
        await persistTransitions(bot, before);

        if (bot.rt.state === "SIGNAL_READY" && bot.rt.pendingSignal) {
          const signal = bot.rt.pendingSignal;
          const result = await runSignalPipeline({
            config: bot.cfg,
            signal,
            accountBalance: equity,
            riskSettings: risk,
            market: bot.market,
            execution: bot.execution,
            tradesToday: bot.seen.size,
            openPositions: 0,
            seenSignalKeys: bot.seen,
            dailyLossPctUsed: 0,
          });

          await supabase.from("strategy_signals").upsert(
            {
              signal_key: signal.signalKey,
              strategy_id: bot.cfg.id,
              user_id: userId,
              symbol: signal.symbol,
              setup_type: signal.setupType,
              side: signal.side,
              level_id: signal.levelId,
              level_price: signal.levelPrice,
              entry_price: signal.entryPrice,
              stop_loss_price: signal.stopLossPrice,
              take_profit_price: signal.takeProfitPrice,
              confirmation_candle_ts: signal.confirmationCandleTs,
              thesis: signal.thesis,
              invalidation: signal.invalidation,
              timeframe: signal.timeframe,
              execution_mode: bot.cfg.executionMode,
              config_snapshot: bot.cfg,
              calc_snapshot: result.calc ?? null,
              decision_snapshot: result.decision ?? null,
              status:
                result.status === "signal_only"
                  ? "dry_run"
                  : result.status === "order_placed"
                    ? "submitted"
                    : result.status === "blocked"
                      ? "blocked"
                      : "failed",
            },
            { onConflict: "signal_key" },
          );

          if (result.status === "order_placed" && result.orderId) {
            await supabase.from("automation_orders").insert({
              user_id: userId,
              strategy_id: bot.cfg.id,
              execution_mode: bot.cfg.executionMode,
              attempt_key: result.attemptKey ?? `${signal.signalKey}:1`,
              venue_order_id: result.orderId,
              symbol: signal.symbol,
              side: signal.side,
              size: result.calc && result.calc.ok ? result.calc.quantity : "0",
              status: "submitted",
              request_payload: { signalKey: signal.signalKey },
              response_payload: { orderId: result.orderId },
            });
          }

          const calc = result.calc;
          if (calc && calc.ok && result.status !== "blocked") {
            await journalAutomatedSignal(supabase, {
              userId,
              signal,
              config: bot.cfg,
              calc,
              status:
                bot.cfg.executionMode === "BLOFIN_DEMO"
                  ? "open"
                  : bot.cfg.executionMode === "PAPER"
                    ? "paper"
                    : "planned",
              executionMode: bot.cfg.executionMode,
              venueOrderId: result.orderId,
            });
          }

          logger.info("worker_pipeline_result", {
            strategy_id: bot.cfg.id,
            signal_id: signal.signalKey,
            status: result.status,
            reason: result.reason,
            execution_mode: bot.cfg.executionMode,
          });

          // Move to cooldown after handling signal
          bot.rt.state = "COOLDOWN";
          bot.rt.cooldownUntil = Date.now() + bot.cfg.cooldownMinutes * 60_000;
          bot.rt.pendingSignal = null;
        }
      } catch (e) {
        logger.error("worker_tick_error", {
          strategy_id: bot.cfg.id,
          message: e instanceof Error ? e.message : "unknown",
        });
        await supabase.from("automation_risk_events").insert({
          user_id: userId,
          strategy_id: bot.cfg.id,
          code: "WORKER_TICK_ERROR",
          message: e instanceof Error ? e.message : "unknown",
        });
      }
    }
  }

  logger.info("worker_started", { bots: bots.length, pollMs, userId });
  // eslint-disable-next-line no-constant-condition
  while (true) {
    await tick();
    await new Promise((r) => setTimeout(r, pollMs));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
