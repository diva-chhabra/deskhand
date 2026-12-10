import Link from "next/link";
import { notFound } from "next/navigation";
import { formatUSD, formatUSDShort } from "@/lib/catalog";
import { adminOverview } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { StackTags } from "@/components/ui";
import { adminResolveDispute, adminSetDeveloper } from "../actions";

export const dynamic = "force-dynamic";

type Dev = NonNullable<Awaited<ReturnType<typeof adminOverview>>>["pending"][number];

function DevRow({ d, actions }: { d: Dev; actions: ("APPROVED" | "REJECTED" | "PENDING")[] }) {
  const label = { APPROVED: "Approve", REJECTED: "Reject", PENDING: "Move to pending" };
  return (
    <div className="card flex flex-wrap items-start justify-between gap-4 p-5">
      <div className="min-w-0 flex-1 space-y-1">
        <Link href={`/pros/${d.id}`} className="font-semibold">{d.name}</Link>
        <div className="text-sm text-muted">{d.email} · {d.emailVerified ? "email confirmed" : "email NOT confirmed"} · joined {d.createdAt.slice(0, 10)}</div>
        <div className="text-sm">{d.headline || "No headline"} · {d.hourlyRateCents ? `${formatUSDShort(d.hourlyRateCents)}/h` : "no rate yet"} · {d.completedCount} delivered</div>
        <StackTags stacks={d.stacks} />
        {d.bio && <p className="text-sm text-muted">{d.bio}</p>}
      </div>
      <div className="flex gap-2">
        {actions.map((s) => (
          <form key={s} action={adminSetDeveloper}>
            <input type="hidden" name="id" value={d.id} />
            <input type="hidden" name="status" value={s} />
            <button className={s === "APPROVED" ? "btn-primary" : "btn-outline"}>{label[s]}</button>
          </form>
        ))}
      </div>
    </div>
  );
}

export default async function AdminPage() {
  const user = await requireUser();
  const data = await adminOverview(user);
  if (!data) notFound();
  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Admin</h1>
        <p className="text-muted">Approve professionals before clients can see them, and settle disputes.</p>
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Professionals waiting for review ({data.pending.length})</h2>
        <p className="text-sm text-muted">Check their qualifications (for example ACCA or ICAEW membership for accountants), work history or portfolio, and consider a short paid trial task before approving.</p>
        {data.pending.length === 0 && <p className="text-sm text-muted">Nobody waiting.</p>}
        {data.pending.map((d) => <DevRow key={d.id} d={d} actions={["APPROVED", "REJECTED"]} />)}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Disputes ({data.disputes.length})</h2>
        {data.disputes.length === 0 && <p className="text-sm text-muted">No open disputes.</p>}
        {data.disputes.map((t) => (
          <div key={t.id} className="card flex flex-wrap items-start justify-between gap-4 p-5">
            <div className="space-y-1">
              <Link href={`/tasks/${t.id}`} className="font-semibold">{t.title}</Link>
              <div className="text-sm text-muted">{t.clientName} vs {t.developerName} · {formatUSD(t.priceCents)}</div>
              {t.prUrl && <a href={t.prUrl} target="_blank" rel="noreferrer" className="text-sm">{t.prUrl}</a>}
            </div>
            <div className="flex gap-2">
              {(["release", "refund"] as const).map((o) => (
                <form key={o} action={adminResolveDispute}>
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="outcome" value={o} />
                  <button className={o === "release" ? "btn-primary" : "btn-outline"}>{o === "release" ? "Pay professional" : "Refund client"}</button>
                </form>
              ))}
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Approved professionals ({data.approved.length})</h2>
        {data.approved.map((d) => <DevRow key={d.id} d={d} actions={["PENDING"]} />)}
      </section>
      {data.rejected.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Rejected ({data.rejected.length})</h2>
          {data.rejected.map((d) => <DevRow key={d.id} d={d} actions={["APPROVED"]} />)}
        </section>
      )}
    </div>
  );
}
