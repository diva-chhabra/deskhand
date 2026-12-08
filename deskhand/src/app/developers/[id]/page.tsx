import { notFound } from "next/navigation";
import { formatUSDShort } from "@/lib/catalog";
import { getDeveloperProfile } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { Avatar, Rating } from "@/components/developer";
import { StackTags } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DeveloperPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const dev = await getDeveloperProfile((await params).id);
  if (!dev) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-start gap-5">
        <Avatar name={dev.name} size={72} />
        <div className="min-w-0 flex-1 space-y-2">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{dev.name}</h1>
          <p className="text-muted">{dev.headline}{dev.yearsExperience ? ` · ${dev.yearsExperience} years experience` : ""}</p>
          <div className="flex flex-wrap items-center gap-4">
            <Rating avg={dev.avgRating} count={dev.reviewCount} />
            <span className="text-sm text-muted">{dev.completedCount} tasks delivered</span>
            {!dev.available && <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">Not taking work</span>}
          </div>
        </div>
        <div className="card px-5 py-3 text-right">
          <div className="text-xs text-muted">Hourly rate</div>
          <div className="font-display text-2xl font-semibold">{formatUSDShort(dev.hourlyRateCents)}</div>
        </div>
      </div>
      <StackTags stacks={dev.stacks} />
      {dev.bio && <p className="whitespace-pre-line text-[15px] leading-relaxed">{dev.bio}</p>}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Reviews ({dev.reviews.length})</h2>
        {dev.reviews.length === 0 && <p className="text-muted">No reviews yet.</p>}
        {dev.reviews.map((r) => (
          <div key={r.id} className="card space-y-1 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-amber-500" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-slate-300">{"★".repeat(5 - r.rating)}</span></span>
              <span className="text-xs text-muted">{r.createdAt.slice(0, 10)}</span>
            </div>
            {r.body && <p className="text-[15px]">{r.body}</p>}
            <p className="text-xs text-muted">{r.authorName} · {r.category}: {r.taskTitle}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
