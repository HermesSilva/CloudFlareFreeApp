// Integração com D1 real (Miniflare via getPlatformProxy), banco em memória por execução.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Env } from "../src/env";
import type { VerifiedIdentity } from "../src/auth/providers";
import { findActiveUser, loginWithIdentity, revokeByToken, rotateRefreshToken } from "../src/auth/repository";

const TTL = 30 * 24 * 60 * 60 * 1000;
let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;
let db: D1Database;

const identity = (subject: string, overrides: Partial<VerifiedIdentity> = {}): VerifiedIdentity => ({
  provider: "google",
  subject,
  email: `${subject}@exemplo.com`,
  emailVerified: true,
  name: "Ana Souza",
  avatarUrl: null,
  ...overrides,
});

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ configPath: join(import.meta.dirname, "..", "wrangler.jsonc"), persist: false });
  db = proxy.env.DB;
  const sql = readFileSync(join(import.meta.dirname, "..", "migrations", "0001_auth.sql"), "utf8");
  // Remove comentários e executa statement a statement.
  const statements = sql
    .replace(/--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) await db.prepare(statement).run();
});

afterAll(async () => {
  await proxy?.dispose();
});

describe("login", () => {
  it("cria usuário no primeiro login e reutiliza no segundo", async () => {
    const first = await loginWithIdentity(db, identity("sub-1"), TTL);
    const second = await loginWithIdentity(db, identity("sub-1", { name: "Outro Nome" }), TTL);

    expect(first.user.id).toHaveLength(36);
    expect(second.user.id).toBe(first.user.id);
    expect(second.user.name).toBe("Ana Souza"); // nome não é sobrescrito em logins seguintes
    const users = await db.prepare("SELECT COUNT(*) AS n FROM users").first<{ n: number }>();
    expect(users?.n).toBe(1);
  });

  it("mesmo subject em provedores diferentes gera contas distintas (sem vínculo automático)", async () => {
    const google = await loginWithIdentity(db, identity("sub-2"), TTL);
    const apple = await loginWithIdentity(db, identity("sub-2", { provider: "apple" }), TTL);
    expect(apple.user.id).not.toBe(google.user.id);
  });

  it("logins simultâneos da mesma identidade não duplicam usuário", async () => {
    const results = await Promise.all([1, 2, 3].map(() => loginWithIdentity(db, identity("sub-3"), TTL)));
    expect(new Set(results.map((r) => r.user.id)).size).toBe(1);
  });
});

describe("refresh token", () => {
  it("rotaciona: token antigo deixa de valer e o novo funciona", async () => {
    const { refresh } = await loginWithIdentity(db, identity("sub-4"), TTL);
    const rotated = await rotateRefreshToken(db, refresh.token, TTL);
    expect(rotated.kind).toBe("ok");
    if (rotated.kind !== "ok") return;
    expect(rotated.refresh.token).not.toBe(refresh.token);

    const again = await rotateRefreshToken(db, rotated.refresh.token, TTL);
    expect(again.kind).toBe("ok");
  });

  it("reuso de token já usado revoga a família inteira", async () => {
    const { refresh } = await loginWithIdentity(db, identity("sub-5"), TTL);
    const rotated = await rotateRefreshToken(db, refresh.token, TTL);
    if (rotated.kind !== "ok") throw new Error("rotação falhou");

    expect((await rotateRefreshToken(db, refresh.token, TTL)).kind).toBe("reused");
    // O token legítimo mais novo também foi revogado (o atacante e a vítima perdem a sessão).
    expect((await rotateRefreshToken(db, rotated.refresh.token, TTL)).kind).toBe("invalid");
  });

  it("token expirado é inválido", async () => {
    const { refresh } = await loginWithIdentity(db, identity("sub-6"), 1_000, Date.now() - 10_000);
    expect((await rotateRefreshToken(db, refresh.token, TTL)).kind).toBe("invalid");
  });

  it("logout revoga a família e outras sessões continuam válidas", async () => {
    const phone = await loginWithIdentity(db, identity("sub-7"), TTL);
    const tablet = await loginWithIdentity(db, identity("sub-7"), TTL);

    await revokeByToken(db, phone.refresh.token);
    expect((await rotateRefreshToken(db, phone.refresh.token, TTL)).kind).toBe("invalid");
    expect((await rotateRefreshToken(db, tablet.refresh.token, TTL)).kind).toBe("ok");
  });

  it("usuário excluído logicamente não renova nem aparece", async () => {
    const { user, refresh } = await loginWithIdentity(db, identity("sub-8"), TTL);
    await db.prepare("UPDATE users SET deleted_at = ?1 WHERE id = ?2").bind(Date.now(), user.id).run();

    expect((await rotateRefreshToken(db, refresh.token, TTL)).kind).toBe("invalid");
    expect(await findActiveUser(db, user.id)).toBeNull();
  });
});
