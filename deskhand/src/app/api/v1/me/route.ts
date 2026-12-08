import { authed, body, error, json } from "@/lib/api";
import { publicUser, updateProfile } from "@/lib/service";

export const GET = authed(async (_req, user) => json({ user: publicUser(user) }));

// POST { headline?, bio?, hourlyRate? (USD), stacks?, available? } -> { user }  (developers)
export const POST = authed(async (req, user) => {
  const r = await updateProfile(user, await body(req));
  return r.ok ? json({ user: publicUser(r.user) }) : error(r.error);
});
