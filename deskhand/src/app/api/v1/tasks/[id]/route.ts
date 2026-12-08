import { authed, error, json } from "@/lib/api";
import { getTaskFor, taskDetailJson } from "@/lib/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = authed<Ctx>(async (_req, user, { params }) => {
  const d = await getTaskFor(user, (await params).id);
  return d ? json({ task: taskDetailJson(user, d) }) : error("Task not found.", 404);
});
