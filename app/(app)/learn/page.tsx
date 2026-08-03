import Link from "next/link";
import { EDUCATION_TOPICS } from "@/lib/education/topics";
import { createClient } from "@/lib/supabase/server";
import { markTopicViewedAction } from "@/lib/actions/learn";

export default async function LearnPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: progress } = await supabase
    .from("educational_progress")
    .select("topic_key, completed_at")
    .eq("user_id", user!.id);
  const done = new Set((progress ?? []).filter((p) => p.completed_at).map((p) => p.topic_key));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold">Learn</h1>
        <p className="mt-1 text-sm text-slate">
          Concise education — clearly separate from personalized financial recommendations.
        </p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        {EDUCATION_TOPICS.map((topic) => (
          <article key={topic.key} className="eb-panel rounded-xl p-4">
            <p className="text-xs uppercase tracking-wide text-slate">{topic.category}</p>
            <h2 className="font-display text-xl font-semibold text-ink">{topic.title}</h2>
            <p className="mt-2 text-sm text-slate">{topic.summary}</p>
            <p className="mt-3 text-sm text-ink/90">{topic.body}</p>
            <form action={markTopicViewedAction} className="mt-4">
              <input type="hidden" name="topicKey" value={topic.key} />
              <input type="hidden" name="complete" value="true" />
              <button className="text-sm font-semibold text-sea">
                {done.has(topic.key) ? "Completed" : "Mark as reviewed"}
              </button>
            </form>
          </article>
        ))}
      </div>
      <p className="text-xs text-slate">
        Looking for contextual help while planning? Open{" "}
        <Link href="/plan" className="font-semibold text-sea">
          Plan Trade
        </Link>{" "}
        and keep these definitions nearby.
      </p>
    </div>
  );
}
