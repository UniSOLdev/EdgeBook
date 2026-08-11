"use client";

import { useState, useTransition } from "react";
import { BrandMark } from "@/components/brand";
import { updatePasswordAction } from "@/lib/actions/auth";

export default function ResetPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <BrandMark />
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Choose a new password</h1>
        <p className="mt-1 text-sm text-slate">Use at least 8 characters. You’ll return to the dashboard after saving.</p>
      </div>
      <form
        className="eb-panel flex flex-col gap-4 rounded-xl p-6"
        action={(fd) => {
          start(async () => {
            setError(null);
            const res = await updatePasswordAction(fd);
            if (res?.error) setError(res.error);
          });
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-ink">New password</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="eb-input"
            autoComplete="new-password"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-ink">Confirm password</span>
          <input
            name="confirm"
            type="password"
            required
            minLength={8}
            className="eb-input"
            autoComplete="new-password"
          />
        </label>
        {error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className="eb-btn-primary disabled:opacity-60">
          {pending ? "Saving…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
