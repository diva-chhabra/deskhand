// In production the temporary code-step cookie must also be Secure.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PASSWORD, closeFakeGoogle, google } from "./helpers/env";

Reflect.set(process.env, "NODE_ENV", "production");

afterAll(closeFakeGoogle);

describe("cookies in production", () => {
  it("the code-step cookie is HttpOnly, Secure, SameSite and expires in 5 minutes", async () => {
    const { migrate } = await import("drizzle-orm/libsql/migrator");
    const { db } = await import("../src/lib/db");
    await migrate(db, { migrationsFolder: "./drizzle" });
    const auth = await import("../src/lib/auth");
    const totp = await import("../src/lib/totp");
    const route = await import("../src/app/api/auth/google/callback/route");

    const email = "prod-cookie@example.com";
    const signed = await auth.signUp({ email, password: PASSWORD, name: "Cookie User", role: "CLIENT", acceptTerms: true });
    if (!signed.ok) throw new Error(signed.error);
    const start = await auth.startTwoFactorSetup(signed.user, { password: PASSWORD });
    if (!start.ok) throw new Error(start.error);
    const done = await auth.confirmTwoFactor(signed.user, totp.codeForStep(start.secret, totp.stepAt(Date.now())));
    expect(done.ok).toBe(true);
    const { schema } = { schema: await import("../src/db/schema") };
    const { eq } = await import("drizzle-orm");
    await db.update(schema.users).set({ googleId: "g-prod" }).where(eq(schema.users.id, signed.user.id));

    google.profile = { sub: "g-prod", email, email_verified: true };
    const { url, nonce } = auth.googleStart("CLIENT", null);
    const state = new URL(url).searchParams.get("state")!;
    const res = await route.GET(new Request(`http://localhost:3000/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, { headers: { cookie: `dh_oauth=${nonce}` } }));
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("dh_mfa="))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Max-Age=300/);
  });
});
