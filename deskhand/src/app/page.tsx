import Link from "next/link";
import { CATALOG, formatUSDShort } from "@/lib/catalog";

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="max-w-2xl space-y-5">
        <h1 className="font-display text-5xl leading-[1.05] font-semibold tracking-tight">
          Small dev tasks, done as pull requests.
        </h1>
        <p className="text-lg text-muted">
          Describe what you need. See the developer we recommend, plus everyone else who can do it, with hourly
          rates and real reviews. You choose, they deliver a pull request, and you pay only when you approve it.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login?role=CLIENT" className="btn-primary h-12 px-6">Post a task</Link>
          <Link href="/login?role=DEVELOPER" className="btn-outline h-12 px-6">Work as a developer</Link>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Popular tasks and typical cost</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATALOG.map((c) => (
            <Link key={c.key} href={`/tasks/new?category=${c.key}`} className="card p-5 transition-colors hover:border-accent">
              <div className="font-semibold">{c.name}</div>
              <div className="mt-1 text-sm text-muted">
                {formatUSDShort(c.minCents)}–{formatUSDShort(c.maxCents)} · {c.effort}
              </div>
              <div className="mt-3 text-sm">e.g. {c.example}</div>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1. Describe the task", "What's wrong, what done looks like, your stack and a rough number of hours."],
          ["2. Choose your developer", "We recommend one and show you every other fit: hourly rate, skills, reviews. Payment goes into escrow when you hire."],
          ["3. Approve the PR", "Review the pull request. Two rounds of changes included. Approve to pay."],
        ].map(([t, d]) => (
          <div key={t} className="space-y-1">
            <div className="font-semibold">{t}</div>
            <p className="text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
