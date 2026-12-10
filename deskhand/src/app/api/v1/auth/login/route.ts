import { body, error, json } from "@/lib/api";
import { logIn } from "@/lib/auth";
import { publicUser } from "@/lib/service";

// POST { email, password } -> { token, user }, or { mfaRequired: true, mfaToken } when the account has 2FA
export async function POST(req: Request) {
  const r = await logIn(await body(req));
  if (!r.ok) return error(r.error, r.error.startsWith("Too many") ? 429 : 401);
  // With 2FA on there is no token yet: send { mfaToken, code } to /api/v1/auth/2fa to finish.
  if ("mfaRequired" in r) return json({ mfaRequired: true, mfaToken: r.mfaToken });
  return json({ token: r.token, user: publicUser(r.user) });
}
