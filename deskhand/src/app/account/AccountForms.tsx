"use client";

import { useActionState } from "react";
import { deleteAccountAction, forgotAction, resendVerificationAction, saveName } from "../actions";
import { DevLink } from "@/components/auth-ui";
import { ErrorNote } from "@/components/ui";

export function ResendButton() {
  const [state, action, pending] = useActionState(resendVerificationAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <button className="btn-primary" disabled={pending}>{pending ? "Sending…" : "Resend confirmation email"}</button>
      {state?.ok && <p className="text-sm text-emerald-700">Sent. Check your inbox.</p>}
      <DevLink href={state?.devLink} label="open the confirmation link" />
      <ErrorNote error={state?.error} />
    </form>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(saveName, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="min-w-60 flex-1">
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" defaultValue={name} className="input" required />
      </div>
      <button className="btn-outline" disabled={pending}>Save</button>
      {state?.ok && <span className="text-sm text-emerald-700">Saved.</span>}
      <div className="w-full"><ErrorNote error={state?.error} /></div>
    </form>
  );
}

export function PasswordEmailButton({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [state, action, pending] = useActionState(forgotAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="email" value={email} />
      <button className="btn-outline" disabled={pending}>{hasPassword ? "Email me a link to change my password" : "Email me a link to add a password"}</button>
      {state?.ok && <p className="text-sm text-emerald-700">Sent to {email}.</p>}
      <DevLink href={state?.devLink} label="open the password link" />
    </form>
  );
}

export function DeleteForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(deleteAccountAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {hasPassword && (
        <div>
          <label htmlFor="del-password" className="label">Your password</label>
          <input id="del-password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
      )}
      <div>
        <label htmlFor="confirm" className="label">Type DELETE to confirm</label>
        <input id="confirm" name="confirm" className="input" autoComplete="off" required />
      </div>
      <ErrorNote error={state?.error} />
      <button className="btn w-full border border-red-300 bg-white text-red-800 hover:bg-red-50" disabled={pending}>
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
