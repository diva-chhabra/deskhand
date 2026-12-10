import { authed, body, error, json } from "@/lib/api";
import { deleteAccount } from "@/lib/auth";

// POST { password } -> deletes the account (required by the App Store and UK GDPR)
export const POST = authed(async (req, user) => {
  const r = await deleteAccount(user, (await body(req)).password);
  return r.ok ? json({ ok: true }) : error(r.error);
});
