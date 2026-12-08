import { authed, body, error, json } from "@/lib/api";
import { getTaskFor, postMessage, taskDetailJson } from "@/lib/service";

type Ctx = { params: Promise<{ id: string }> };

// POST { body } -> { task }
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const id = (await params).id;
  const r = await postMessage(user, id, (await body(req)).body);
  if (!r.ok) return error(r.error);
  const d = await getTaskFor(user, id);
  return d ? json({ task: taskDetailJson(user, d) }) : json({ ok: true });
});
