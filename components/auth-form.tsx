"use client";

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
  const [pending, start] = useTransition();
  const action = mode === "sign-in" ? signInAction : signUpAction;

  return (
    <form
      className="eb-panel flex w-full max-w-md flex-col gap-4 rounded-xl p-6 shadow-sm"
      action={(fd) => {
        start(async () => {
          setError(null);
          const res = await action(fd);
          if (res?.error) setError(res.error);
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
          className="rounded-md border border-ink/15 bg-white px-3 py-2"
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
          className="rounded-md border border-ink/15 bg-white px-3 py-2"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
        />
      </label>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-sea px-4 py-2.5 text-sm font-bold text-foam disabled:opacity-60"
      >
        {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
