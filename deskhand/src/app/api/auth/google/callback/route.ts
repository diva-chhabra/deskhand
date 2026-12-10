import { NextResponse } from "next/server";
import { googleFinish, googleReauthFinish, googleReauthTarget, userFromSessionToken } from "@/lib/auth";
import { config } from "@/lib/config";

// Google sends the person back here. We finish sign-in, then either set the website cookie
// or hand the session token back to the app in the URL fragment (never sent to servers).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const cookieNonce = req.headers.get("cookie")?.match(/(?:^|;\s*)dh_oauth=([^;]+)/)?.[1];
  const fail = (msg: string) => NextResponse.redirect(`${config.siteUrl}/login?error=${encodeURIComponent(msg)}`);
  if (url.searchParams.get("error")) return fail("Google sign-in was cancelled.");

  const state = url.searchParams.get("state") ?? "";

  // Re-authentication before turning on 2FA: proves the Google account, never logs anyone in.
  if (googleReauthTarget(state)) {
    const session = req.headers.get("cookie")?.match(/(?:^|;\s*)dh_session=([^;]+)/)?.[1];
    const current = await userFromSessionToken(session);
    const back = (msg?: string) => NextResponse.redirect(`${config.siteUrl}/account/2fa${msg ? `?error=${encodeURIComponent(msg)}` : ""}`);
    if (!current) return fail("Log in again.");
    const done = await googleReauthFinish(url.searchParams.get("code") ?? "", state, cookieNonce, current.id);
    const res = back(done.ok ? undefined : done.error);
    if (done.ok) res.cookies.set("dh_reauth", done.reauthToken, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 5 * 60 });
    res.cookies.delete("dh_oauth");
    return res;
  }

  const r = await googleFinish(url.searchParams.get("code") ?? "", state, cookieNonce);
  if (!r.ok) return fail(r.error);

  if ("mfaRequired" in r) {
    // Google proved who they are, but they still owe the second factor.
    const res = r.returnTo
      ? NextResponse.redirect(`${r.returnTo}#mfa=${encodeURIComponent(r.mfaToken)}`)
      : NextResponse.redirect(`${config.siteUrl}/login/2fa`);
    if (!r.returnTo) res.cookies.set("dh_mfa", r.mfaToken, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 5 * 60 });
    res.cookies.delete("dh_oauth");
    return res;
  }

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
