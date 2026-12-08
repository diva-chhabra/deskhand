import { authed, body, error, json } from "@/lib/api";
import { getTaskFor, postReview, taskDetailJson } from "@/lib/service";

type Ctx = { params: Promise<{ id: string }> };

// POST { rating: 1-5, body? } -> { task }
export const POST = authed<Ctx>(async (req, user, { params }) => {
  const id = (await params).id;
  const b = await body(req);
  const r = await postReview(user, id, b.rating, b.body);
  if (!r.ok) return error(r.error);
  const d = await getTaskFor(user, id);
  return d ? json({ task: taskDetailJson(user, d) }) : json({ ok: true });
});
