import type { UserProfile } from "@app/contracts";

/** Perfil vindo do banco; o papel de dono é calculado na camada de rota. */
export type StoredProfile = Omit<UserProfile, "isOwner">;
import { randomToken, sha256Base64url, uuidv7 } from "../lib/crypto";
import type { VerifiedIdentity } from "./providers";

/**
 * Acesso a dados de autenticação. Regras: skill d1-dml
 * (prepared statements, batch = 1 round-trip atômico, colunas explícitas, sem leitura-depois-decisão).
 */

interface UserRow {
  id: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
}

const toProfile = (row: UserRow): StoredProfile => ({
  id: row.id,
  name: row.name,
  email: row.email,
  avatarUrl: row.avatar_url,
});

export interface NewRefreshToken {
  token: string;
  expiresAt: number;
}

/**
 * Cria (se preciso) usuário + identidade e abre uma nova família de refresh token.
 * Tudo em um único batch: 1 round-trip, atômico, sem corrida entre logins simultâneos.
 */
export async function loginWithIdentity(
  db: D1Database,
  identity: VerifiedIdentity,
  refreshTtlMs: number,
  now = Date.now(),
): Promise<{ user: StoredProfile; refresh: NewRefreshToken }> {
  const newUserId = uuidv7(now);
  const refresh = randomToken();
  const refreshHash = await sha256Base64url(refresh);
  const refreshExpiresAt = now + refreshTtlMs;
  const familyId = uuidv7(now);

  const results = await db.batch<UserRow>([
    // 1) Usuário novo somente se a identidade ainda não existe.
    db
      .prepare(
        `INSERT INTO users (id, name, email, avatar_url, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?5
         WHERE NOT EXISTS (
           SELECT 1 FROM user_identities WHERE provider = ?6 AND subject = ?7
         )`,
      )
      .bind(newUserId, identity.name, identity.email, identity.avatarUrl, now, identity.provider, identity.subject),

    // 2) Identidade: cria ou registra o login.
    db
      .prepare(
        `INSERT INTO user_identities
           (id, user_id, provider, subject, email, email_verified, last_login_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?7)
         ON CONFLICT (provider, subject) DO UPDATE SET
           email = COALESCE(excluded.email, user_identities.email),
           email_verified = excluded.email_verified,
           last_login_at = excluded.last_login_at,
           updated_at = excluded.updated_at,
           version = user_identities.version + 1`,
      )
      .bind(
        uuidv7(now),
        newUserId,
        identity.provider,
        identity.subject,
        identity.email,
        identity.emailVerified ? 1 : 0,
        now,
      ),

    // 3) Nova família de refresh token para o dono da identidade (usuário ativo).
    db
      .prepare(
        `INSERT INTO refresh_tokens (id, family_id, user_id, token_hash, expires_at, created_at)
         SELECT ?1, ?2, i.user_id, ?3, ?4, ?5
         FROM user_identities i
         JOIN users u ON u.id = i.user_id AND u.deleted_at IS NULL
         WHERE i.provider = ?6 AND i.subject = ?7`,
      )
      .bind(uuidv7(now), familyId, refreshHash, refreshExpiresAt, now, identity.provider, identity.subject),

    // 4) Perfil para a resposta.
    db
      .prepare(
        `SELECT u.id, u.name, u.email, u.avatar_url
         FROM user_identities i
         JOIN users u ON u.id = i.user_id AND u.deleted_at IS NULL
         WHERE i.provider = ?1 AND i.subject = ?2`,
      )
      .bind(identity.provider, identity.subject),
  ]);

  const row = results[3]?.results[0];
  if (!row) throw new Error("Conta desativada ou inconsistente após login.");
  return { user: toProfile(row), refresh: { token: refresh, expiresAt: refreshExpiresAt } };
}

interface RefreshRow {
  id: string;
  family_id: string;
  user_id: string;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
}

export type RotateResult =
  | { kind: "ok"; userId: string; refresh: NewRefreshToken }
  | { kind: "invalid" }
  | { kind: "reused" };

/**
 * Rotação de refresh token com detecção de reuso.
 * Token já usado => possível roubo => revoga a família inteira.
 */
export async function rotateRefreshToken(
  db: D1Database,
  presentedToken: string,
  refreshTtlMs: number,
  now = Date.now(),
): Promise<RotateResult> {
  const presentedHash = await sha256Base64url(presentedToken);

  const current = await db
    .prepare(
      `SELECT r.id, r.family_id, r.user_id, r.expires_at, r.used_at, r.revoked_at
       FROM refresh_tokens r
       JOIN users u ON u.id = r.user_id AND u.deleted_at IS NULL
       WHERE r.token_hash = ?1`,
    )
    .bind(presentedHash)
    .first<RefreshRow>();

  if (!current || current.revoked_at !== null || current.expires_at <= now) {
    return { kind: "invalid" };
  }
  if (current.used_at !== null) {
    await revokeFamily(db, current.family_id, now);
    return { kind: "reused" };
  }

  const nextId = uuidv7(now);
  const nextToken = randomToken();
  const nextHash = await sha256Base64url(nextToken);
  const nextExpiresAt = now + refreshTtlMs;

  const [markUsed] = await db.batch([
    // Marca como usado só se ninguém usou antes (corrida entre duas renovações).
    db
      .prepare(
        `UPDATE refresh_tokens SET used_at = ?1, replaced_by = ?2
         WHERE id = ?3 AND used_at IS NULL AND revoked_at IS NULL`,
      )
      .bind(now, nextId, current.id),
    // Só cria o sucessor se a marcação acima foi desta requisição.
    db
      .prepare(
        `INSERT INTO refresh_tokens (id, family_id, user_id, token_hash, expires_at, created_at)
         SELECT ?1, family_id, user_id, ?2, ?3, ?4
         FROM refresh_tokens WHERE id = ?5 AND replaced_by = ?1`,
      )
      .bind(nextId, nextHash, nextExpiresAt, now, current.id),
  ]);

  if (!markUsed || markUsed.meta.changes !== 1) {
    await revokeFamily(db, current.family_id, now);
    return { kind: "reused" };
  }
  return { kind: "ok", userId: current.user_id, refresh: { token: nextToken, expiresAt: nextExpiresAt } };
}

export async function revokeFamily(db: D1Database, familyId: string, now = Date.now()): Promise<void> {
  await db
    .prepare(`UPDATE refresh_tokens SET revoked_at = ?1 WHERE family_id = ?2 AND revoked_at IS NULL`)
    .bind(now, familyId)
    .run();
}

/** Logout: revoga a família do token apresentado. Silencioso se o token não existir. */
export async function revokeByToken(db: D1Database, presentedToken: string, now = Date.now()): Promise<void> {
  const presentedHash = await sha256Base64url(presentedToken);
  await db
    .prepare(
      `UPDATE refresh_tokens SET revoked_at = ?1
       WHERE revoked_at IS NULL
         AND family_id = (SELECT family_id FROM refresh_tokens WHERE token_hash = ?2)`,
    )
    .bind(now, presentedHash)
    .run();
}

export async function findActiveUser(db: D1Database, userId: string): Promise<StoredProfile | null> {
  const row = await db
    .prepare(`SELECT id, name, email, avatar_url FROM users WHERE id = ?1 AND deleted_at IS NULL`)
    .bind(userId)
    .first<UserRow>();
  return row ? toProfile(row) : null;
}
