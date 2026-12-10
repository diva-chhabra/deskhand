import Link from "next/link";
import { FIELDS } from "@/lib/catalog";

export default function Home() {
  return (
    <div className="space-y-14">
      <section className="max-w-2xl space-y-5">
        <h1 className="font-display text-5xl leading-[1.05] font-semibold tracking-tight">
          Small professional tasks, done by experts you choose.
        </h1>
        <p className="text-lg text-muted">
          Accountants, developers, planners, marketers and more. Describe what you need, see who we recommend and everyone else
          who can do it, with hourly rates and real reviews. You choose, and you pay only when you approve the finished work.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup?role=CLIENT" className="btn-primary h-12 px-6">Get started</Link>
          <Link href="/signup?role=DEVELOPER" className="btn-outline h-12 px-6">Work as a professional</Link>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Browse by category</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FIELDS.map((f) => (
            <Link key={f.key} href={`/tasks/new?field=${f.key}`} className="card flex flex-col gap-2 p-5 transition-colors hover:border-accent">
              <div className="font-semibold">{f.name}</div>
              <div className="text-sm text-muted">{f.blurb}</div>
              <ul className="mt-auto space-y-0.5 pt-2 text-sm">
                {f.tasks.slice(0, 3).map((t) => <li key={t.key}>· {t.name}</li>)}
              </ul>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1. Describe the task", "Pick a category, say what you need and what done looks like, and roughly how many hours."],
          ["2. Choose your professional", "We recommend one and show everyone else who fits: hourly rate, skills, reviews. Payment is held when you hire."],
          ["3. Approve the work", "They share the finished work. Two rounds of changes included. Approve to pay."],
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
