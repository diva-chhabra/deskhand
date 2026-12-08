"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveProfile } from "../actions";
import { ErrorNote, StackPicker } from "@/components/ui";

type Initial = { id: string; headline: string; bio: string; hourlyRate: number; stacks: string[]; available: boolean };

export function ProfileForm({ initial, stackOptions }: { initial: Initial; stackOptions: string[] }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  return (
    <form action={action} className="card space-y-5 p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="hourlyRate" className="label">Hourly rate (USD)</label>
          <input id="hourlyRate" name="hourlyRate" type="number" min={20} max={500} defaultValue={initial.hourlyRate} className="input" required />
        </div>
        <div>
          <label htmlFor="headline" className="label">Headline</label>
          <input id="headline" name="headline" defaultValue={initial.headline} className="input" maxLength={80} />
        </div>
      </div>
      <div>
        <label htmlFor="bio" className="label">About you</label>
        <textarea id="bio" name="bio" rows={5} defaultValue={initial.bio} className="input" placeholder="What you're best at, the kinds of tasks you love, notable projects." />
      </div>
      <div>
        <span className="label">Stacks</span>
        <StackPicker options={stackOptions} selected={initial.stacks} />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="available" defaultChecked={initial.available} className="h-5 w-5" />
        Taking new tasks (clients can hire me)
      </label>
      <ErrorNote error={state?.error} />
      {state?.saved && <p className="text-sm text-emerald-700">Saved.</p>}
      <div className="flex gap-3">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
        <Link href={`/developers/${initial.id}`} className="btn-outline">View public profile</Link>
      </div>
    </form>
  );
}
