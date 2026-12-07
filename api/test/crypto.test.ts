import { describe, expect, it } from "vitest";
import { randomToken, sha256Base64url, sha256Hex, timingSafeEqual, uuidv7 } from "../src/lib/crypto";

describe("uuidv7", () => {
  it("gera UUID v7 válido com 36 caracteres", () => {
    const id = uuidv7();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("codifica o timestamp nos 48 bits iniciais (ordenável no tempo)", () => {
    const now = 1_765_065_600_123;
    const hex = uuidv7(now).replace(/-/g, "").slice(0, 12);
    expect(parseInt(hex, 16)).toBe(now);
    expect(uuidv7(now) < uuidv7(now + 1)).toBe(true);
  });
});

describe("hash e tokens", () => {
  it("SHA-256 base64url tem 43 caracteres (casa com o CHECK da tabela)", async () => {
    expect(await sha256Base64url(randomToken())).toHaveLength(43);
  });

  it("SHA-256 hex corresponde ao vetor conhecido", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("randomToken gera 43 caracteres base64url distintos", () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(randomToken());
  });

  it("timingSafeEqual compara corretamente", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});
