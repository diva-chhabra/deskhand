import { body, error, json } from "@/lib/api";
import { logIn } from "@/lib/auth";
import { publicUser } from "@/lib/service";

// POST { email, password } -> { token, user }
export async function POST(req: Request) {
  const r = await logIn(await body(req));
  if (!r.ok) return error(r.error, r.error.startsWith("Too many") ? 429 : 401);
  return json({ token: r.token, user: publicUser(r.user) });
}
