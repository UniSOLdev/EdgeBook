"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setStrategyEnabledAction } from "@/lib/actions/strategies";

export function StrategyEnableToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setStrategyEnabledAction(id, !enabled);
          router.refresh();
        })
      }
      className={`rounded-md px-3 py-1.5 text-xs font-bold ${
        enabled ? "bg-sea text-foam" : "border border-ink/15 bg-white text-ink"
      }`}
    >
      {enabled ? "Enabled" : "Disabled"}
    </button>
  );
}
