import { authed, body, error, json } from "@/lib/api";
import { getTaskFor, performTaskAction, taskDetailJson } from "@/lib/service";

type Ctx = { params: Promise<{ id: string }> };

// POST { type: "hire", developerId } | { type: "accept" | "decline" | "requestChanges" | "approve" | "dispute" | "cancel" }
//    | { type: "submit", prUrl } -> { task }
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const id = (await params).id;
  const b = await body(req);
  const r = await performTaskAction(user, id, { type: String(b.type ?? ""), prUrl: b.prUrl, developerId: b.developerId });
  if (!r.ok) return error(r.error, 409);
  const d = await getTaskFor(user, id);
  return d ? json({ task: taskDetailJson(user, d) }) : json({ ok: true });
});
