"use client";

import { useState } from "react";

export function ScreenshotUploader({
  tradePlanId,
  journalEntryId,
}: {
  tradePlanId?: string;
  journalEntryId?: string;
}) {
  const [status, setStatus] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState({
    symbol: "",
    entry: "",
    stop: "",
    notes: "",
  });

  async function onUpload(file: File | null) {
    if (!file) return;
    setStatus(null);
    const fd = new FormData();
    fd.set("file", file);
    if (tradePlanId) fd.set("tradePlanId", tradePlanId);
    if (journalEntryId) fd.set("journalEntryId", journalEntryId);
    fd.set("confirmedValues", JSON.stringify(confirmed));
    const res = await fetch("/api/screenshots", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) setStatus(json.error || "Upload failed");
    else setStatus("Screenshot stored privately. Values confirmed manually — not auto-trusted OCR.");
  }

  return (
    <div className="eb-panel rounded-xl p-4">
      <h3 className="font-semibold">Screenshot attachment</h3>
      <p className="mt-1 text-xs text-slate">
        V1 does not reliably extract exchange data. Confirm values below before associating the image.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input placeholder="Symbol confirm" className="rounded-md border border-ink/15 px-3 py-2 text-sm" value={confirmed.symbol} onChange={(e) => setConfirmed({ ...confirmed, symbol: e.target.value })} />
        <input placeholder="Entry confirm" className="rounded-md border border-ink/15 px-3 py-2 text-sm" value={confirmed.entry} onChange={(e) => setConfirmed({ ...confirmed, entry: e.target.value })} />
        <input placeholder="Stop confirm" className="rounded-md border border-ink/15 px-3 py-2 text-sm" value={confirmed.stop} onChange={(e) => setConfirmed({ ...confirmed, stop: e.target.value })} />
        <input placeholder="Notes" className="rounded-md border border-ink/15 px-3 py-2 text-sm" value={confirmed.notes} onChange={(e) => setConfirmed({ ...confirmed, notes: e.target.value })} />
      </div>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="mt-3 block w-full text-sm"
        onChange={(e) => onUpload(e.target.files?.[0] ?? null)}
      />
      {status ? <p className="mt-2 text-sm text-sea-deep">{status}</p> : null}
    </div>
  );
}
