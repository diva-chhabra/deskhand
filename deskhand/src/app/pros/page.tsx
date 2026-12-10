import Link from "next/link";
import { FIELDS, field as findField, formatUSDShort } from "@/lib/catalog";
import { developerStats } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { Avatar, Rating } from "@/components/developer";
import { StackTags } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ProsPage({ searchParams }: { searchParams: Promise<{ field?: string }> }) {
  await requireUser();
  const cat = findField((await searchParams).field);
  const devs = (await developerStats())
    .filter((d) => d.approved && d.available && d.hourlyRateCents > 0)
    .filter((d) => !cat || d.stacks.some((s) => cat.skills.includes(s)))
    .sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Professionals</h1>
        <p className="text-muted">Everyone currently taking work, with their rates and reviews. Post a task to see who fits it best.</p>
      </div>
      <nav aria-label="Categories" className="flex flex-wrap gap-2">
        <Link href="/pros" className={`btn h-9 border text-sm ${!cat ? "border-ink bg-ink text-white" : "border-[#dcdcd6] bg-white"}`}>All</Link>
        {FIELDS.map((f) => (
          <Link key={f.key} href={`/pros?field=${f.key}`} className={`btn h-9 border text-sm ${cat?.key === f.key ? "border-ink bg-ink text-white" : "border-[#dcdcd6] bg-white"}`}>{f.name}</Link>
        ))}
      </nav>
      {devs.length === 0 && <p className="text-muted">Nobody approved in this category yet.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {devs.map((d) => (
          <Link key={d.id} href={`/pros/${d.id}`} className="card space-y-3 p-5 transition-colors hover:border-accent">
            <div className="flex items-start gap-3">
              <Avatar name={d.name} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2"><span className="font-semibold">{d.name}</span><span className="font-semibold">{formatUSDShort(d.hourlyRateCents)}/h</span></div>
                <div className="text-sm text-muted">{d.user.headline}</div>
                <Rating avg={d.avgRating} count={d.reviewCount} />
              </div>
            </div>
            <StackTags stacks={d.stacks} />
          </Link>
        ))}
      </div>
    </div>
  );
}
