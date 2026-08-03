"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markTopicViewedAction(formData: FormData) {
  const topicKey = String(formData.get("topicKey") ?? "");
  const complete = formData.get("complete") === "true";
  if (!topicKey) return;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const now = new Date().toISOString();
  await supabase.from("educational_progress").upsert({
    user_id: user.id,
    topic_key: topicKey,
    last_viewed_at: now,
    completed_at: complete ? now : null,
  });
  revalidatePath("/learn");
}
