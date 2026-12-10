"use client";

import { useActionState } from "react";
import { confirmTwoFactorAction, disableTwoFactorAction, regenerateCodesAction, startTwoFactorAction } from "../../actions";
import { ErrorNote } from "@/components/ui";

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="text-sm font-semibold">Save these backup codes now. They are shown only once.</p>
      <p className="text-sm">Each works one time if you lose your phone. Keep them somewhere safe, like a password manager.</p>
      <ul className="grid grid-cols-2 gap-1 font-mono text-sm">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
    </div>
  );
}

export function ConfirmForm() {
  const [state, action, pending] = useActionState(confirmTwoFactorAction, undefined);
  if (state?.recoveryCodes) {
    return (
      <div className="space-y-3">
        <p className="font-semibold text-emerald-700">✓ Two-factor authentication is on.</p>
        <BackupCodes codes={state.recoveryCodes} />
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="code" className="label">6-digit code</label>
        <input id="code" name="code" className="input tracking-widest" inputMode="numeric" autoComplete="one-time-code" required />
      </div>
      <ErrorNote error={state?.error} />
      <button className="btn-primary" disabled={pending}>{pending ? "Checking…" : "Turn on"}</button>
    </form>
  );
}

export function RegenerateForm() {
  const [state, action, pending] = useActionState(regenerateCodesAction, undefined);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="regen-code" className="label">Current code from your app</label>
        <input id="regen-code" name="code" className="input tracking-widest" inputMode="numeric" autoComplete="one-time-code" required />
      </div>
      <ErrorNote error={state?.error} />
      {state?.recoveryCodes && <BackupCodes codes={state.recoveryCodes} />}
      <button className="btn-outline" disabled={pending}>New backup codes</button>
    </form>
  );
}

export function DisableForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState(disableTwoFactorAction, undefined);
  return (
    <form action={action} className="space-y-3">
      {hasPassword && (
        <div>
          <label htmlFor="off-password" className="label">Your password</label>
          <input id="off-password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
      )}
      <div>
        <label htmlFor="off-code" className="label">Current code from your app (or a backup code)</label>
        <input id="off-code" name="code" className="input tracking-widest" autoComplete="one-time-code" required />
      </div>
      <ErrorNote error={state?.error} />
      <button className="btn w-full border border-red-300 bg-white text-red-800 hover:bg-red-50" disabled={pending}>{pending ? "Turning off…" : "Turn off two-factor authentication"}</button>
    </form>
  );
}

/** Asks the person to prove who they are again before a QR code is made. */
export function StartForm({ hasPassword, googleConfirmed, googleAvailable }: { hasPassword: boolean; googleConfirmed: boolean; googleAvailable: boolean }) {
  const [state, action, pending] = useActionState(startTwoFactorAction, undefined);
  if (!hasPassword && !googleConfirmed) {
    return googleAvailable ? (
      <div className="space-y-3">
        <p className="text-sm text-muted">To keep your account safe, confirm it's you with Google first.</p>
        <a href="/api/auth/google/start?purpose=reauth" className="btn-primary">Confirm with Google</a>
      </div>
    ) : (
      <p className="text-sm text-muted">Add a password to your account first (Account → email me a link to add a password), then come back here.</p>
    );
  }
  return (
    <form action={action} className="space-y-3">
      {hasPassword ? (
        <div>
          <label htmlFor="start-password" className="label">Your password</label>
          <input id="start-password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
      ) : (
        <p className="text-sm text-emerald-700">✓ Confirmed with Google.</p>
      )}
      <ErrorNote error={state?.error} />
      <button className="btn-primary" disabled={pending}>{pending ? "Checking…" : "Set up"}</button>
    </form>
  );
}
