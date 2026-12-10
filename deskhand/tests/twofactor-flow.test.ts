// Checks the two-factor rules against a real (temporary) database and a fake Google.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PASSWORD, closeFakeGoogle, google } from "./helpers/env";

type Auth = typeof import("../src/lib/auth");
let auth: Auth;
let totp: typeof import("../src/lib/totp");
let schema: typeof import("../src/db/schema");
let service: typeof import("../src/lib/service");
let crypto: typeof import("../src/lib/crypto");
let db: typeof import("../src/lib/db").db;
let eq: typeof import("drizzle-orm").eq;
let callbackRoute: typeof import("../src/app/api/auth/google/callback/route");

const KEY = process.env.SESSION_SECRET!;
let n = 0;

beforeAll(async () => {
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  ({ db } = await import("../src/lib/db"));
  await migrate(db, { migrationsFolder: "./drizzle" });
  auth = await import("../src/lib/auth");
  totp = await import("../src/lib/totp");
  schema = await import("../src/db/schema");
  service = await import("../src/lib/service");
  crypto = await import("../src/lib/crypto");
  ({ eq } = await import("drizzle-orm"));
  callbackRoute = await import("../src/app/api/auth/google/callback/route");
});
afterAll(closeFakeGoogle);

// ---------- helpers ----------

async function newUser(role: "CLIENT" | "DEVELOPER" = "CLIENT") {
  const email = `user${++n}@example.com`;
  const r = await auth.signUp({
    email, password: PASSWORD, name: "Test User", role, acceptTerms: true,
    ...(role === "DEVELOPER" && { hourlyRate: 80, stacks: ["Next.js"] }),
  });
  if (!r.ok) throw new Error(r.error);
  return email;
}
const fresh = async (email: string) => (await db.query.users.findFirst({ where: eq(schema.users.email, email) }))!;
const sessionsOf = async (userId: string) => (await db.query.sessions.findMany({ where: eq(schema.sessions.userId, userId) })).length;
const secretOf = (u: { totpSecret: string | null }) => totp.decryptSecret(u.totpSecret!, KEY)!;
/** A code for the step after the last accepted one: valid (within the allowed drift) and not yet used. */
const nextCode = async (email: string) => {
  const u = await fresh(email);
  return totp.codeForStep(secretOf(u), u.totpLastStep! + 1);
};

async function enable(email: string) {
  const start = await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD });
  if (!start.ok) throw new Error(start.error);
  const done = await auth.confirmTwoFactor(await fresh(email), totp.codeForStep(start.secret, totp.stepAt(Date.now())));
  if (!done.ok) throw new Error(done.error);
  return { secret: start.secret, backup: done.recoveryCodes };
}
async function challengeFor(email: string): Promise<string> {
  const r = await auth.logIn({ email, password: PASSWORD });
  if (!r.ok || !("mfaRequired" in r)) throw new Error("expected a code step");
  return r.mfaToken;
}
const hasSession = (r: { ok: boolean }) => r.ok && "token" in r;

/** Runs a Google sign-in through the real callback route and returns the response. */
async function googleCallback(profile: Record<string, unknown>, opts: { reauthFor?: string; sessionToken?: string } = {}) {
  google.profile = profile;
  const { url, nonce } = auth.googleStart("CLIENT", null, opts.reauthFor);
  const state = new URL(url).searchParams.get("state")!;
  const cookie = [`dh_oauth=${nonce}`, opts.sessionToken && `dh_session=${opts.sessionToken}`].filter(Boolean).join("; ");
  return callbackRoute.GET(new Request(`http://localhost:3000/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, { headers: { cookie } }));
}
const setCookies = (res: Response) => res.headers.getSetCookie();
const cookieNamed = (res: Response, name: string) => setCookies(res).find((c) => c.startsWith(`${name}=`));

// ---------- tests ----------

describe("login without 2FA", () => {
  it("is unchanged: password gives a session straight away", async () => {
    const email = await newUser();
    expect(hasSession(await auth.logIn({ email, password: PASSWORD }))).toBe(true);
  });
  it("a wrong password still fails the normal way", async () => {
    const email = await newUser();
    expect((await auth.logIn({ email, password: "nope-nope-nope" })).ok).toBe(false);
  });
});

describe("enrolling: re-authentication comes first", () => {
  it("refuses without the password, with a wrong one, and makes no secret", async () => {
    const email = await newUser();
    const u = await fresh(email);
    expect((await auth.startTwoFactorSetup(u, {})).ok).toBe(false);
    expect((await auth.startTwoFactorSetup(u, { password: "" })).ok).toBe(false);
    expect((await auth.startTwoFactorSetup(u, { password: "wrong-password-1" })).ok).toBe(false);
    expect((await fresh(email)).totpSecret).toBeNull();
  });
  it("does not replace a pending secret when the password is wrong", async () => {
    const email = await newUser();
    const first = await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD });
    expect(first.ok).toBe(true);
    const before = (await fresh(email)).totpSecret;
    expect((await auth.startTwoFactorSetup(await fresh(email), { password: "wrong-password-1" })).ok).toBe(false);
    expect((await fresh(email)).totpSecret).toBe(before);
  });
  it("counts wrong passwords and locks after five", async () => {
    const email = await newUser();
    const u = await fresh(email);
    for (let i = 0; i < 5; i++) await auth.startTwoFactorSetup(u, { password: "wrong-password-1" });
    const r = await auth.startTwoFactorSetup(u, { password: PASSWORD }); // even the right one waits
    expect(!r.ok && r.error).toMatch(/Too many/);
  });
  it("with the password, makes an encrypted secret but stays off until a code is proven", async () => {
    const email = await newUser();
    const start = await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD });
    expect(start.ok).toBe(true);
    const u = await fresh(email);
    expect(u.totpEnabledAt).toBeNull();
    expect(u.totpSecret).not.toContain(start.ok ? start.secret : "x");
    expect(hasSession(await auth.logIn({ email, password: PASSWORD }))).toBe(true); // still a normal login
    expect((await auth.confirmTwoFactor(u, "000000")).ok).toBe(false);
    expect((await fresh(email)).totpEnabledAt).toBeNull();
  });
  it("turns on with a right code and gives ten backup codes, stored hashed", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    expect(backup).toHaveLength(10);
    const u = await fresh(email);
    expect(u.totpEnabledAt).not.toBeNull();
    expect(u.recoveryCodes).not.toContain(backup[0]);
    expect(auth.backupCodesLeft(u)).toBe(10);
  });
  it("cannot be started again once on", async () => {
    const email = await newUser();
    await enable(email);
    expect((await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD })).ok).toBe(false);
  });
});

describe("enrolling a Google-only account", () => {
  async function googleOnlyUser() {
    const sub = `g-${++n}`;
    const email = `google${n}@example.com`;
    google.profile = { sub, email, email_verified: true, name: "G User" };
    const { url, nonce } = auth.googleStart("CLIENT", null);
    const r = await auth.googleFinish("abc", new URL(url).searchParams.get("state")!, nonce);
    if (!r.ok) throw new Error(r.error);
    return { user: await fresh(email), sub, email };
  }
  async function reauth(sub: string, email: string, userId: string) {
    google.profile = { sub, email, email_verified: true };
    const { url, nonce } = auth.googleStart("CLIENT", null, userId);
    return auth.googleReauthFinish("abc", new URL(url).searchParams.get("state")!, nonce, userId);
  }

  it("is refused without a fresh Google sign-in", async () => {
    const { user } = await googleOnlyUser();
    expect(user.passwordHash).toBeNull();
    expect((await auth.startTwoFactorSetup(user, {})).ok).toBe(false);
    expect((await auth.startTwoFactorSetup(user, { password: PASSWORD })).ok).toBe(false);
    expect((await auth.startTwoFactorSetup(user, { reauthToken: "made-up-token" })).ok).toBe(false);
    expect((await db.query.users.findFirst({ where: eq(schema.users.id, user.id) }))!.totpSecret).toBeNull();
  });
  it("works after a fresh Google sign-in, once only", async () => {
    const { user, sub, email } = await googleOnlyUser();
    const proof = await reauth(sub, email, user.id);
    if (!proof.ok) throw new Error(proof.error);
    expect((await auth.startTwoFactorSetup(user, { reauthToken: proof.reauthToken })).ok).toBe(true);
    expect((await auth.startTwoFactorSetup(user, { reauthToken: proof.reauthToken })).ok).toBe(false); // spent
  });
  it("rejects a proof that has expired", async () => {
    const { user, sub, email } = await googleOnlyUser();
    const proof = await reauth(sub, email, user.id);
    if (!proof.ok) throw new Error(proof.error);
    await db.update(schema.authTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.authTokens.tokenHash, crypto.sha256(proof.reauthToken)));
    expect((await auth.startTwoFactorSetup(user, { reauthToken: proof.reauthToken })).ok).toBe(false);
  });
  it("rejects another person's proof and a different Google account", async () => {
    const a = await googleOnlyUser();
    const b = await googleOnlyUser();
    const proofB = await reauth(b.sub, b.email, b.user.id);
    if (!proofB.ok) throw new Error(proofB.error);
    expect((await auth.startTwoFactorSetup(a.user, { reauthToken: proofB.reauthToken })).ok).toBe(false);
    expect((await reauth("some-other-google-account", a.email, a.user.id)).ok).toBe(false);
  });
  it("rejects a Google sign-in that is not recent when Google says when it happened", async () => {
    const { user, sub, email } = await googleOnlyUser();
    google.authTime = Math.floor(Date.now() / 1000) - 3600;
    expect((await reauth(sub, email, user.id)).ok).toBe(false);
    google.authTime = Math.floor(Date.now() / 1000) - 10;
    expect((await reauth(sub, email, user.id)).ok).toBe(true);
    google.authTime = undefined;
  });
  it("never logs anyone in: a re-authentication state is refused by the login path", async () => {
    const { user, sub, email } = await googleOnlyUser();
    google.profile = { sub, email, email_verified: true };
    const { url, nonce } = auth.googleStart("CLIENT", null, user.id);
    const r = await auth.googleFinish("abc", new URL(url).searchParams.get("state")!, nonce);
    expect(r.ok).toBe(false);
  });
  it("the callback route needs the signed-in person to be the one it was started for", async () => {
    const { user, sub, email } = await googleOnlyUser();
    const other = await googleOnlyUser();
    const mine = await auth.createSession(user.id);
    const theirs = await auth.createSession(other.user.id);
    const ok = await googleCallback({ sub, email, email_verified: true }, { reauthFor: user.id, sessionToken: mine });
    expect(ok.headers.get("location")).toMatch(/\/account\/2fa$/);
    expect(cookieNamed(ok, "dh_reauth")).toMatch(/HttpOnly/i);
    const wrong = await googleCallback({ sub, email, email_verified: true }, { reauthFor: user.id, sessionToken: theirs });
    expect(wrong.headers.get("location")).toMatch(/error=/);
    expect(cookieNamed(wrong, "dh_reauth")).toBeUndefined();
  });
});

describe("authenticator codes", () => {
  it("accepts right codes and rejects wrong ones", async () => {
    const email = await newUser();
    await enable(email);
    const token = await challengeFor(email);
    expect((await auth.completeMfa(token, "000000")).ok).toBe(false);
    expect((await auth.completeMfa(token, "abcdef")).ok).toBe(false);
    expect((await auth.completeMfa(token, "")).ok).toBe(false);
    expect((await auth.completeMfa(token, await nextCode(email))).ok).toBe(true);
  });
  it("blocks replaying a code that was already accepted", async () => {
    const email = await newUser();
    await enable(email);
    const code = await nextCode(email);
    expect((await auth.completeMfa(await challengeFor(email), code)).ok).toBe(true);
    expect((await auth.completeMfa(await challengeFor(email), code)).ok).toBe(false); // same code, new challenge
  });
  it("two requests with the same code cannot both succeed", async () => {
    const email = await newUser();
    await enable(email);
    const code = await nextCode(email);
    const [t1, t2] = [await challengeFor(email), await challengeFor(email)];
    const results = await Promise.all([auth.completeMfa(t1, code), auth.completeMfa(t2, code)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
  it("five wrong codes lock the code step for a while", async () => {
    const email = await newUser();
    await enable(email);
    const token = await challengeFor(email);
    for (let i = 0; i < 5; i++) expect((await auth.completeMfa(token, "000000")).ok).toBe(false);
    const locked = await auth.completeMfa(token, await nextCode(email));
    expect(!locked.ok && locked.error).toMatch(/Too many/);
  });
});

describe("MFA login challenges are one-time", () => {
  it("login with 2FA on gives a challenge, never a session", async () => {
    const email = await newUser();
    await enable(email);
    const user = await fresh(email);
    const r = await auth.logIn({ email, password: PASSWORD });
    expect(r.ok && "mfaRequired" in r).toBe(true);
    expect(hasSession(r)).toBe(false);
    expect(await sessionsOf(user.id)).toBe(1); // only the sign-up session; login made none
  });
  it("the same challenge cannot open a second session", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const user = await fresh(email);
    const before = await sessionsOf(user.id);
    const token = await challengeFor(email);
    expect((await auth.completeMfa(token, await nextCode(email))).ok).toBe(true);
    // replay with another perfectly valid factor
    const again = await auth.completeMfa(token, backup[0]);
    expect(again.ok).toBe(false);
    expect(await sessionsOf(user.id)).toBe(before + 1);
    // and the backup code was not burned by the refused replay
    expect(auth.backupCodesLeft(await fresh(email))).toBe(10);
  });
  it("two parallel requests on one challenge make exactly one session", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const user = await fresh(email);
    const before = await sessionsOf(user.id);
    const token = await challengeFor(email);
    const code = await nextCode(email);
    const results = await Promise.all([auth.completeMfa(token, code), auth.completeMfa(token, backup[1]), auth.completeMfa(token, backup[2])]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await sessionsOf(user.id)).toBe(before + 1);
  });
  it("rejects an expired challenge, an unknown one, and a forged one", async () => {
    const email = await newUser();
    await enable(email);
    const token = await challengeFor(email);
    await db.update(schema.authTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.authTokens.tokenHash, crypto.sha256(token)));
    const late = await auth.completeMfa(token, await nextCode(email));
    expect(!late.ok && "expired" in late && late.expired).toBe(true);
    expect(await auth.mfaChallengeValid(token)).toBe(false);
    expect((await auth.completeMfa("not-a-real-token", "123456")).ok).toBe(false);
    expect((await auth.completeMfa("", "123456")).ok).toBe(false);
    // a reset-password token is not an MFA challenge
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await auth.requestPasswordReset(email);
    const resetToken = log.mock.calls.map((c) => String(c[0])).join("\n").match(/reset\?token=([\w-]+)/)![1];
    log.mockRestore();
    expect((await auth.completeMfa(resetToken, await nextCode(email))).ok).toBe(false);
  });
  it("a wrong code does not spend the challenge", async () => {
    const email = await newUser();
    await enable(email);
    const token = await challengeFor(email);
    expect((await auth.completeMfa(token, "000000")).ok).toBe(false);
    expect(await auth.mfaChallengeValid(token)).toBe(true);
    expect((await auth.completeMfa(token, await nextCode(email))).ok).toBe(true);
    expect(await auth.mfaChallengeValid(token)).toBe(false);
  });
});

describe("backup codes", () => {
  it("each works once, case- and dash-insensitively, then never again", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    expect((await auth.completeMfa(await challengeFor(email), backup[0].toLowerCase())).ok).toBe(true);
    expect(auth.backupCodesLeft(await fresh(email))).toBe(9);
    expect((await auth.completeMfa(await challengeFor(email), backup[0])).ok).toBe(false);
    expect((await auth.completeMfa(await challengeFor(email), backup[1].replace("-", " "))).ok).toBe(true);
    expect(auth.backupCodesLeft(await fresh(email))).toBe(8);
  });
  it("the same code used by two parallel logins works for exactly one", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const [t1, t2, t3] = [await challengeFor(email), await challengeFor(email), await challengeFor(email)];
    const results = await Promise.all([auth.completeMfa(t1, backup[0]), auth.completeMfa(t2, backup[0]), auth.completeMfa(t3, backup[0])]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(auth.backupCodesLeft(await fresh(email))).toBe(9);
  });
  it("different codes used in parallel all work and are all used up", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const tokens = [await challengeFor(email), await challengeFor(email), await challengeFor(email)];
    const results = await Promise.all(tokens.map((t, i) => auth.completeMfa(t, backup[i])));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(auth.backupCodesLeft(await fresh(email))).toBe(7);
    for (let i = 0; i < 3; i++) expect((await auth.completeMfa(await challengeFor(email), backup[i])).ok).toBe(false);
  });
  it("regenerating replaces them: old ones stop working, new ones work", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const r = await auth.regenerateRecoveryCodes(await fresh(email), await nextCode(email));
    if (!r.ok) throw new Error(r.error);
    expect(r.recoveryCodes).toHaveLength(10);
    expect((await auth.completeMfa(await challengeFor(email), backup[0])).ok).toBe(false);
    expect((await auth.completeMfa(await challengeFor(email), r.recoveryCodes[0])).ok).toBe(true);
  });
  it("regenerating needs a valid code", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    expect((await auth.regenerateRecoveryCodes(await fresh(email), "000000")).ok).toBe(false);
    expect(auth.backupCodesLeft(await fresh(email))).toBe(10);
    expect((await auth.completeMfa(await challengeFor(email), backup[0])).ok).toBe(true);
  });
  it("parallel regenerations leave the database matching codes that were actually handed out", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const u = await fresh(email);
    const results = await Promise.all([auth.regenerateRecoveryCodes(u, backup[0]), auth.regenerateRecoveryCodes(u, backup[1])]);
    const ok = results.filter((r): r is Extract<typeof r, { ok: true }> => r.ok);
    expect(ok.length).toBeGreaterThanOrEqual(1);
    const stored = JSON.parse((await fresh(email)).recoveryCodes) as string[];
    expect(stored).toHaveLength(10);
    expect(ok.some((r) => JSON.stringify(r.recoveryCodes.map(totp.hashRecoveryCode)) === JSON.stringify(stored))).toBe(true);
  });
});

describe("enrollment and disabling are race-safe", () => {
  it("two parallel confirmations: exactly one succeeds and gets the backup codes", async () => {
    const email = await newUser();
    const start = await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD });
    if (!start.ok) throw new Error(start.error);
    const code = totp.codeForStep(start.secret, totp.stepAt(Date.now()));
    const u = await fresh(email);
    const results = await Promise.all([auth.confirmTwoFactor(u, code), auth.confirmTwoFactor(u, code), auth.confirmTwoFactor(u, code)]);
    const winners = results.filter((r): r is Extract<typeof r, { ok: true }> => r.ok);
    expect(winners).toHaveLength(1);
    const stored = JSON.parse((await fresh(email)).recoveryCodes) as string[];
    expect(stored).toEqual(winners[0].recoveryCodes.map(totp.hashRecoveryCode));
  });
  it("confirming against a secret that was replaced meanwhile is refused", async () => {
    const email = await newUser();
    const first = await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD });
    if (!first.ok) throw new Error(first.error);
    await auth.startTwoFactorSetup(await fresh(email), { password: PASSWORD }); // a second setup replaces the pending secret
    expect((await auth.confirmTwoFactor(await fresh(email), totp.codeForStep(first.secret, totp.stepAt(Date.now())))).ok).toBe(false);
  });
  it("disabling needs the password and a code, and is refused when wrong", async () => {
    const email = await newUser();
    await enable(email);
    const u = await fresh(email);
    expect((await auth.disableTwoFactor(u, "wrong-password-1", await nextCode(email))).ok).toBe(false);
    expect((await auth.disableTwoFactor(u, PASSWORD, "000000")).ok).toBe(false);
    expect((await fresh(email)).totpEnabledAt).not.toBeNull();
    expect((await auth.disableTwoFactor(u, PASSWORD, await nextCode(email))).ok).toBe(true);
    const after = await fresh(email);
    expect([after.totpEnabledAt, after.totpSecret, after.recoveryCodes]).toEqual([null, null, "[]"]);
    expect(hasSession(await auth.logIn({ email, password: PASSWORD }))).toBe(true); // back to a normal login
  });
  it("two parallel disables: exactly one succeeds", async () => {
    const email = await newUser();
    const { backup } = await enable(email);
    const u = await fresh(email);
    const results = await Promise.all([auth.disableTwoFactor(u, PASSWORD, backup[0]), auth.disableTwoFactor(u, PASSWORD, backup[1])]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await fresh(email)).totpEnabledAt).toBeNull();
  });
});

describe("every website sign-in route enforces the second factor", () => {
  it("password reset returns a challenge, not a session, when 2FA is on", async () => {
    const email = await newUser();
    await enable(email);
    const user = await fresh(email);
    const before = await sessionsOf(user.id);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await auth.requestPasswordReset(email);
    const token = log.mock.calls.map((c) => String(c[0])).join("\n").match(/reset\?token=([\w-]+)/)![1];
    log.mockRestore();
    const r = await auth.resetPassword(token, "a-brand-new-password");
    expect(r.ok && "mfaRequired" in r).toBe(true);
    expect(hasSession(r)).toBe(false);
    expect(await sessionsOf(user.id)).toBe(0); // a reset ends all sessions and makes none
  });
  it("password reset without 2FA still logs in as before", async () => {
    const email = await newUser();
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await auth.requestPasswordReset(email);
    const token = log.mock.calls.map((c) => String(c[0])).join("\n").match(/reset\?token=([\w-]+)/)![1];
    log.mockRestore();
    expect(hasSession(await auth.resetPassword(token, "a-brand-new-password"))).toBe(true);
  });
  it("Google login with 2FA on: a code step, a short-lived HttpOnly cookie, and no session cookie", async () => {
    const email = await newUser();
    await enable(email);
    const user = await fresh(email);
    await db.update(schema.users).set({ googleId: "g-2fa-user" }).where(eq(schema.users.id, user.id));
    const before = await sessionsOf(user.id);
    const res = await googleCallback({ sub: "g-2fa-user", email, email_verified: true });
    expect(res.headers.get("location")).toMatch(/\/login\/2fa$/);
    const mfa = cookieNamed(res, "dh_mfa")!;
    expect(mfa).toMatch(/HttpOnly/i);
    expect(mfa).toMatch(/SameSite=lax/i);
    expect(mfa).toMatch(/Max-Age=300/);
    expect(cookieNamed(res, "dh_session")).toBeUndefined();
    expect(await sessionsOf(user.id)).toBe(before);
    // the cookie holds a real one-time challenge that finishes the login once
    const token = decodeURIComponent(mfa.split(";")[0].split("=")[1]);
    expect((await auth.completeMfa(token, await nextCode(email))).ok).toBe(true);
    expect((await auth.completeMfa(token, await nextCode(email))).ok).toBe(false);
  });
  it("Google login without 2FA keeps the existing experience", async () => {
    const email = `plain-google-${++n}@example.com`;
    const res = await googleCallback({ sub: `g-plain-${n}`, email, email_verified: true, name: "Plain" });
    expect(res.headers.get("location")).toMatch(/\/tasks$/);
    expect(cookieNamed(res, "dh_session")).toMatch(/HttpOnly/i);
    expect(cookieNamed(res, "dh_mfa")).toBeUndefined();
  });
  it("the app flow gets a challenge in the URL fragment, not a token", async () => {
    const email = await newUser();
    await enable(email);
    const user = await fresh(email);
    await db.update(schema.users).set({ googleId: "g-app-user" }).where(eq(schema.users.id, user.id));
    google.profile = { sub: "g-app-user", email, email_verified: true };
    const { url, nonce } = auth.googleStart("CLIENT", "deskhand://auth");
    const state = new URL(url).searchParams.get("state")!;
    const res = await callbackRoute.GET(new Request(`http://localhost:3000/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, { headers: { cookie: `dh_oauth=${nonce}` } }));
    const loc = res.headers.get("location")!;
    expect(loc).toMatch(/^deskhand:\/\/auth#mfa=/);
    expect(loc).not.toMatch(/token=/);
  });
});

describe("REQUIRE_2FA is enforced on the server", () => {
  const input = { title: "Fix my login", category: "bug", description: "Login fails on mobile", acceptance: "It works", stacks: ["Next.js"], estimatedHours: 2, budget: 100, dueDays: 5 };
  const twoFactorError = /two-factor/i;

  it("is off by default: nobody is forced", async () => {
    delete process.env.REQUIRE_2FA;
    const email = await newUser();
    const r = await service.createTask(await fresh(email), input);
    expect(r.ok || !twoFactorError.test(r.error)).toBe(true);
    expect(auth.needsTwoFactor(await fresh(email))).toBe(false);
  });
  it("when on, blocks posting, hiring and accepting for accounts without 2FA", async () => {
    process.env.REQUIRE_2FA = "true";
    try {
      const client = await fresh(await newUser("CLIENT"));
      const dev = await fresh(await newUser("DEVELOPER"));
      const post = await service.createTask(client, input);
      expect(!post.ok && post.error).toMatch(twoFactorError);
      const hire = await service.performTaskAction(client, "any-task", { type: "hire", developerId: dev.id });
      expect(!hire.ok && hire.error).toMatch(twoFactorError);
      const accept = await service.performTaskAction(dev, "any-task", { type: "accept" });
      expect(!accept.ok && accept.error).toMatch(twoFactorError);
      expect(await db.query.tasks.findMany({ where: eq(schema.tasks.clientId, client.id) })).toHaveLength(0);
    } finally {
      delete process.env.REQUIRE_2FA;
    }
  });
  it("when on, lets accounts that enrolled through", async () => {
    process.env.REQUIRE_2FA = "true";
    try {
      const email = await newUser("CLIENT");
      await enable(email);
      const r = await service.createTask(await fresh(email), input);
      expect(r.ok || !twoFactorError.test(r.error)).toBe(true);
    } finally {
      delete process.env.REQUIRE_2FA;
    }
  });
});

describe("errors and logs never reveal secrets", () => {
  it("failures and the whole flow print no secret, hash or password", async () => {
    const spies = (["log", "error", "warn", "info"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    try {
      const email = await newUser();
      const { secret, backup } = await enable(email);
      const u = await fresh(email);
      const messages: string[] = [];
      const note = (r: { ok: boolean; error?: string }) => { if (!r.ok && r.error) messages.push(r.error); };
      note(await auth.completeMfa(await challengeFor(email), "000000"));
      note(await auth.disableTwoFactor(u, "wrong-password-1", "000000"));
      note(await auth.disableTwoFactor(u, PASSWORD, "000000"));
      note(await auth.regenerateRecoveryCodes(u, "000000"));
      note(await auth.confirmTwoFactor(u, "000000"));
      note(await auth.startTwoFactorSetup(u, { password: PASSWORD }));
      expect(messages.length).toBeGreaterThan(4);
      const stored = await fresh(email);
      const secrets = [secret, stored.totpSecret!, stored.passwordHash!, PASSWORD, "wrong-password-1", ...JSON.parse(stored.recoveryCodes), ...backup];
      const seen = [...messages, ...spies.flatMap((s) => s.mock.calls.map((c) => c.map(String).join(" ")))].join("\n");
      for (const s of secrets) expect(seen).not.toContain(s);
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
});
