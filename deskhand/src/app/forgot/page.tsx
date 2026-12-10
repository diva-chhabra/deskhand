"use client";

import Link from "next/link";
import { useActionState } from "react";
import { forgotAction } from "../actions";
import { DevLink } from "@/components/auth-ui";

export default function ForgotPage() {
  const [state, action, pending] = useActionState(forgotAction, undefined);
  return (
    <div className="mx-auto max-w-md space-y-5">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Reset your password</h1>
      {state?.ok ? (
        <>
          <p>If there's an account for that email, we've sent a link to set a new password. It works for 1 hour.</p>
          <DevLink href={state.devLink} label="open the reset link" />
          <Link href="/login" className="btn-outline">Back to log in</Link>
        </>
      ) : (
        <form action={action} className="card space-y-4 p-6">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" className="input" autoComplete="email" required />
          </div>
          <button className="btn-primary w-full" disabled={pending}>{pending ? "Sending…" : "Email me a reset link"}</button>
        </form>
      )}
    </div>
  );
}
