import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  codeForStep,
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateSecret,
  hashRecoveryCode,
  otpauthUri,
  stepAt,
  verifyCode,
} from "../src/lib/totp";

// RFC 6238 test secret "12345678901234567890" (SHA-1). The RFC lists 8-digit codes; ours are the last 6 digits.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("totp", () => {
  it("matches the RFC 6238 test vectors", () => {
    expect(codeForStep(RFC_SECRET, stepAt(59_000))).toBe("287082");
    expect(codeForStep(RFC_SECRET, stepAt(1_111_111_109_000))).toBe("081804");
    expect(codeForStep(RFC_SECRET, stepAt(1_111_111_111_000))).toBe("050471");
    expect(codeForStep(RFC_SECRET, stepAt(1_234_567_890_000))).toBe("005924");
    expect(codeForStep(RFC_SECRET, stepAt(20_000_000_000_000))).toBe("353130");
  });
  it("round-trips base32", () => {
    const secret = generateSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(secret))).toBe(secret);
  });
  it("accepts the current code and one step of clock drift, nothing else", () => {
    const now = 1_700_000_000_000;
    const s = stepAt(now);
    expect(verifyCode(RFC_SECRET, codeForStep(RFC_SECRET, s), null, now)).toBe(s);
    expect(verifyCode(RFC_SECRET, codeForStep(RFC_SECRET, s - 1), null, now)).toBe(s - 1);
    expect(verifyCode(RFC_SECRET, codeForStep(RFC_SECRET, s + 1), null, now)).toBe(s + 1);
    expect(verifyCode(RFC_SECRET, codeForStep(RFC_SECRET, s + 2), null, now)).toBeNull();
    expect(verifyCode(RFC_SECRET, codeForStep(RFC_SECRET, s - 2), null, now)).toBeNull();
  });
  it("rejects malformed input and replayed codes", () => {
    const now = 1_700_000_000_000;
    const s = stepAt(now);
    const code = codeForStep(RFC_SECRET, s);
    expect(verifyCode(RFC_SECRET, "12345", null, now)).toBeNull();
    expect(verifyCode(RFC_SECRET, "abcdef", null, now)).toBeNull();
    expect(verifyCode(RFC_SECRET, `${code.slice(0, 3)} ${code.slice(3)}`, null, now)).toBe(s); // spaces are fine
    expect(verifyCode(RFC_SECRET, code, s, now)).toBeNull(); // same step already used
    expect(verifyCode(RFC_SECRET, code, s - 1, now)).toBe(s);
  });
  it("builds a link authenticator apps understand", () => {
    const uri = otpauthUri("ABCDEFGH", "a@b.com");
    expect(uri.startsWith("otpauth://totp/Deskhand:a%40b.com?")).toBe(true);
    expect(uri).toContain("secret=ABCDEFGH");
    expect(uri).toContain("issuer=Deskhand");
  });
});

describe("secret encryption", () => {
  const key = "a-long-session-secret-for-tests";
  it("round-trips and uses a fresh IV each time", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP", key);
    expect(a).not.toContain("JBSWY3DPEHPK3PXP");
    expect(a).not.toBe(encryptSecret("JBSWY3DPEHPK3PXP", key));
    expect(decryptSecret(a, key)).toBe("JBSWY3DPEHPK3PXP");
  });
  it("fails safely with the wrong key or tampered data", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP", key);
    expect(decryptSecret(a, "another-secret-another-secret")).toBeNull();
    expect(decryptSecret(a.slice(0, -2) + "xx", key)).toBeNull();
    expect(decryptSecret("garbage", key)).toBeNull();
  });
});

describe("backup codes", () => {
  it("makes ten distinct readable codes and hashes them case- and dash-insensitively", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(hashRecoveryCode(codes[0].toLowerCase())).toBe(hashRecoveryCode(codes[0].replace("-", " ")));
  });
});
