"use client";

import { useActionState, useState } from "react";
import { postTask } from "../../actions";
import { CATALOG, STACKS, catalogItem } from "@/lib/catalog";
import { ErrorNote, StackPicker } from "@/components/ui";

export function PostTaskForm({ defaultCategory }: { defaultCategory: string }) {
  const [state, action, pending] = useActionState(postTask, undefined);
  const [category, setCategory] = useState(catalogItem(defaultCategory) ? defaultCategory : "bug");
  const item = catalogItem(category)!;
  const [hours, setHours] = useState(String(item.hours));

  return (
    <form action={action} className="space-y-6">
      <div className="card space-y-5 p-6">
        <div>
          <label htmlFor="category" className="label">Task type</label>
          <select
            id="category"
            name="category"
            className="input"
            value={category}
            onChange={(e) => {
              const next = catalogItem(e.target.value)!;
              setCategory(next.key);
              setHours(String(next.hours));
            }}
          >
            {CATALOG.map((c) => (
              <option key={c.key} value={c.key}>{c.name} ({c.effort})</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="title" className="label">Title</label>
          <input id="title" name="title" className="input" placeholder={`e.g. ${item.example}`} required />
        </div>
        <div>
          <span className="label">Stack</span>
          <StackPicker options={STACKS} />
        </div>
        <div>
          <label htmlFor="description" className="label">What's going on?</label>
          <textarea id="description" name="description" rows={4} className="input" placeholder="Context, what you've tried, links to errors or logs." required />
        </div>
        <div>
          <label htmlFor="acceptance" className="label">Done when…</label>
          <textarea id="acceptance" name="acceptance" rows={3} className="input" placeholder="e.g. Duplicate webhook events are ignored, a test covers it, CI passes." required />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="estimatedHours" className="label">Estimated hours</label>
            <input id="estimatedHours" name="estimatedHours" type="number" min={1} max={40} className="input" value={hours} onChange={(e) => setHours(e.target.value)} required />
            <p className="mt-1.5 text-xs text-muted">Typical: {item.effort}</p>
          </div>
          <div>
            <label htmlFor="budget" className="label">Budget (optional, USD)</label>
            <input id="budget" name="budget" type="number" min={20} step={10} className="input" placeholder="No limit" />
          </div>
          <div>
            <label htmlFor="dueDays" className="label">Needed within</label>
            <select id="dueDays" name="dueDays" className="input" defaultValue="2">
              <option value="1">24 hours</option>
              <option value="2">2 days</option>
              <option value="3">3 days</option>
              <option value="7">1 week</option>
            </select>
          </div>
        </div>
      </div>
      <p className="text-sm text-muted">
        Next, you'll see the developer we recommend for this task and everyone else who can do it, with their hourly
        rates and reviews. You choose. Nothing is charged until you hire someone.
      </p>
      <ErrorNote error={state?.error} />
      <button className="btn-primary h-12 w-full" disabled={pending}>{pending ? "Finding developers…" : "See developers for this task"}</button>
    </form>
  );
}
