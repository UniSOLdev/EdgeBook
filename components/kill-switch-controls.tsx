"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setKillSwitchAction } from "@/lib/actions/strategies";

export function KillSwitchControls({ current }: { current: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function setState(state: "ACTIVE" | "PAUSED" | "EMERGENCY_STOP") {
    start(async () => {
      const res = await setKillSwitchAction({
        state,
        reason: state === "EMERGENCY_STOP" ? "User emergency stop from Bots UI" : undefined,
      });
      if ("error" in res && res.error) setMsg(res.error);
      else {
        setMsg(null);
        router.refresh();
      }
    });
  }

  const tone =
    current === "EMERGENCY_STOP"
      ? "border-danger/40 bg-danger/10 text-danger"
      : current === "PAUSED"
        ? "border-warn/40 bg-warn/10 text-warn"
        : "border-ok/30 bg-ok/10 text-ok";

  return (
    <div className={`eb-panel rounded-xl border p-4 ${tone}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide opacity-80">Automation kill switch</p>
          <p className="font-display text-xl font-semibold">{current.replace("_", " ")}</p>
          <p className="mt-1 text-xs opacity-80">
            Emergency stop blocks new entries and new orders. Existing logs are preserved.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => setState("ACTIVE")}
            className="rounded-md border border-ink/15 bg-white/80 px-3 py-1.5 text-xs font-semibold text-ink"
          >
            Active
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setState("PAUSED")}
            className="rounded-md border border-ink/15 bg-white/80 px-3 py-1.5 text-xs font-semibold text-ink"
          >
            Pause
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setState("EMERGENCY_STOP")}
            className="rounded-md bg-danger px-3 py-1.5 text-xs font-bold text-white"
          >
            Emergency stop
          </button>
        </div>
      </div>
      {msg ? <p className="mt-2 text-xs">{msg}</p> : null}
    </div>
  );
}
