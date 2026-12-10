import { notFound } from "next/navigation";
import { catalogItem, fieldOfTask, formatUSD, formatUSDShort, parseStacks } from "@/lib/catalog";
import { getCandidates, getTaskFor } from "@/lib/service";
import { requireUser } from "@/lib/session";
import { MAX_REVISIONS, computeFees } from "@/lib/tasks";
import { DeveloperChoice } from "@/components/developer";
import { StackTags, StatusBadge } from "@/components/ui";
import { ChatBox, HireButton, ReviewForm, TaskActions } from "./TaskControls";

export const dynamic = "force-dynamic";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const d = await getTaskFor(user, id);
  if (!d) notFound();
  const { task, isClient, isDeveloper } = d;

  const candidates = isClient && task.status === "OPEN" ? (await getCandidates(user, id)) ?? [] : [];
  const fees = task.priceCents > 0 ? computeFees(task.priceCents) : null;
  const myReview = task.reviews.find((r) => r.authorId === user.id);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={task.status} />
          <span className="text-sm text-muted">{fieldOfTask(task.category)?.name} · {catalogItem(task.category)?.name} · about {task.estimatedHours} h{task.budgetCents ? ` · budget ${formatUSDShort(task.budgetCents)}` : ""}</span>
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{task.title}</h1>
        <StackTags stacks={parseStacks(task.stacks)} />
      </div>

      {candidates.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Choose your {fieldOfTask(task.category)?.pro.toLowerCase() ?? "professional"}</h2>
            <p className="text-sm text-muted">Our pick is first, based on skills, reviews, track record and price. Everyone below can do it too.</p>
          </div>
          {candidates.map((c, i) => (
            <div key={c.developer.id} className="space-y-4">
              {i === 1 && <h3 className="pt-2 font-semibold">Other professionals who can do this ({candidates.length - 1})</h3>}
              <DeveloperChoice
                dev={c.developer}
                costCents={c.estimatedCostCents}
                totalCents={c.clientTotalCents}
                hours={task.estimatedHours}
                withinBudget={c.withinBudget}
                reasons={i === 0 ? c.reasons : undefined}
                recommended={i === 0}
              >
                <HireButton taskId={task.id} developerId={c.developer.id} name={c.developer.name.split(" ")[0]} primary={i === 0} />
              </DeveloperChoice>
            </div>
          ))}
        </section>
      )}
      {isClient && task.status === "OPEN" && candidates.length === 0 && (
        <p className="card p-5 text-muted">Nobody available has these skills yet. Try choosing fewer or related skills, or check back soon.</p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card space-y-4 p-6">
            <div>
              <h2 className="label">The problem</h2>
              <p className="whitespace-pre-line text-[15px]">{task.description}</p>
            </div>
            <div>
              <h2 className="label">Done when</h2>
              <p className="whitespace-pre-line text-[15px]">{task.acceptance}</p>
            </div>
          </section>

          {task.prUrl && (
            <section className="card space-y-1 border-accent p-5">
              <div className="text-xs font-semibold tracking-wide text-accent-dark">DELIVERED WORK</div>
              <a href={task.prUrl} target="_blank" rel="noreferrer" className="break-all font-mono text-sm text-accent hover:underline">{task.prUrl}</a>
              <div className="text-xs text-muted">Revisions used: {task.revisionsUsed} of {MAX_REVISIONS}</div>
            </section>
          )}

          {task.developer ? (
            <ChatBox
              taskId={task.id}
              meId={user.id}
              messages={task.messages.map((m) => ({ id: m.id, body: m.body, system: m.system, authorId: m.authorId, authorName: m.author?.name ?? null, at: m.createdAt.toISOString() }))}
            />
          ) : (
            <ul className="space-y-1 text-sm text-muted">
              {task.messages.map((m) => <li key={m.id}>· {m.body}</li>)}
            </ul>
          )}
        </div>

        <aside className="space-y-4">
          {fees && (
            <div className="card space-y-2 p-5 text-sm">
              <div className="text-xs text-muted">{task.estimatedHours} h at {formatUSDShort(task.hourlyRateCents ?? 0)}/h</div>
              {isDeveloper ? (
                <>
                  <div className="flex justify-between"><span>Task price</span><span>{formatUSD(fees.priceCents)}</span></div>
                  <div className="flex justify-between text-muted"><span>Deskhand fee (10%)</span><span>−{formatUSD(fees.developerFeeCents)}</span></div>
                  <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>You receive</span><span>{formatUSD(fees.developerPayoutCents)}</span></div>
                </>
              ) : (
                <>
                  <div className="flex justify-between"><span>Task price</span><span>{formatUSD(fees.priceCents)}</span></div>
                  <div className="flex justify-between text-muted"><span>Service fee (10%)</span><span>{formatUSD(fees.clientFeeCents)}</span></div>
                  <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total</span><span>{formatUSD(fees.clientTotalCents)}</span></div>
                </>
              )}
              <div className="pt-1 text-xs text-muted">Escrow: {task.payment?.status.toLowerCase() ?? "none"}</div>
            </div>
          )}

          <div className="card space-y-1 p-5 text-sm">
            <div><span className="text-muted">Client:</span> {task.client.name}</div>
            <div><span className="text-muted">Professional:</span> {task.developer ? task.developer.name : "not chosen yet"}</div>
            {task.dueAt && <div><span className="text-muted">Due:</span> {task.dueAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div>}
          </div>

          <TaskActions taskId={task.id} status={task.status} isClient={isClient} isDeveloper={isDeveloper} revisionsUsed={task.revisionsUsed} />

          {task.status === "APPROVED" && !myReview && <ReviewForm taskId={task.id} who={isClient ? task.developer!.name : task.client.name} />}
          {myReview && <p className="text-sm text-muted">You rated this task {myReview.rating}/5. Thanks.</p>}
        </aside>
      </div>
    </div>
  );
}
