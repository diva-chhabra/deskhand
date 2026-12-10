import { authed, error, json } from "@/lib/api";
import { resendVerification } from "@/lib/auth";

// POST -> emails a new confirmation link
export const POST = authed(async (_req, user) => {
  const r = await resendVerification(user);
  return r.ok ? json(r) : error(r.error);
});
