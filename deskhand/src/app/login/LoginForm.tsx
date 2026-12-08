"use client";

import { useActionState, useState } from "react";
import { login } from "../actions";
import { STACKS } from "@/lib/catalog";
import { ErrorNote, StackPicker } from "@/components/ui";

export function LoginForm({ defaultRole }: { defaultRole: "CLIENT" | "DEVELOPER" }) {
  const [state, action, pending] = useActionState(login, undefined);
  const [role, setRole] = useState(defaultRole);

  return (
    <form action={action} className="card space-y-5 p-6">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="label">I want to</legend>
        {(["CLIENT", "DEVELOPER"] as const).map((r) => (
          <label
            key={r}
            className={`btn cursor-pointer border ${role === r ? "border-ink bg-ink text-white" : "border-[#dcdcd6] bg-white"}`}
          >
            <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
            {r === "CLIENT" ? "Hire developers" : "Work as a developer"}
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" className="input" autoComplete="name" required />
      </div>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
      </div>
      {role === "DEVELOPER" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="hourlyRate" className="label">Hourly rate (USD)</label>
              <input id="hourlyRate" name="hourlyRate" type="number" min={20} max={500} className="input" placeholder="e.g. 85" />
            </div>
            <div>
              <label htmlFor="headline" className="label">Headline</label>
              <input id="headline" name="headline" className="input" placeholder="e.g. Senior full-stack" />
            </div>
          </div>
          <div>
            <span className="label">Stacks you're vetted in</span>
            <StackPicker options={STACKS} />
          </div>
        </>
      )}
      <p className="text-xs text-muted">New developers need a rate and at least one stack. Existing accounts just need the email.</p>
      <ErrorNote error={state?.error} />
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Continue"}</button>
    </form>
  );
}
