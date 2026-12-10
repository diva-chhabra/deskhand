// Two-factor authentication with authenticator apps (TOTP, RFC 6238), using only Node's built-in crypto.
// Works with Google Authenticator, Authy, 1Password, Microsoft Authenticator and similar apps.

import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt } from "node:crypto";
import { safeEqual, sha256 } from "./crypto";

const STEP_SECONDS = 30;
const DIGITS = 6;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// ---------- Base32 (what authenticator apps expect for the secret) ----------

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.replace(/=+$/, "").replace(/\s+/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error("Invalid base32 character");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

// ---------- One-time codes ----------

/** A new random secret, 160 bits, base32. */
export function generateSecret(): string {
  return base32Encode(randomBytes(20));
}

/** The time step a moment falls in (each step lasts 30 seconds). */
export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);

export function codeForStep(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 0xf;
  const bin = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(bin % 10 ** DIGITS).padStart(DIGITS, "0");
}

/**
 * Checks a code against the current step and one step either side (clock drift).
 * Returns the matching step, or null. `lastUsedStep` blocks replaying a code that was already accepted.
 */
export function verifyCode(secret: string, input: string, lastUsedStep: number | null = null, now = Date.now()): number | null {
  const code = input.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const current = stepAt(now);
  let match: number | null = null;
  for (const step of [current - 1, current, current + 1]) {
    // Compare every candidate so timing doesn't reveal which one matched.
    if (safeEqual(codeForStep(secret, step), code) && match === null) match = step;
  }
  if (match === null) return null;
  if (lastUsedStep !== null && match <= lastUsedStep) return null;
  return match;
}

/** The link a QR code carries; authenticator apps read it to add the account. */
export function otpauthUri(secret: string, email: string, issuer = "Deskhand"): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(email)}`;
  const params = new URLSearchParams({ secret, issuer, algorithm: "SHA1", digits: String(DIGITS), period: String(STEP_SECONDS) });
  return `otpauth://totp/${label}?${params}`;
}

/** Splits a secret into groups of four for easier typing: "ABCD EFGH ...". */
export const prettySecret = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

// ---------- Keeping the secret safe in the database ----------

function key(sessionSecret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", sessionSecret, "deskhand-totp-v1", "totp secret encryption", 32));
}

/** AES-256-GCM, so a copy of the database alone can't be used to generate codes. Stored as "v1.<iv>.<tag>.<data>". */
export function encryptSecret(secret: string, sessionSecret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(sessionSecret), iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(stored: string, sessionSecret: string): string | null {
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(sessionSecret), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// ---------- Backup codes (for when the phone is lost) ----------

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I, easier to read out

/** Ten single-use codes like "K7QM-2XPD". Show them once; only hashes are stored. */
export function generateRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const pick = () => Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
    return `${pick()}-${pick()}`;
  });
}

export const normaliseRecoveryCode = (input: string) => input.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashRecoveryCode = (code: string) => sha256(normaliseRecoveryCode(code));
