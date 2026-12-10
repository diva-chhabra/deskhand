// Real accounts: sign-up, login, sessions, email verification, password reset, Google sign-in
// and account deletion. Used by both the website (cookie) and the app (Bearer token).

import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import { authTokens, loginFailures, sessions, tasks, users, type User } from "@/db/schema";
import { knownSkills } from "./catalog";
import { config, sessionSecret } from "./config";
import { hashPassword, hmac, passwordProblem, randomToken, safeEqual, sha256, verifyPassword } from "./crypto";
import { db } from "./db";
import { emails, sendEmail } from "./email";

export type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

/** In local development without an email service, links are handed back so you can click them. */
const exposeDevLinks = () => !config.resendApiKey && (!config.isProduction || config.showDevLinks);

const HOUR = 3600_000;
const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * 60_000;

export const isAdmin = (u: Pick<User, "email">) => config.adminEmails.includes(u.email.toLowerCase());

// ---------- Sessions ----------

export async function createSession(userId: string): Promise<string> {
  const token = randomToken();
  await db.insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + config.sessionDays * 24 * HOUR) });
  return token;
}

export async function userFromSessionToken(token: string | undefined | null): Promise<User | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const row = await db.query.sessions.findFirst({ where: and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())) });
  if (!row) return null;
  const user = await db.query.users.findFirst({ where: and(eq(users.id, row.userId), isNull(users.deletedAt)) });
  return user ?? null;
}

export async function endSession(token: string | undefined | null) {
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
}

async function endAllSessions(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

// ---------- Sign up and log in ----------

const SignUpSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string(),
  name: z.string().trim().min(2, "Enter your name.").max(80),
  role: z.enum(["CLIENT", "DEVELOPER"]),
  acceptTerms: z.coerce.boolean().refine((v) => v, "Please accept the terms and privacy policy."),
  hourlyRate: z.coerce.number().optional(),
  headline: z.string().trim().max(80).optional(),
  stacks: z.array(z.string()).default([]),
});

export type AuthOk = { ok: true; user: User; token: string; devLink?: string };

export async function signUp(input: unknown): Promise<AuthOk | Fail> {
  const parsed = SignUpSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;
  const weak = passwordProblem(d.password);
  if (weak) return fail(weak);
  if (d.role === "DEVELOPER") {
    d.stacks = knownSkills(d.stacks);
    if (d.stacks.length === 0) return fail("Pick at least one skill.");
    if (!d.hourlyRate || d.hourlyRate < 20 || d.hourlyRate > 500) return fail("Set an hourly rate between $20 and $500.");
  }
  const existing = await db.query.users.findFirst({ where: eq(users.email, d.email) });
  if (existing) return fail("An account with this email already exists. Log in instead, or reset your password.");

  const [user] = await db
    .insert(users)
    .values({
      email: d.email,
      name: d.name,
      role: d.role,
      passwordHash: await hashPassword(d.password),
      stacks: d.stacks.join(","),
      headline: d.headline ?? "",
      hourlyRateCents: d.role === "DEVELOPER" ? Math.round(d.hourlyRate! * 100) : 0,
      // Early beta without an email domain: accounts count as confirmed straight away.
      emailVerifiedAt: config.requireEmailVerification ? null : new Date(),
    })
    .returning();
  const token = await createSession(user.id);
  if (!config.requireEmailVerification) return { ok: true, user, token };
  const link = await sendVerification(user);
  return { ok: true, user, token, ...(exposeDevLinks() && { devLink: link }) };
}

export async function logIn(input: { email?: unknown; password?: unknown }): Promise<AuthOk | Fail> {
  const email = String(input.email ?? "").trim().toLowerCase();
  const password = String(input.password ?? "");
  if (!email || !password) return fail("Enter your email and password.");

  const since = new Date(Date.now() - FAILURE_WINDOW_MS);
  const recent = await db.query.loginFailures.findMany({ where: and(eq(loginFailures.key, email), gt(loginFailures.createdAt, since)), columns: { id: true } });
  if (recent.length >= MAX_FAILURES) return fail("Too many attempts. Wait 15 minutes, or reset your password.");

  const user = await db.query.users.findFirst({ where: and(eq(users.email, email), isNull(users.deletedAt)) });
  if (user && !user.passwordHash && user.googleId) return fail("This account uses Google sign-in. Use the Google button, or reset your password to add one.");
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await db.insert(loginFailures).values({ key: email });
    return fail("Email or password is incorrect.");
  }
  await db.delete(loginFailures).where(eq(loginFailures.key, email));
  await db.delete(loginFailures).where(lt(loginFailures.createdAt, new Date(Date.now() - 24 * HOUR))); // tidy up
  return { ok: true, user, token: await createSession(user.id) };
}

// ---------- Email links ----------

async function issueToken(userId: string, kind: "VERIFY_EMAIL" | "RESET_PASSWORD", ttlMs: number) {
  const token = randomToken();
  await db.insert(authTokens).values({ userId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

async function useToken(token: string, kind: "VERIFY_EMAIL" | "RESET_PASSWORD") {
  if (!token) return null;
  const row = await db.query.authTokens.findFirst({
    where: and(eq(authTokens.tokenHash, sha256(token)), eq(authTokens.kind, kind), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())),
  });
  return row ?? null;
}

/** Emails a verification link. Returns the link (handy in development). */
export async function sendVerification(user: User): Promise<string> {
  const link = `${config.siteUrl}/verify?token=${await issueToken(user.id, "VERIFY_EMAIL", 24 * HOUR)}`;
  await sendEmail({ to: user.email, ...emails.verify(user.name, link) });
  return link;
}

export async function resendVerification(user: User): Promise<{ ok: true; devLink?: string } | Fail> {
  if (user.emailVerifiedAt) return fail("Your email is already confirmed.");
  const link = await sendVerification(user);
  return { ok: true, ...(exposeDevLinks() && { devLink: link }) };
}

export async function verifyEmail(token: string): Promise<{ ok: true; user: User } | Fail> {
  const row = await useToken(token, "VERIFY_EMAIL");
  if (!row) return fail("This link has expired or was already used. Log in and send a new one.");
  await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.id));
  const [user] = await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, row.userId)).returning();
  return { ok: true, user };
}

/** Always succeeds, so nobody can use it to find out which emails have accounts. */
export async function requestPasswordReset(emailRaw: unknown): Promise<{ ok: true; devLink?: string }> {
  const email = String(emailRaw ?? "").trim().toLowerCase();
  const user = email ? await db.query.users.findFirst({ where: and(eq(users.email, email), isNull(users.deletedAt)) }) : null;
  if (!user) return { ok: true };
  const link = `${config.siteUrl}/reset?token=${await issueToken(user.id, "RESET_PASSWORD", HOUR)}`;
  await sendEmail({ to: user.email, ...emails.reset(user.name, link) });
  return { ok: true, ...(exposeDevLinks() && { devLink: link }) };
}

export async function resetPassword(token: string, password: string): Promise<AuthOk | Fail> {
  const weak = passwordProblem(password);
  if (weak) return fail(weak);
  const row = await useToken(token, "RESET_PASSWORD");
  if (!row) return fail("This reset link has expired or was already used. Ask for a new one.");
  await db.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.id));
  // Clicking the emailed link proves they own the inbox, so the email counts as confirmed too.
  const [user] = await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), emailVerifiedAt: new Date() })
    .where(eq(users.id, row.userId))
    .returning();
  await endAllSessions(user.id); // log out everywhere else
  await db.delete(loginFailures).where(eq(loginFailures.key, user.email));
  return { ok: true, user, token: await createSession(user.id) };
}

// ---------- Google sign-in (OAuth 2.0 authorisation code flow) ----------

type GoogleState = { n: string; role: "CLIENT" | "DEVELOPER"; ret: string; exp: number };

export function isAllowedReturn(url: string): boolean {
  return config.appReturnPrefixes.some((p) => url.startsWith(p));
}

/** Builds the Google consent URL. `nonce` must also be stored in a cookie and checked on return. */
export function googleStart(role: string, returnTo: string | null): { url: string; nonce: string } {
  const nonce = randomToken(16);
  const state: GoogleState = {
    n: nonce,
    role: role === "DEVELOPER" ? "DEVELOPER" : "CLIENT",
    ret: returnTo && isAllowedReturn(returnTo) ? returnTo : "",
    exp: Date.now() + 10 * 60_000,
  };
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: `${config.siteUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state: `${payload}.${hmac(payload, sessionSecret())}`,
    prompt: "select_account",
  });
  return { url: `${config.google.authUrl}?${params}`, nonce };
}

export async function googleFinish(code: string, stateRaw: string, cookieNonce: string | undefined): Promise<(AuthOk & { returnTo: string; isNew: boolean }) | Fail> {
  const [payload, sig] = stateRaw.split(".");
  if (!payload || !sig || !safeEqual(sig, hmac(payload, sessionSecret()))) return fail("Google sign-in failed (bad state). Please try again.");
  let state: GoogleState;
  try {
    state = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return fail("Google sign-in failed. Please try again.");
  }
  if (state.exp < Date.now()) return fail("Google sign-in took too long. Please try again.");
  if (!cookieNonce || !safeEqual(cookieNonce, state.n)) return fail("Google sign-in failed (session mismatch). Please try again in the same browser.");

  let profile: { sub?: string; email?: string; email_verified?: boolean; name?: string };
  try {
    const tokenRes = await fetch(config.google.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.google.clientId,
        client_secret: config.google.clientSecret,
        redirect_uri: `${config.siteUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokens.access_token) return fail("Google sign-in failed. Please try again.");
    const infoRes = await fetch(config.google.userInfoUrl, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    profile = await infoRes.json();
  } catch {
    return fail("Couldn't reach Google. Please try again.");
  }
  const email = profile.email?.toLowerCase();
  if (!profile.sub || !email || profile.email_verified !== true) return fail("Your Google account needs a verified email address.");

  let user = await db.query.users.findFirst({ where: and(eq(users.googleId, profile.sub), isNull(users.deletedAt)) });
  let isNew = false;
  if (!user) {
    const byEmail = await db.query.users.findFirst({ where: and(eq(users.email, email), isNull(users.deletedAt)) });
    if (byEmail) {
      // Google has confirmed they own this email, so it's safe to link the accounts.
      [user] = await db.update(users).set({ googleId: profile.sub, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() }).where(eq(users.id, byEmail.id)).returning();
    } else {
      [user] = await db
        .insert(users)
        .values({ email, name: (profile.name ?? email.split("@")[0]).slice(0, 80), role: state.role, googleId: profile.sub, emailVerifiedAt: new Date() })
        .returning();
      isNew = true;
    }
  }
  return { ok: true, user, token: await createSession(user.id), returnTo: state.ret, isNew };
}

// ---------- Deleting an account ----------

const BUSY = ["OFFERED", "CLAIMED", "SUBMITTED", "CHANGES_REQUESTED", "DISPUTED"];

/**
 * Removes personal details and logs out everywhere. Past tasks and reviews stay (shown as
 * "Deleted user") so other people's records still make sense.
 */
export async function deleteAccount(user: User, password: unknown): Promise<{ ok: true } | Fail> {
  if (user.passwordHash && !(await verifyPassword(String(password ?? ""), user.passwordHash))) return fail("That password is incorrect.");
  const busy = await db.query.tasks.findFirst({
    where: and(inArray(tasks.status, BUSY), user.role === "CLIENT" ? eq(tasks.clientId, user.id) : eq(tasks.developerId, user.id)),
  });
  if (busy) return fail(`Finish or cancel your active task first ("${busy.title}").`);
  if (user.role === "CLIENT") {
    await db.update(tasks).set({ status: "CANCELLED", closedAt: new Date() }).where(and(eq(tasks.clientId, user.id), eq(tasks.status, "OPEN")));
  }
  await db
    .update(users)
    .set({
      email: `deleted-${user.id}@deleted.invalid`,
      name: "Deleted user",
      passwordHash: null,
      googleId: null,
      bio: "",
      headline: "",
      available: false,
      deletedAt: new Date(),
    })
    .where(eq(users.id, user.id));
  await endAllSessions(user.id);
  return { ok: true };
}
