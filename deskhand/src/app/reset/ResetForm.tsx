"use client";

import { useActionState } from "react";
import { resetAction } from "../actions";
import { ErrorNote } from "@/components/ui";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetAction, undefined);
  return (
    <form action={action} className="card space-y-4 p-6">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="label">New password</label>
        <input id="password" name="password" type="password" minLength={8} className="input" autoComplete="new-password" required />
        <p className="mt-1.5 text-xs text-muted">At least 8 characters. You'll be logged out on other devices.</p>
      </div>
      <ErrorNote error={state?.error} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
