import { body, json } from "@/lib/api";
import { requestPasswordReset } from "@/lib/auth";

// POST { email } -> always { ok: true } (doesn't reveal whether the email has an account)
export async function POST(req: Request) {
  return json(await requestPasswordReset((await body(req)).email));
}
