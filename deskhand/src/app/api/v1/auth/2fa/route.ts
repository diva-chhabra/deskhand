import { body, error, json } from "@/lib/api";
import { completeMfa } from "@/lib/auth";
import { publicUser } from "@/lib/service";

// POST { mfaToken, code } -> { token, user }. `code` is the 6-digit app code or a backup code.
export async function POST(req: Request) {
  const b = await body(req);
  const r = await completeMfa(String(b.mfaToken ?? ""), b.code);
  if (!r.ok) return error(r.error, r.error.startsWith("Too many") ? 429 : 401);
  return json({ token: r.token, user: publicUser(r.user) });
}
