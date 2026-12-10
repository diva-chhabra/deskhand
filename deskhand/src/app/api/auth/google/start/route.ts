import { NextResponse } from "next/server";
import { googleStart } from "@/lib/auth";
import { config, googleEnabled } from "@/lib/config";

// GET ?role=CLIENT|DEVELOPER&return=<app url> -> redirects to Google's consent screen.
// `return` is only used by the app (deskhand://, exp://, or the app's web address).
export function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(`${config.siteUrl}/login?error=google-off`);
  const url = new URL(req.url);
  const { url: googleUrl, nonce } = googleStart(url.searchParams.get("role") ?? "CLIENT", url.searchParams.get("return"));
  const res = NextResponse.redirect(googleUrl);
  res.cookies.set("dh_oauth", nonce, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 600 });
  return res;
}
