import Link from "next/link";
import { formatUSDShort } from "@/lib/catalog";
import { developerStats } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { Avatar, Rating } from "@/components/developer";
import { StackTags } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DevelopersPage() {
  await requireUser();
  const devs = (await developerStats()).filter((d) => d.available && d.hourlyRateCents > 0).sort((a, b) => (b.avgRating ?? 0) - (a.avgRating ?? 0));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">Developers</h1>
        <p className="text-muted">Everyone currently taking work, with their rates and reviews. Post a task to see who fits it best.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {devs.map((d) => (
          <Link key={d.id} href={`/developers/${d.id}`} className="card space-y-3 p-5 transition-colors hover:border-accent">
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
