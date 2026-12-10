"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { leaveReview, sendMessage, taskAction } from "../../actions";
import { MAX_REVISIONS } from "@/lib/tasks";
import { ErrorNote } from "@/components/ui";

function ActionButton({ type, label, className, extra }: { type: string; label: string; className: string; extra?: React.ReactNode }) {
  return (
    <>
      {extra}
      <button name="type" value={type} className={`${className} w-full`}>{label}</button>
    </>
  );
}

export function TaskActions(props: { taskId: string; status: string; isClient: boolean; isDeveloper: boolean; revisionsUsed: number }) {
  const { taskId, status, isClient, isDeveloper, revisionsUsed } = props;
  const [state, action, pending] = useActionState(taskAction.bind(null, taskId), undefined);

  let controls: React.ReactNode = null;
  if (isDeveloper && status === "OFFERED") {
    controls = (
      <div className="space-y-2">
        <p className="text-sm">You've been hired for this task. Accept to start, or decline so the client can choose someone else.</p>
        <ActionButton type="accept" label="Accept task" className="btn-primary" />
        <ActionButton type="decline" label="Decline" className="btn-outline" />
      </div>
    );
  } else if (isDeveloper && (status === "CLAIMED" || status === "CHANGES_REQUESTED")) {
    controls = (
      <>
        <label htmlFor="prUrl" className="label">Link to the finished work</label>
        <input id="prUrl" name="prUrl" className="input mb-3" placeholder="e.g. a shared Google Drive file, or a GitHub pull request" required />
        <ActionButton type="submit" label={status === "CHANGES_REQUESTED" ? "Submit revision" : "Submit for review"} className="btn-primary" />
      </>
    );
  } else if (isClient && status === "SUBMITTED") {
    const left = MAX_REVISIONS - revisionsUsed;
    controls = (
      <div className="space-y-2">
        <ActionButton type="approve" label="Approve and pay" className="btn-primary" />
        {left > 0 ? (
          <ActionButton type="requestChanges" label={`Request changes (${left} left)`} className="btn-outline" />
        ) : (
          <ActionButton type="dispute" label="Open a dispute" className="btn-outline" />
        )}
      </div>
    );
  } else if (isClient && (status === "OPEN" || status === "OFFERED")) {
    controls = (
      <div className="space-y-2">
        {status === "OFFERED" && <p className="text-sm text-muted">Waiting for the professional to accept. You'll be refunded if they decline.</p>}
        <ActionButton type="cancel" label={status === "OFFERED" ? "Cancel and refund" : "Cancel task"} className="btn-outline" />
      </div>
    );
  }

  if (!controls) return null;
  return (
    <form action={action} className="card space-y-2 p-5" aria-busy={pending}>
      <fieldset disabled={pending} className="space-y-2">{controls}</fieldset>
      <ErrorNote error={state?.error} />
    </form>
  );
}

/** "Hire" button on a professional's card. */
export function HireButton({ taskId, developerId, name, primary }: { taskId: string; developerId: string; name: string; primary?: boolean }) {
  const [state, action, pending] = useActionState(taskAction.bind(null, taskId), undefined);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="developerId" value={developerId} />
      <button name="type" value="hire" className={primary ? "btn-primary" : "btn-dark"} disabled={pending}>
        {pending ? "Hiring…" : `Hire ${name}`}
      </button>
      {state?.error && <span role="alert" className="text-xs text-red-800">{state.error}</span>}
    </form>
  );
}

type Msg = { id: string; body: string; system: boolean; authorId: string | null; authorName: string | null; at: string };

export function ChatBox({ taskId, meId, messages }: { taskId: string; meId: string; messages: Msg[] }) {
  const [state, action, pending] = useActionState(sendMessage.bind(null, taskId), undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [lastCount, setLastCount] = useState(messages.length);

  // Clear the box after a successful send.
  useEffect(() => {
    if (messages.length > lastCount) {
      formRef.current?.reset();
      setLastCount(messages.length);
    }
  }, [messages.length, lastCount]);

  return (
    <section className="card p-5">
      <h2 className="mb-4 font-semibold">Messages</h2>
      <ol className="mb-4 space-y-3">
        {messages.map((m) =>
          m.system ? (
            <li key={m.id} className="text-center text-xs text-muted">{m.body}</li>
          ) : (
            <li key={m.id} className={`flex ${m.authorId === meId ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.authorId === meId ? "bg-ink text-white" : "border border-line bg-ground"}`}>
                {m.authorId !== meId && <div className="mb-0.5 text-xs font-semibold">{m.authorName}</div>}
                <p className="whitespace-pre-line">{m.body}</p>
              </div>
            </li>
          ),
        )}
      </ol>
      <form ref={formRef} action={action} className="flex gap-2">
        <label htmlFor="body" className="sr-only">Message</label>
        <input id="body" name="body" className="input" placeholder="Write a message. Never paste secrets here." autoComplete="off" />
        <button className="btn-dark" disabled={pending}>Send</button>
      </form>
      <div className="mt-2"><ErrorNote error={state?.error} /></div>
    </section>
  );
}

export function ReviewForm({ taskId, who }: { taskId: string; who: string }) {
  const [state, action, pending] = useActionState(leaveReview.bind(null, taskId), undefined);
  const [rating, setRating] = useState(5);
  return (
    <form action={action} className="card space-y-3 p-5">
      <div className="font-semibold">How did {who} do?</div>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            className={`h-11 w-11 text-2xl ${n <= rating ? "text-amber-500" : "text-slate-300"}`}
          >
            ★
          </button>
        ))}
      </div>
      <input type="hidden" name="rating" value={rating} />
      <textarea name="body" rows={3} className="input" placeholder="Optional: what went well?" aria-label="Review" />
      <ErrorNote error={state?.error} />
      <button className="btn-primary w-full" disabled={pending}>Submit review</button>
    </form>
  );
}
