import Link from "next/link";
import { formatUSD } from "@/lib/catalog";
import { listTasksFor, taskSummary } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { StackTags, StatusBadge } from "@/components/ui";

export const dynamic = "force-dynamic";

type Summary = ReturnType<typeof taskSummary>;

function timeAgo(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

function TaskRow({ t, right }: { t: Summary; right: React.ReactNode }) {
  return (
    <Link href={`/tasks/${t.id}`} className="card flex items-start justify-between gap-4 p-5 transition-colors hover:border-accent">
      <div className="min-w-0 space-y-2">
        <div className="font-semibold">{t.title}</div>
        <div className="text-sm text-muted">{t.fieldName} · {t.categoryName} · about {t.estimatedHours} h · updated {timeAgo(t.updatedAt)}</div>
        <StackTags stacks={t.stacks} />
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">{right}</div>
    </Link>
  );
}

export default async function TasksPage() {
  const user = await requireUser();
  const data = await listTasksFor(user);

  if (data.role === "CLIENT") {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-3xl font-semibold tracking-tight">My tasks</h1>
          <Link href="/tasks/new" className="btn-primary">Post a task</Link>
        </div>
        {data.tasks.length === 0 ? (
          <p className="text-muted">No tasks yet. Describe what you need and we'll show you who can do it.</p>
        ) : (
          <div className="space-y-3">
            {data.tasks.map((t) => (
              <TaskRow
                key={t.id}
                t={t}
                right={<><StatusBadge status={t.status} />{t.clientTotalCents != null && <span className="font-semibold">{formatUSD(t.clientTotalCents)}</span>}</>}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const section = (title: string, list: Summary[], empty?: string) => (
    <section className="space-y-3">
      <h2 className="font-semibold">{title} ({list.length})</h2>
      {list.length === 0 && empty && <p className="text-sm text-muted">{empty}</p>}
      {list.map((t) => (
        <TaskRow key={t.id} t={t} right={<><StatusBadge status={t.status} /><span className="font-semibold">{formatUSD(t.developerPayoutCents ?? 0)}</span><span className="text-xs text-muted">you receive</span></>} />
      ))}
    </section>
  );

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Clients hire you from your profile.</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">Your work</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/profile" className="btn-outline">Edit profile and rate</Link>
          <div className="card px-5 py-3 text-right">
            <div className="text-xs text-muted">Earned so far</div>
            <div className="font-display text-2xl font-semibold">{formatUSD(data.earnedCents)}</div>
          </div>
        </div>
      </div>
      {section("New offers", data.offers, "No offers right now. A complete profile with a clear rate gets picked more often.")}
      {section("In progress", data.active)}
      {data.done.length > 0 && section("Completed", data.done)}
    </div>
  );
}
