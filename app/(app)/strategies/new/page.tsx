import Link from "next/link";
import { StrategyForm } from "@/components/strategy-form";

export default function NewStrategyPage() {
  return (
    <div className="space-y-5">
      <header>
        <Link href="/strategies" className="text-sm font-semibold text-sea">
          ← Strategies
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold">New strategy</h1>
        <p className="mt-1 text-sm text-slate">
          Manually define support and resistance. Start in DRY_RUN before Paper or BloFin Demo.
        </p>
      </header>
      <StrategyForm mode="create" />
    </div>
  );
}
