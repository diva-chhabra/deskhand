import { STATUS_LABEL, type TaskStatus } from "@/lib/tasks";

const STATUS_STYLE: Record<TaskStatus, string> = {
  OPEN: "bg-amber-50 text-amber-800",
  OFFERED: "bg-violet-50 text-violet-800",
  CLAIMED: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-accent-soft text-accent-dark",
  CHANGES_REQUESTED: "bg-orange-50 text-orange-800",
  APPROVED: "bg-emerald-50 text-emerald-800",
  DISPUTED: "bg-red-50 text-red-800",
  CANCELLED: "bg-slate-100 text-slate-500",
};

export function StatusBadge({ status }: { status: string }) {
  const s = status as TaskStatus;
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[s] ?? ""}`}>
      {STATUS_LABEL[s] ?? status}
    </span>
  );
}

export function StackTags({ stacks }: { stacks: string[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {stacks.map((s) => (
        <span key={s} className="rounded-md bg-[#f0f0ec] px-2 py-0.5 font-mono text-xs">{s}</span>
      ))}
    </div>
  );
}

/** Checkbox chips; submits each checked value as `name` (default "stacks", i.e. skills). */
export function StackPicker({ options, selected = [], name = "stacks" }: { options: readonly string[]; selected?: string[]; name?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((s) => (
        <label key={s} className="cursor-pointer">
          <input type="checkbox" name={name} value={s} defaultChecked={selected.includes(s)} className="peer sr-only" />
          <span className="inline-flex h-9 items-center rounded-full border border-[#dcdcd6] bg-white px-3.5 text-sm font-medium peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
            {s}
          </span>
        </label>
      ))}
    </div>
  );
}

/** All skills, grouped by category, each group folding open. Submits checked values as `stacks`. */
export function SkillPicker({ fields, selected = [] }: { fields: { key: string; name: string; skills: string[] }[]; selected?: string[] }) {
  const chosen = new Set(selected);
  return (
    <div className="space-y-2">
      {fields.map((f) => {
        const count = f.skills.filter((s) => chosen.has(s)).length;
        return (
          <details key={f.key} open={count > 0} className="rounded-xl border border-line bg-white px-4 py-2">
            <summary className="cursor-pointer py-1 text-sm font-semibold">
              {f.name} {count > 0 && <span className="ml-1 rounded-full bg-accent-soft px-2 text-xs text-accent-dark">{count}</span>}
            </summary>
            <div className="pt-2 pb-1">
              <StackPicker options={f.skills} selected={selected} name="stacks" />
            </div>
          </details>
        );
      })}
    </div>
  );
}

export function ErrorNote({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
      {error}
    </p>
  );
}
