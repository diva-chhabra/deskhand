import { authed, error, json } from "@/lib/api";
import { getCandidates } from "@/lib/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

// GET -> { recommended, others[] } for the task's client. Each entry: developer card, cost, reasons.
export const GET = authed<Ctx>(async (_req, user, { params }) => {
  const list = await getCandidates(user, (await params).id);
  if (!list) return error("Task not found.", 404);
  return json({ recommended: list[0] ?? null, others: list.slice(1) });
});
