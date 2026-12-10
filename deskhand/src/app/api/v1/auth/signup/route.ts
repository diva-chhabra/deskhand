import { body, error, json } from "@/lib/api";
import { signUp } from "@/lib/auth";
import { publicUser } from "@/lib/service";

// POST { email, password, name, role, acceptTerms, hourlyRate?, headline?, stacks? } -> { token, user }
export async function POST(req: Request) {
  const r = await signUp(await body(req));
  if (!r.ok) return error(r.error);
  return json({ token: r.token, user: publicUser(r.user), ...(r.devLink && { devLink: r.devLink }) }, 201);
}
