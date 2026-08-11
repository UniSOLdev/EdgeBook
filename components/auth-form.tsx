"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { signInAction, signUpAction } from "@/lib/actions/auth";

export function AuthForm({
  mode,
  next = "/dashboard",
}: {
  mode: "sign-in" | "sign-up";
  next?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const action = mode === "sign-in" ? signInAction : signUpAction;

  return (
    <form
      className="eb-panel flex w-full max-w-md flex-col gap-4 rounded-xl p-6"
      action={(fd) => {
        start(async () => {
          setError(null);
          setInfo(null);
          const res = await action(fd);
          if (res && "error" in res && res.error) setError(res.error);
          if (res && "needsConfirmation" in res && res.needsConfirmation) {
            setInfo(res.message ?? "Check your email to confirm your account.");
          }
        });
      }}
    >
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-ink">Email</span>
        <input
          name="email"
          type="email"
          required
          className="eb-input"
          autoComplete="email"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-ink">Password</span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          className="eb-input"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        />
      </label>
      {mode === "sign-in" ? (
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-xs font-semibold text-sea hover:underline">
            Forgot password?
          </Link>
        </div>
      ) : null}
      {error ? (
        <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="rounded-md border border-sea/30 bg-sea/10 px-3 py-2 text-sm text-foam">
          {info}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="eb-btn-primary disabled:opacity-60">
        {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
