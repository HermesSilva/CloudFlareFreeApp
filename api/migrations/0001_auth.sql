-- Migration 0001: autenticação (usuários, identidades de provedores, refresh tokens).
-- Regras: skill d1-modelagem (STRICT, UUIDv7, epoch ms, exclusão lógica, índices justificados).

CREATE TABLE users (
  id          TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),
  name        TEXT    CHECK (name IS NULL OR length(name) <= 200),
  email       TEXT    CHECK (email IS NULL OR length(email) <= 320),
  avatar_url  TEXT    CHECK (avatar_url IS NULL OR length(avatar_url) <= 2048),
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  deleted_at  INTEGER,
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
) STRICT;
-- Sem created_by/updated_by: o próprio usuário é a origem do registro.

CREATE TABLE user_identities (
  id              TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),
  -- CASCADE justificado: identidade só existe atrelada ao usuário (expurgo LGPD apaga ambos).
  user_id         TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider        TEXT    NOT NULL CHECK (provider IN ('google', 'apple')),
  subject         TEXT    NOT NULL CHECK (length(subject) BETWEEN 1 AND 255),
  email           TEXT    CHECK (email IS NULL OR length(email) <= 320),
  email_verified  INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  last_login_at   INTEGER NOT NULL,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  version         INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
) STRICT;

-- Login: busca por (provider, subject).
CREATE UNIQUE INDEX uq_user_identities__provider_subject ON user_identities (provider, subject);
-- FK + listagem de identidades do usuário (exclusão de conta).
CREATE INDEX ix_user_identities__user_id ON user_identities (user_id);

-- Tabela técnica: sem colunas de auditoria/versão.
CREATE TABLE refresh_tokens (
  id           TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),
  family_id    TEXT    NOT NULL CHECK (length(family_id) = 36),
  user_id      TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT    NOT NULL CHECK (length(token_hash) = 43),  -- SHA-256 base64url
  expires_at   INTEGER NOT NULL,
  created_at   INTEGER NOT NULL,
  used_at      INTEGER,          -- preenchido na rotação; reuso => revoga a família
  revoked_at   INTEGER,
  replaced_by  TEXT    CHECK (replaced_by IS NULL OR length(replaced_by) = 36)
) STRICT;

-- Renovação: busca pelo hash do token apresentado.
CREATE UNIQUE INDEX uq_refresh_tokens__token_hash ON refresh_tokens (token_hash);
-- Revogação da família inteira (logout / reuso detectado).
CREATE INDEX ix_refresh_tokens__family_id ON refresh_tokens (family_id);
-- FK + revogação de todas as sessões do usuário (exclusão de conta).
CREATE INDEX ix_refresh_tokens__user_id ON refresh_tokens (user_id);
