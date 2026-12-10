// Real accounts: sign-up, login, sessions, email verification, password reset, Google sign-in
// and account deletion. Used by both the website (cookie) and the app (Bearer token).

import { and, eq, gt, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { authTokens, loginFailures, sessions, tasks, users, type User } from "@/db/schema";
import { knownSkills } from "./catalog";
import { config, sessionSecret } from "./config";
import { hashPassword, hmac, passwordProblem, randomToken, safeEqual, sha256, verifyPassword } from "./crypto";
import { db } from "./db";
import { emails, sendEmail } from "./email";
import { decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, hashRecoveryCode, otpauthUri, verifyCode } from "./totp";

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
/** Password (or Google) was right, but the person still has to enter a code from their authenticator app. */
export type MfaRequired = { ok: true; mfaRequired: true; mfaToken: string; user: User };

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

export async function logIn(input: { email?: unknown; password?: unknown }): Promise<AuthOk | MfaRequired | Fail> {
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
  return finishLogin(user);
}

// ---------- Two-factor step at login ----------

const MFA_WINDOW_MS = 5 * 60_000;
const mfaKey = (userId: string) => `mfa:${userId}`;
const reauthKey = (userId: string) => `reauth:${userId}`;
const setupKey = (userId: string) => `2fa-setup:${userId}`;

const expired = (error: string): Fail & { expired: true } => ({ ok: false, error, expired: true });

async function tooManyFailures(key: string): Promise<boolean> {
  const since = new Date(Date.now() - FAILURE_WINDOW_MS);
  const recent = await db.query.loginFailures.findMany({ where: and(eq(loginFailures.key, key), gt(loginFailures.createdAt, since)), columns: { id: true } });
  return recent.length >= MAX_FAILURES;
}
const recordFailure = (key: string) => db.insert(loginFailures).values({ key });
const clearFailures = (key: string) => db.delete(loginFailures).where(eq(loginFailures.key, key));

/**
 * Creates the session, or, when the account has 2FA on, a one-time challenge for the code step.
 * An account with 2FA on never gets a session from here.
 */
export async function finishLogin(user: User): Promise<AuthOk | MfaRequired> {
  if (!user.totpEnabledAt) return { ok: true, user, token: await createSession(user.id) };
  return { ok: true, mfaRequired: true, mfaToken: await issueToken(user.id, "MFA_LOGIN", MFA_WINDOW_MS), user };
}

/**
 * Marks a one-time token as used. One statement, so of two requests racing with the same token
 * exactly one gets the user id back and the other gets null.
 */
async function consumeToken(token: string, kind: TokenKind): Promise<string | null> {
  if (!token) return null;
  const rows = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.tokenHash, sha256(token)), eq(authTokens.kind, kind), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
    .returning({ userId: authTokens.userId });
  return rows[0]?.userId ?? null;
}

/** Is this challenge real, unexpired and unused? Does not use it up. */
async function peekToken(token: string, kind: TokenKind): Promise<string | null> {
  const row = token ? await useToken(token, kind) : null;
  return row?.userId ?? null;
}

/** Does this person hold an unused, unexpired Google re-authentication proof? Used to decide what the setup page shows. */
export const googleReauthValid = async (token: string | undefined | null, userId: string) => (token ? (await peekToken(token, "REAUTH_GOOGLE")) === userId : false);

/** Used by the website to decide whether to show the code page. */
export const mfaChallengeValid = async (token: string | undefined | null) => (token ? (await peekToken(token, "MFA_LOGIN")) !== null : false);

/**
 * Checks a code from the authenticator app, or one of the single-use backup codes, and only then starts the session.
 * Each challenge works once: after a success it is spent, so the same token can never open a second session.
 * A wrong code does not spend it (people mistype), but five wrong codes lock the account's code step for 15 minutes.
 */
export async function completeMfa(mfaToken: string, codeRaw: unknown): Promise<AuthOk | (Fail & { expired?: boolean })> {
  const userId = await peekToken(mfaToken, "MFA_LOGIN");
  if (!userId) return expired("That sign-in took too long or was already used. Log in again.");
  if (await tooManyFailures(mfaKey(userId))) return fail("Too many wrong codes. Wait 15 minutes and log in again.");

  if (!(await checkSecondFactor(userId, String(codeRaw ?? "")))) {
    await recordFailure(mfaKey(userId));
    return fail("That code is not right. Check the code in your app, or use a backup code.");
  }
  // The code was right. Spend the challenge; if a parallel request already did, this one gets no session.
  const spentBy = await consumeToken(mfaToken, "MFA_LOGIN");
  if (spentBy !== userId) return expired("That sign-in took too long or was already used. Log in again.");

  const user = await db.query.users.findFirst({ where: and(eq(users.id, userId), isNull(users.deletedAt)) });
  if (!user) return fail("Log in again.");
  await clearFailures(mfaKey(userId));
  return { ok: true, user, token: await createSession(user.id) };
}

/**
 * True when `input` is a current app code (not used before) or an unused backup code, and marks what it
 * accepted as used. Reads the account fresh and changes it with conditional updates, so two requests
 * racing with the same code can't both succeed.
 */
async function checkSecondFactor(userId: string, input: string): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const user = await db.query.users.findFirst({ where: and(eq(users.id, userId), isNull(users.deletedAt)) });
    if (!user?.totpEnabledAt || !user.totpSecret) return false;
    const secret = decryptSecret(user.totpSecret, sessionSecret());
    if (!secret) return false;

    const step = verifyCode(secret, input, user.totpLastStep);
    if (step !== null) {
      const claimed = await db
        .update(users)
        .set({ totpLastStep: step })
        .where(and(eq(users.id, userId), eq(users.totpSecret, user.totpSecret), isNotNull(users.totpEnabledAt), or(isNull(users.totpLastStep), lt(users.totpLastStep, step))))
        .returning({ id: users.id });
      return claimed.length === 1;
    }

    // Not an app code: try the backup codes.
    const hash = hashRecoveryCode(input);
    const stored = parseHashes(user.recoveryCodes);
    if (!stored.includes(hash)) return false;
    const claimed = await db
      .update(users)
      .set({ recoveryCodes: JSON.stringify(stored.filter((h) => h !== hash)) })
      .where(and(eq(users.id, userId), eq(users.recoveryCodes, user.recoveryCodes)))
      .returning({ id: users.id });
    if (claimed.length === 1) return true;
    // The list changed under us (for example another backup code was used at the same moment). Look again.
  }
  return false;
}

const parseHashes = (json: string): string[] => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

// ---------- Turning two-factor on and off ----------

/** Proof that the person at the keyboard is the account owner, asked for again right before enrollment. */
export type Reauth = { password?: unknown; reauthToken?: string };

/** For accounts with a password: check it, counting wrong tries so a stolen session can't guess it. */
async function checkPassword(user: User, password: unknown): Promise<Fail | null> {
  if (await tooManyFailures(reauthKey(user.id))) return fail("Too many attempts. Wait 15 minutes and try again.");
  if (!(await verifyPassword(String(password ?? ""), user.passwordHash))) {
    await recordFailure(reauthKey(user.id));
    return fail("That password is incorrect.");
  }
  await clearFailures(reauthKey(user.id));
  return null;
}

/** Google-only accounts: a one-time proof from a fresh Google sign-in (see googleReauthFinish). */
export const issueGoogleReauth = (userId: string) => issueToken(userId, "REAUTH_GOOGLE", MFA_WINDOW_MS);

/**
 * Step 1: after the person proves who they are again, makes a secret and returns it for the QR code.
 * Nothing is switched on until they also prove their app works. No secret is made or replaced before the
 * proof succeeds.
 */
export async function startTwoFactorSetup(user: User, proof: Reauth): Promise<{ ok: true; secret: string; uri: string } | Fail> {
  if (user.totpEnabledAt) return fail("Two-factor authentication is already on.");
  if (user.passwordHash) {
    const bad = await checkPassword(user, proof.password);
    if (bad) return bad;
  } else {
    const who = await consumeToken(proof.reauthToken ?? "", "REAUTH_GOOGLE");
    if (who !== user.id) return fail("Confirm it's you first: sign in with Google again.");
  }
  const secret = generateSecret();
  const saved = await db
    .update(users)
    .set({ totpSecret: encryptSecret(secret, sessionSecret()), totpLastStep: null })
    .where(and(eq(users.id, user.id), isNull(users.totpEnabledAt)))
    .returning({ id: users.id });
  if (saved.length !== 1) return fail("Two-factor authentication is already on.");
  return { ok: true, secret, uri: otpauthUri(secret, user.email) };
}

/** The secret from an unfinished setup, so refreshing the page doesn't change the QR code under the person's feet. */
export function pendingSecret(user: User): string | null {
  return !user.totpEnabledAt && user.totpSecret ? decryptSecret(user.totpSecret, sessionSecret()) : null;
}

/**
 * Step 2: the person types the first code from their app. If it matches, 2FA is on and backup codes are shown once.
 * The switch-on is one conditional update, so two parallel confirmations can't both get backup codes.
 */
export async function confirmTwoFactor(user: User, codeRaw: unknown): Promise<{ ok: true; recoveryCodes: string[] } | Fail> {
  const current = await db.query.users.findFirst({ where: and(eq(users.id, user.id), isNull(users.deletedAt)) });
  if (!current) return fail("Log in again.");
  if (current.totpEnabledAt) return fail("Two-factor authentication is already on.");
  const secret = pendingSecret(current);
  if (!secret || !current.totpSecret) return fail("Start the setup again to get a new QR code.");
  if (await tooManyFailures(setupKey(user.id))) return fail("Too many wrong codes. Wait 15 minutes and try again.");

  const step = verifyCode(secret, String(codeRaw ?? ""));
  if (step === null) {
    await recordFailure(setupKey(user.id));
    return fail("That code is not right. Check the code in your app and try again.");
  }
  const codes = generateRecoveryCodes();
  const done = await db
    .update(users)
    .set({ totpEnabledAt: new Date(), totpLastStep: step, recoveryCodes: JSON.stringify(codes.map(hashRecoveryCode)) })
    .where(and(eq(users.id, user.id), isNull(users.totpEnabledAt), eq(users.totpSecret, current.totpSecret)))
    .returning({ id: users.id });
  if (done.length !== 1) return fail("Two-factor setup changed in another window. Start again.");
  await clearFailures(setupKey(user.id));
  return { ok: true, recoveryCodes: codes };
}

/** Needs the password (if the account has one) and a current code, so a stolen session can't switch it off. */
export async function disableTwoFactor(user: User, password: unknown, codeRaw: unknown): Promise<{ ok: true } | Fail> {
  if (!user.totpEnabledAt) return fail("Two-factor authentication is already off.");
  if (user.passwordHash) {
    const bad = await checkPassword(user, password);
    if (bad) return bad;
  }
  if (await tooManyFailures(setupKey(user.id))) return fail("Too many wrong codes. Wait 15 minutes and try again.");
  if (!(await checkSecondFactor(user.id, String(codeRaw ?? "")))) {
    await recordFailure(setupKey(user.id));
    return fail("That code is not right.");
  }
  const off = await db
    .update(users)
    .set({ totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: "[]" })
    .where(and(eq(users.id, user.id), isNotNull(users.totpEnabledAt)))
    .returning({ id: users.id });
  if (off.length !== 1) return fail("Two-factor authentication is already off.");
  await clearFailures(setupKey(user.id));
  return { ok: true };
}

/** Replaces all backup codes. The returned codes are exactly the ones stored: if anything changed meanwhile, it refuses. */
export async function regenerateRecoveryCodes(user: User, codeRaw: unknown): Promise<{ ok: true; recoveryCodes: string[] } | Fail> {
  if (!user.totpEnabledAt) return fail("Turn on two-factor authentication first.");
  if (await tooManyFailures(setupKey(user.id))) return fail("Too many wrong codes. Wait 15 minutes and try again.");
  if (!(await checkSecondFactor(user.id, String(codeRaw ?? "")))) {
    await recordFailure(setupKey(user.id));
    return fail("That code is not right.");
  }
  const current = await db.query.users.findFirst({ where: and(eq(users.id, user.id), isNull(users.deletedAt)) });
  if (!current?.totpEnabledAt) return fail("Turn on two-factor authentication first.");
  const codes = generateRecoveryCodes();
  const saved = await db
    .update(users)
    .set({ recoveryCodes: JSON.stringify(codes.map(hashRecoveryCode)) })
    .where(and(eq(users.id, user.id), isNotNull(users.totpEnabledAt), eq(users.recoveryCodes, current.recoveryCodes)))
    .returning({ id: users.id });
  if (saved.length !== 1) return fail("Your backup codes changed while you were doing this. Try again.");
  await clearFailures(setupKey(user.id));
  return { ok: true, recoveryCodes: codes };
}

export const backupCodesLeft = (user: Pick<User, "recoveryCodes">) => parseHashes(user.recoveryCodes).length;

/** True when this account must turn on 2FA before it can post, hire or accept work. */
export const needsTwoFactor = (user: Pick<User, "totpEnabledAt">) => config.requireTwoFactor && !user.totpEnabledAt;

// ---------- Email links ----------

type TokenKind = (typeof authTokens.$inferInsert)["kind"];

async function issueToken(userId: string, kind: TokenKind, ttlMs: number) {
  const token = randomToken();
  await db.insert(authTokens).values({ userId, kind, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

async function useToken(token: string, kind: TokenKind) {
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

export async function resetPassword(token: string, password: string): Promise<AuthOk | MfaRequired | Fail> {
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
  // A reset link only proves the inbox is theirs, so it must not skip the second factor.
  return finishLogin(user);
}

// ---------- Google sign-in (OAuth 2.0 authorisation code flow) ----------

type GoogleState = { n: string; role: "CLIENT" | "DEVELOPER"; ret: string; exp: number; re?: string };

export function isAllowedReturn(url: string): boolean {
  return config.appReturnPrefixes.some((p) => url.startsWith(p));
}

/**
 * Builds the Google consent URL. `nonce` must also be stored in a cookie and checked on return.
 * With `reauthUserId` the round trip only proves the signed-in person still controls their Google account
 * (used before turning on 2FA); it never logs anyone in.
 */
export function googleStart(role: string, returnTo: string | null, reauthUserId?: string): { url: string; nonce: string } {
  const nonce = randomToken(16);
  const state: GoogleState = {
    n: nonce,
    role: role === "DEVELOPER" ? "DEVELOPER" : "CLIENT",
    ret: !reauthUserId && returnTo && isAllowedReturn(returnTo) ? returnTo : "",
    exp: Date.now() + 10 * 60_000,
    ...(reauthUserId && { re: reauthUserId }),
  };
  const payload = Buffer.from(JSON.stringify(state)).toString("base64url");
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: `${config.siteUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state: `${payload}.${hmac(payload, sessionSecret())}`,
    prompt: "select_account",
    // Ask Google to make the person sign in again rather than reuse an old sign-in.
    ...(reauthUserId && { max_age: "0" }),
  });
  return { url: `${config.google.authUrl}?${params}`, nonce };
}

/** If this Google callback belongs to a re-authentication, returns the user id it was started for. */
export function googleReauthTarget(stateRaw: string): string | null {
  const s = readGoogleState(stateRaw);
  return s && s.re ? s.re : null;
}

function readGoogleState(stateRaw: string): GoogleState | null {
  const [payload, sig] = String(stateRaw ?? "").split(".");
  if (!payload || !sig || !safeEqual(sig, hmac(payload, sessionSecret()))) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()) as GoogleState;
  } catch {
    return null;
  }
}

type GoogleProfile = { sub?: string; email?: string; email_verified?: boolean; name?: string };

/** Checks the state and cookie, trades the code for the person's Google profile. */
async function googleProfile(code: string, stateRaw: string, cookieNonce: string | undefined): Promise<{ ok: true; state: GoogleState; profile: GoogleProfile; authTime?: number } | Fail> {
  const state = readGoogleState(stateRaw);
  if (!state) return fail("Google sign-in failed (bad state). Please try again.");
  if (state.exp < Date.now()) return fail("Google sign-in took too long. Please try again.");
  if (!cookieNonce || !safeEqual(cookieNonce, state.n)) return fail("Google sign-in failed (session mismatch). Please try again in the same browser.");

  let profile: GoogleProfile;
  let authTime: number | undefined;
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
    const tokens = (await tokenRes.json()) as { access_token?: string; id_token?: string };
    if (!tokenRes.ok || !tokens.access_token) return fail("Google sign-in failed. Please try again.");
    // The id_token comes straight from Google over TLS, so reading its claims needs no signature check.
    try {
      const claims = JSON.parse(Buffer.from(String(tokens.id_token).split(".")[1] ?? "", "base64url").toString()) as { auth_time?: number };
      if (typeof claims.auth_time === "number") authTime = claims.auth_time;
    } catch {
      /* no usable id_token: fine, only re-authentication looks at it */
    }
    const infoRes = await fetch(config.google.userInfoUrl, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    profile = await infoRes.json();
  } catch {
    return fail("Couldn't reach Google. Please try again.");
  }
  return { ok: true, state, profile, authTime };
}

export async function googleFinish(code: string, stateRaw: string, cookieNonce: string | undefined): Promise<((AuthOk | MfaRequired) & { returnTo: string; isNew: boolean }) | Fail> {
  const g = await googleProfile(code, stateRaw, cookieNonce);
  if (!g.ok) return g;
  const { state, profile } = g;
  if (state.re) return fail("Google sign-in failed. Please try again."); // a re-authentication must never log anyone in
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
  return { ...(await finishLogin(user)), returnTo: state.ret, isNew };
}

const REAUTH_MAX_AGE_S = 5 * 60;

/**
 * Finishes a Google re-authentication for the signed-in person (`currentUserId`): the Google account must be the
 * one linked to their Deskhand account. Returns a one-time proof that startTwoFactorSetup accepts.
 */
export async function googleReauthFinish(code: string, stateRaw: string, cookieNonce: string | undefined, currentUserId: string): Promise<{ ok: true; reauthToken: string } | Fail> {
  const g = await googleProfile(code, stateRaw, cookieNonce);
  if (!g.ok) return g;
  const { state, profile, authTime } = g;
  if (!state.re || state.re !== currentUserId) return fail("Google sign-in failed. Please try again.");
  const user = await db.query.users.findFirst({ where: and(eq(users.id, currentUserId), isNull(users.deletedAt)) });
  if (!user || !user.googleId || !profile.sub || user.googleId !== profile.sub) return fail("That Google account is not the one linked to this account.");
  // When Google says when the person last signed in, it must be recent.
  if (authTime !== undefined && Date.now() / 1000 - authTime > REAUTH_MAX_AGE_S) return fail("Please sign in with Google again to confirm it's you.");
  return { ok: true, reauthToken: await issueGoogleReauth(user.id) };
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
      totpSecret: null,
      totpEnabledAt: null,
      totpLastStep: null,
      recoveryCodes: "[]",
      bio: "",
      headline: "",
      available: false,
      deletedAt: new Date(),
    })
    .where(eq(users.id, user.id));
  await endAllSessions(user.id);
  return { ok: true };
}
