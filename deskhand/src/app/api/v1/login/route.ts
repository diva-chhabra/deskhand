import { body, error, json } from "@/lib/api";
import { loginOrSignup, publicUser } from "@/lib/service";
import { encodeSession } from "@/lib/session";

// POST { email, name, role, stacks[] } -> { token, user }
export async function POST(req: Request) {
  const r = await loginOrSignup(await body(req));
  if (!r.ok) return error(r.error);
  return json({ token: encodeSession(r.user.id), user: publicUser(r.user) });
}
