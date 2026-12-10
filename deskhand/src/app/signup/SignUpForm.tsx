"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signUpAction } from "../actions";
import { GoogleButton, OrDivider } from "@/components/auth-ui";
import { ErrorNote, SkillPicker } from "@/components/ui";

export function SignUpForm({ defaultRole, fields, google }: { defaultRole: "CLIENT" | "DEVELOPER"; fields: { key: string; name: string; skills: string[] }[]; google: boolean }) {
  const [state, action, pending] = useActionState(signUpAction, undefined);
  const [role, setRole] = useState(defaultRole);

  return (
    <form action={action} className="card space-y-5 p-6">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="label">I want to</legend>
        {(["CLIENT", "DEVELOPER"] as const).map((r) => (
          <label key={r} className={`btn cursor-pointer border ${role === r ? "border-ink bg-ink text-white" : "border-[#dcdcd6] bg-white"}`}>
            <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
            {r === "CLIENT" ? "Hire a professional" : "Work as a professional"}
          </label>
        ))}
      </fieldset>

      {google && (
        <>
          <GoogleButton role={role} label={role === "CLIENT" ? "Sign up with Google" : "Sign up as a professional with Google"} />
          <OrDivider />
        </>
      )}

      <div>
        <label htmlFor="name" className="label">Full name</label>
        <input id="name" name="name" className="input" autoComplete="name" required />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" minLength={8} className="input" autoComplete="new-password" required />
        <p className="mt-1.5 text-xs text-muted">At least 8 characters.</p>
      </div>

      {role === "DEVELOPER" && (
        <div className="space-y-4 rounded-xl bg-ground p-4">
          <p className="text-sm text-muted">Clients see these on your profile. We review every professional before they can be hired.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="hourlyRate" className="label">Hourly rate (USD)</label>
              <input id="hourlyRate" name="hourlyRate" type="number" min={20} max={500} className="input" placeholder="e.g. 85" />
            </div>
            <div>
              <label htmlFor="headline" className="label">Headline</label>
              <input id="headline" name="headline" className="input" placeholder="e.g. Chartered accountant (ACCA)" maxLength={80} />
            </div>
          </div>
          <div>
            <span className="label">Your skills (open the categories you work in)</span>
            <SkillPicker fields={fields} />
          </div>
        </div>
      )}

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="acceptTerms" className="mt-1 h-4 w-4" required />
        <span>I agree to the <Link href="/terms" target="_blank">Terms</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>.</span>
      </label>
      <ErrorNote error={state?.error} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Creating account…" : "Create account"}</button>
    </form>
  );
}
