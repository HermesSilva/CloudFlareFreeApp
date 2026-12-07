import { describe, expect, it } from "vitest";
import { issueAccessToken, verifyAccessToken } from "../src/auth/access-token";
import { AppError } from "../src/lib/errors";

const CONFIG = { secret: "segredo-de-teste-com-mais-de-32-caracteres", appSlug: "app-teste" };
const USER = "0193b6a0-0000-7000-8000-000000000001";

describe("access token", () => {
  it("emite e valida devolvendo o userId", async () => {
    const { token, expiresAt } = await issueAccessToken({ userId: USER, isOwner: false }, CONFIG, 900);
    expect(expiresAt).toBeGreaterThan(Date.now());
    await expect(verifyAccessToken(token, CONFIG)).resolves.toEqual({ userId: USER, isOwner: false });
  });

  it("rejeita token expirado com session_expired", async () => {
    const past = Date.now() - 3_600_000;
    const { token } = await issueAccessToken({ userId: USER, isOwner: false }, CONFIG, 60, past);
    await expect(verifyAccessToken(token, CONFIG)).rejects.toMatchObject({ code: "session_expired" });
  });

  it("rejeita token assinado com outro segredo", async () => {
    const { token } = await issueAccessToken({ userId: USER, isOwner: false }, { ...CONFIG, secret: "outro-segredo-com-mais-de-32-caracteres!!" }, 900);
    await expect(verifyAccessToken(token, CONFIG)).rejects.toBeInstanceOf(AppError);
  });

  it("carrega o papel de dono", async () => {
    const { token } = await issueAccessToken({ userId: USER, isOwner: true }, CONFIG, 900);
    await expect(verifyAccessToken(token, CONFIG)).resolves.toEqual({ userId: USER, isOwner: true });
  });

  it("token de outro app (outro slug) não é aceito", async () => {
    const { token } = await issueAccessToken({ userId: USER, isOwner: false }, { ...CONFIG, appSlug: "outro-app" }, 900);
    await expect(verifyAccessToken(token, CONFIG)).rejects.toMatchObject({ code: "invalid_token" });
  });

  it("recusa segredo curto e slug ausente", async () => {
    await expect(issueAccessToken({ userId: USER, isOwner: false }, { ...CONFIG, secret: "curto" }, 900)).rejects.toThrow(/JWT_SECRET/);
    await expect(issueAccessToken({ userId: USER, isOwner: false }, { ...CONFIG, appSlug: "" }, 900)).rejects.toThrow(/APP_SLUG/);
  });
});
