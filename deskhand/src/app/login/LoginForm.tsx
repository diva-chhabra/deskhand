"use client";

import Link from "next/link";
import { useActionState } from "react";
import { logInAction } from "../actions";
import { GoogleButton, OrDivider } from "@/components/auth-ui";
import { ErrorNote } from "@/components/ui";

export function LoginForm({ google, error, next }: { google: boolean; error?: string; next?: string }) {
  const [state, action, pending] = useActionState(logInAction, undefined);
  return (
    <div className="card space-y-5 p-6">
      {google && (
        <>
          <GoogleButton />
          <OrDivider />
        </>
      )}
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className="label">Password</label>
            <Link href="/forgot" className="text-sm">Forgot password?</Link>
          </div>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        <ErrorNote error={state?.error ?? error} />
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Logging in…" : "Log in"}</button>
      </form>
    </div>
  );
}
