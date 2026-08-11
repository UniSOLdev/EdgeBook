import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Static authorization assumptions: migration SQL must enable RLS and
 * scope policies to auth.uid() for user-owned tables.
 * Runtime cross-user tests require a live EdgeBook Supabase project.
 */
describe("RLS migration assumptions", () => {
  const sql = readFileSync(
    join(process.cwd(), "supabase/migrations/20260803170000_edgebook_v1_schema.sql"),
    "utf8",
  );
  const lower = sql.toLowerCase();

  const tables = [
    "profiles",
    "user_risk_settings",
    "trading_accounts",
    "trade_plans",
    "trade_targets",
    "trade_executions",
    "trade_journal_entries",
    "trade_screenshots",
    "trade_tags",
    "trade_tag_links",
    "daily_risk_snapshots",
    "audit_events",
    "educational_progress",
  ];

  it("enables RLS on every user-owned table", () => {
    for (const t of tables) {
      expect(lower).toContain(
        `alter table public.${t} enable row level security`,
      );
    }
  });

  it("scopes policies with auth.uid()", () => {
    expect(sql).toContain("auth.uid()");
    expect(lower).toContain("create policy");
  });

  it("does not grant UPDATE/DELETE on audit_events to authenticated clients", () => {
    expect(sql).toContain("audit_events_insert_own");
    expect(sql).toContain("audit_events_select_own");
    expect(lower).not.toMatch(/on public\.audit_events\s+for update/);
    expect(lower).not.toMatch(/on public\.audit_events\s+for delete/);
  });

  it("creates private trade-screenshots bucket", () => {
    expect(sql).toContain("trade-screenshots");
    expect(sql).toMatch(/trade-screenshots[\s\S]*?\bfalse\b/);
  });
});

describe("automation RLS migration assumptions", () => {
  const sql = readFileSync(
    join(process.cwd(), "supabase/migrations/20260810220000_edgebook_automation_schema.sql"),
    "utf8",
  );
  const lower = sql.toLowerCase();

  const tables = [
    "strategies",
    "strategy_levels",
    "strategy_runtime_state",
    "strategy_state_events",
    "strategy_signals",
    "automation_orders",
    "automation_fills",
    "automation_positions",
    "automation_risk_events",
    "provider_health_events",
    "automation_kill_switch_events",
    "user_automation_settings",
  ];

  it("enables RLS on automation tables", () => {
    for (const t of tables) {
      expect(lower).toContain(`alter table public.${t} enable row level security`);
    }
  });

  it("scopes automation policies to auth.uid()", () => {
    expect(sql).toContain("auth.uid() = user_id");
  });

  it("forbids LIVE execution mode at the database layer", () => {
    expect(sql).toContain("DRY_RUN");
    expect(sql).toContain("PAPER");
    expect(sql).toContain("BLOFIN_DEMO");
    expect(sql).not.toMatch(/execution_mode in \([^)]*'LIVE'/);
    expect(lower).not.toContain("'live'");
  });

  it("locks provider to blofin_demo", () => {
    expect(sql).toContain("provider = 'blofin_demo'");
  });
});
