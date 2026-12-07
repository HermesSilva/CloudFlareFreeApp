-- Migration 0002: formulário de contato, configurações do app e dispositivos de push (FCM).
-- Regras: skill d1-modelagem.

CREATE TABLE contacts (
  id                 TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),
  name               TEXT    NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
  email              TEXT    CHECK (email IS NULL OR length(email) <= 320),
  phone              TEXT    CHECK (phone IS NULL OR length(phone) <= 32),
  company            TEXT    CHECK (company IS NULL OR length(company) <= 120),
  interest           TEXT    CHECK (interest IS NULL OR length(interest) <= 120),
  subject            TEXT    CHECK (subject IS NULL OR length(subject) <= 150),
  message            TEXT    NOT NULL CHECK (length(message) BETWEEN 10 AND 4000),
  preferred_channel  TEXT    CHECK (preferred_channel IS NULL OR preferred_channel IN ('email', 'phone', 'whatsapp')),
  consent_at         INTEGER NOT NULL,                         -- aceite LGPD
  source             TEXT    CHECK (source IS NULL OR length(source) <= 200),
  locale             TEXT    CHECK (locale IS NULL OR length(locale) <= 20),
  country            TEXT    CHECK (country IS NULL OR length(country) = 2),
  user_id            TEXT    REFERENCES users(id),             -- quando enviado por usuário logado
  ip_hash            TEXT    NOT NULL CHECK (length(ip_hash) = 43), -- SHA-256 com sal; nunca o IP puro
  user_agent         TEXT    CHECK (user_agent IS NULL OR length(user_agent) <= 300),
  status             TEXT    NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'answered', 'archived', 'spam')),
  notified_at        INTEGER,                                  -- push entregue ao dono
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  deleted_at         INTEGER,
  version            INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  updated_by         TEXT    REFERENCES users(id),
  CHECK (email IS NOT NULL OR phone IS NOT NULL)
) STRICT;

-- Caixa de entrada do dono (todos, mais recentes primeiro, keyset).
CREATE INDEX ix_contacts__created_at_id ON contacts (created_at, id) WHERE deleted_at IS NULL;
-- Caixa de entrada filtrada por status.
CREATE INDEX ix_contacts__status_created_at_id ON contacts (status, created_at, id) WHERE deleted_at IS NULL;
-- Limite de envios por IP na última hora.
CREATE INDEX ix_contacts__ip_hash_created_at ON contacts (ip_hash, created_at);
-- FK.
CREATE INDEX ix_contacts__user_id ON contacts (user_id) WHERE user_id IS NOT NULL;

-- Tabela técnica chave/valor (ex.: owner.phone). Chave textual em vez de UUID: são poucas e fixas.
CREATE TABLE app_settings (
  key         TEXT    NOT NULL PRIMARY KEY CHECK (length(key) BETWEEN 1 AND 64),
  value       TEXT    NOT NULL CHECK (length(value) <= 2000),
  updated_at  INTEGER NOT NULL,
  updated_by  TEXT    REFERENCES users(id),
  version     INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1)
) STRICT;

-- Tabela técnica: um registro por token FCM.
CREATE TABLE push_devices (
  id            TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),
  user_id       TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token         TEXT    NOT NULL CHECK (length(token) BETWEEN 20 AND 4096),
  platform      TEXT    NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  is_owner      INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0, 1)), -- definido pelo token de acesso no registro
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  last_seen_at  INTEGER NOT NULL
) STRICT;

-- Upsert por token.
CREATE UNIQUE INDEX uq_push_devices__token ON push_devices (token);
-- FK + remoção de dispositivos do usuário.
CREATE INDEX ix_push_devices__user_id ON push_devices (user_id);
-- Envio ao dono: lê só os dispositivos de donos.
CREATE INDEX ix_push_devices__owner ON push_devices (token) WHERE is_owner = 1;
