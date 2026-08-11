"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BrandMark } from "@/components/brand";
import { requestPasswordResetAction } from "@/lib/actions/auth";

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <BrandMark />
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Reset password</h1>
        <p className="mt-1 text-sm text-slate">
          We’ll email a secure link if an EdgeBook account exists for that address.
        </p>
      </div>
      <form
        className="eb-panel flex flex-col gap-4 rounded-xl p-6"
        action={(fd) => {
          start(async () => {
            setError(null);
            setInfo(null);
            const res = await requestPasswordResetAction(fd);
            if (res && "error" in res && res.error) setError(res.error);
            if (res && "ok" in res && res.ok) setInfo(res.message);
          });
        }}
      >
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold text-ink">Email</span>
          <input name="email" type="email" required className="eb-input" autoComplete="email" />
        </label>
        {error ? (
          <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        ) : null}
        {info ? (
          <p className="rounded-md border border-sea/30 bg-sea/10 px-3 py-2 text-sm text-foam">{info}</p>
        ) : null}
        <button type="submit" disabled={pending} className="eb-btn-primary disabled:opacity-60">
          {pending ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <p className="text-sm text-slate">
        <Link href="/sign-in" className="font-semibold text-sea">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
