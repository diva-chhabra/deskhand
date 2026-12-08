import Link from "next/link";
import { formatUSD, formatUSDShort } from "@/lib/catalog";
import { StackTags } from "./ui";

export type DevCard = {
  id: string;
  name: string;
  headline: string;
  stacks: string[];
  hourlyRateCents: number;
  yearsExperience: number;
  avgRating: number | null;
  reviewCount: number;
  completedCount: number;
};

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-display font-semibold text-accent-dark"
    >
      {initials}
    </span>
  );
}

export function Rating({ avg, count }: { avg: number | null; count: number }) {
  if (avg == null) return <span className="text-sm text-muted">New, no reviews yet</span>;
  return (
    <span className="text-sm">
      <span className="text-amber-500" aria-hidden>★</span> <span className="font-semibold">{avg.toFixed(1)}</span>{" "}
      <span className="text-muted">({count} review{count === 1 ? "" : "s"})</span>
    </span>
  );
}

/** One developer as shown when choosing who to hire. `children` holds the hire button. */
export function DeveloperChoice(props: {
  dev: DevCard;
  costCents: number;
  totalCents: number;
  hours: number;
  withinBudget: boolean | null;
  reasons?: string[];
  recommended?: boolean;
  children?: React.ReactNode;
}) {
  const { dev, costCents, totalCents, hours, withinBudget, reasons, recommended, children } = props;
  return (
    <div className={`card space-y-4 p-5 ${recommended ? "border-2 border-accent" : ""}`}>
      {recommended && <div className="text-xs font-semibold tracking-wide text-accent-dark">RECOMMENDED FOR THIS TASK</div>}
      <div className="flex items-start gap-4">
        <Avatar name={dev.name} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Link href={`/developers/${dev.id}`} className="font-semibold hover:underline">{dev.name}</Link>
            <span className="font-display text-lg font-semibold">{formatUSDShort(dev.hourlyRateCents)}/h</span>
          </div>
          <div className="text-sm text-muted">{dev.headline}{dev.yearsExperience ? ` · ${dev.yearsExperience} yrs` : ""}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Rating avg={dev.avgRating} count={dev.reviewCount} />
            <span className="text-sm text-muted">{dev.completedCount} delivered</span>
          </div>
        </div>
      </div>
      <StackTags stacks={dev.stacks} />
      {reasons && reasons.length > 0 && (
        <ul className="space-y-1 text-sm">
          {reasons.map((r) => (
            <li key={r} className="flex gap-2"><span className="text-emerald-700" aria-hidden>✓</span>{r}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="text-sm">
          <span className="font-semibold">{formatUSD(totalCents)}</span>{" "}
          <span className="text-muted">for {hours} h incl. fee ({formatUSD(costCents)} + 10%)</span>
          {withinBudget === false && <span className="ml-2 rounded bg-orange-50 px-1.5 py-0.5 text-xs font-semibold text-orange-800">Over budget</span>}
        </div>
        <div className="flex gap-2">
          <Link href={`/developers/${dev.id}`} className="btn-outline">Profile</Link>
          {children}
        </div>
      </div>
    </div>
  );
}
