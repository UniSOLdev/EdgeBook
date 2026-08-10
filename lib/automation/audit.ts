import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "@/lib/logger";

export async function audit(
  supabase: SupabaseClient,
  args: {
    userId: string;
    action: string;
    entityType: string;
    entityId: string;
    payload?: Record<string, unknown>;
  },
) {
  const { error } = await supabase.from("audit_events").insert({
    user_id: args.userId,
    action: args.action,
    entity_type: args.entityType,
    entity_id: args.entityId,
    after: args.payload ?? {},
  });
  if (error) {
    logger.warn("audit_insert_failed", { action: args.action, code: error.code });
  }
}
