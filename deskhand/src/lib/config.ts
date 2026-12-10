// Settings read from environment variables (.env locally, the host's settings in production).

export const config = {
  /** Public address of this website, used in email links. */
  siteUrl: (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  /** Comma-separated emails that get the admin page (approve developers, resolve disputes). */
  adminEmails: (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean),
  /** Emails are sent through Resend when this is set; otherwise they're printed in the server log. */
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Deskhand <onboarding@resend.dev>",
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    // Overridable only so automated tests can use a fake Google.
    authUrl: process.env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: process.env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token",
    userInfoUrl: process.env.GOOGLE_USERINFO_URL ?? "https://openidconnect.googleapis.com/v1/userinfo",
  },
  /** Where the app may ask to be sent back after Google sign-in. */
  appReturnPrefixes: ["deskhand://", "exp://", ...(process.env.APP_URLS ?? "http://localhost:8081").split(",").map((s) => s.trim()).filter(Boolean)],
  /** Set REQUIRE_2FA=true to make everyone turn on two-factor authentication before posting, hiring or accepting work. */
  get requireTwoFactor() {
    return process.env.REQUIRE_2FA === "true";
  },
  sessionDays: 30,
  /** Set REQUIRE_EMAIL_VERIFICATION=false for an early beta before you have an email domain. */
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION !== "false",
  /** Show email links on screen when no email service is set up (local testing only, never in a real deployment). */
  showDevLinks: process.env.DEV_EMAIL_LINKS === "1",
  isProduction: process.env.NODE_ENV === "production",
};

export const googleEnabled = () => Boolean(config.google.clientId && config.google.clientSecret);

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("Set SESSION_SECRET (16+ characters) in .env");
  return s;
}
