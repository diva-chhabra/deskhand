// Website sessions: the session token lives in an httpOnly cookie. The app sends the same kind
// of token as `Authorization: Bearer <token>` (see api.ts). Both are checked against the database.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@/db/schema";
import { endSession, userFromSessionToken } from "./auth";
import { config } from "./config";

const COOKIE = "dh_session";

export async function setSession(token: string) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    path: "/",
    maxAge: 60 * 60 * 24 * config.sessionDays,
  });
}

const MFA_COOKIE = "dh_mfa";

/** Holds the "password was right, now enter your code" token for up to 5 minutes. */
export async function setMfaToken(token: string) {
  (await cookies()).set(MFA_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: config.isProduction, path: "/", maxAge: 5 * 60 });
}
export async function getMfaToken() {
  return (await cookies()).get(MFA_COOKIE)?.value;
}
export async function clearMfaToken() {
  (await cookies()).delete(MFA_COOKIE);
}

const REAUTH_COOKIE = "dh_reauth";

/** One-time proof from a fresh Google sign-in, kept for 5 minutes. */
export async function getReauthToken() {
  return (await cookies()).get(REAUTH_COOKIE)?.value;
}
export async function clearReauthToken() {
  (await cookies()).delete(REAUTH_COOKIE);
}

export async function clearSession() {
  const jar = await cookies();
  await endSession(jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  return userFromSessionToken((await cookies()).get(COOKIE)?.value);
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
