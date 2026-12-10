"use client";

import { useActionState } from "react";
import { verifyMfaAction } from "../../actions";
import { ErrorNote } from "@/components/ui";

export function TwoFactorLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(verifyMfaAction, undefined);
  return (
    <form action={action} className="card space-y-4 p-6">
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <label htmlFor="code" className="label">6-digit code or backup code</label>
        <input id="code" name="code" className="input tracking-widest" inputMode="text" autoComplete="one-time-code" autoFocus required />
      </div>
      <ErrorNote error={state?.error} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Checking…" : "Continue"}</button>
    </form>
  );
}
