import { authed, error, json } from "@/lib/api";
import { getDeveloperProfile } from "@/lib/service";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

// GET -> { developer } with rate, stacks, rating, delivered count, bio and reviews.
export const GET = authed<Ctx>(async (_req, _user, { params }) => {
  const dev = await getDeveloperProfile((await params).id);
  return dev ? json({ developer: dev }) : error("Developer not found.", 404);
});
