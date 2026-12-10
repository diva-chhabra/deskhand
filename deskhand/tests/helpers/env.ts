// Test setup shared by the 2FA test files: a throwaway database, a fake Google, and fresh users.
// Import this FIRST, before anything from src/, because src/lib/config.ts reads the environment when it loads.
import { mkdtempSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.SESSION_SECRET = "test-session-secret-0123456789abcdef";
process.env.DATABASE_URL = `file:${join(mkdtempSync(join(tmpdir(), "dh-2fa-")), "test.db")}`;
process.env.REQUIRE_EMAIL_VERIFICATION = "false";
delete process.env.REQUIRE_2FA;
process.env.SITE_URL = "http://localhost:3000";
process.env.GOOGLE_CLIENT_ID = "test-client";
process.env.GOOGLE_CLIENT_SECRET = "test-secret";

/** What the fake Google answers with. Tests change these between calls. */
export const google = {
  profile: {} as Record<string, unknown>,
  authTime: undefined as number | undefined,
};

const server = http.createServer((req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.url?.startsWith("/token")) {
    const claims = google.authTime === undefined ? {} : { auth_time: google.authTime };
    res.end(JSON.stringify({ access_token: "fake-access-token", id_token: `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s` }));
  } else if (req.url?.startsWith("/userinfo")) {
    res.end(JSON.stringify(google.profile));
  } else {
    res.statusCode = 404;
    res.end("{}");
  }
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
process.env.GOOGLE_AUTH_URL = `${base}/auth`;
process.env.GOOGLE_TOKEN_URL = `${base}/token`;
process.env.GOOGLE_USERINFO_URL = `${base}/userinfo`;

export const closeFakeGoogle = () => new Promise<void>((resolve) => server.close(() => resolve()));

export const PASSWORD = "correct-horse-battery";
