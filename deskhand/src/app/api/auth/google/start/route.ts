import { NextResponse } from "next/server";
import { googleStart, userFromSessionToken } from "@/lib/auth";
import { config, googleEnabled } from "@/lib/config";

// GET ?role=CLIENT|DEVELOPER&return=<app url> -> redirects to Google's consent screen.
// `return` is only used by the app (deskhand://, exp://, or the app's web address).
// GET ?purpose=reauth -> for a signed-in person with a linked Google account: asks Google to confirm it's them again
// (used before turning on two-factor authentication). It does not log anyone in.
export async function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(`${config.siteUrl}/login?error=google-off`);
  const url = new URL(req.url);
  let reauthUserId: string | undefined;
  if (url.searchParams.get("purpose") === "reauth") {
    const session = req.headers.get("cookie")?.match(/(?:^|;\s*)dh_session=([^;]+)/)?.[1];
    const user = await userFromSessionToken(session);
    if (!user) return NextResponse.redirect(`${config.siteUrl}/login`);
    if (!user.googleId) return NextResponse.redirect(`${config.siteUrl}/account/2fa?error=${encodeURIComponent("This account has no Google sign-in linked.")}`);
    reauthUserId = user.id;
  }
  const { url: googleUrl, nonce } = googleStart(url.searchParams.get("role") ?? "CLIENT", url.searchParams.get("return"), reauthUserId);
  const res = NextResponse.redirect(googleUrl);
  res.cookies.set("dh_oauth", nonce, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 600 });
  return res;
}
