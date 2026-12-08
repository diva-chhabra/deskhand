import { authed, body, error, json } from "@/lib/api";
import { createTask, listTasksFor } from "@/lib/service";

export const dynamic = "force-dynamic";

// GET -> client: { role, tasks[] } | developer: { role, active[], feed[], earnedCents }
export const GET = authed(async (_req, user) => json(await listTasksFor(user)));

// POST { title, category, description, acceptance, stacks[], price (USD), dueDays } -> { id }
export const POST = authed(async (req, user) => {
  const r = await createTask(user, await body(req));
  return r.ok ? json({ id: r.id }, 201) : error(r.error);
});
