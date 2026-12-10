import { json } from "@/lib/api";
import { googleEnabled } from "@/lib/config";

// GET -> which sign-in options are switched on, so the app can show or hide the Google button
export function GET() {
  return json({ google: googleEnabled() });
}
