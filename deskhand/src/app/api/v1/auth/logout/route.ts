import { bearer, json } from "@/lib/api";
import { endSession } from "@/lib/auth";

// POST -> ends this session (the token stops working everywhere)
export async function POST(req: Request) {
  await endSession(bearer(req));
  return json({ ok: true });
}
