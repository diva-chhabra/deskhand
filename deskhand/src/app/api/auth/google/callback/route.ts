import { NextResponse } from "next/server";
import { googleFinish } from "@/lib/auth";
import { config } from "@/lib/config";

// Google sends the person back here. We finish sign-in, then either set the website cookie
// or hand the session token back to the app in the URL fragment (never sent to servers).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const cookieNonce = req.headers.get("cookie")?.match(/(?:^|;\s*)dh_oauth=([^;]+)/)?.[1];
  const fail = (msg: string) => NextResponse.redirect(`${config.siteUrl}/login?error=${encodeURIComponent(msg)}`);
  if (url.searchParams.get("error")) return fail("Google sign-in was cancelled.");

  const r = await googleFinish(url.searchParams.get("code") ?? "", url.searchParams.get("state") ?? "", cookieNonce);
  if (!r.ok) return fail(r.error);

  const needsProfile = r.user.role === "DEVELOPER" && r.user.hourlyRateCents === 0;
  const res = r.returnTo
    ? NextResponse.redirect(`${r.returnTo}#token=${encodeURIComponent(r.token)}`)
    : NextResponse.redirect(`${config.siteUrl}${needsProfile ? "/profile?welcome=1" : "/tasks"}`);
  if (!r.returnTo) {
    res.cookies.set("dh_session", r.token, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 60 * 60 * 24 * config.sessionDays });
  }
  res.cookies.delete("dh_oauth");
  return res;
}
