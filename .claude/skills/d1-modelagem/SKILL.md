---
name: d1-modelagem
description: Regras obrigatórias para modelar o banco Cloudflare D1 (SQLite) deste app — criar ou alterar tabelas, colunas, índices, chaves, migrations e schema Drizzle. Use sempre que for criar/alterar schema, escrever migration, revisar modelagem ou planejar crescimento do banco.
---

# Modelagem do banco D1

Ambiente-alvo: Cloudflare D1 no plano **Workers Free**. Toda decisão de modelagem deve respeitar os
limites abaixo. Se uma regra precisar ser quebrada, registre o motivo em comentário na migration.

## 1. Limites que governam a modelagem

| Limite (Free) | Valor | Consequência |
|---|---|---|
| Tamanho por banco | 500 MB | Sem BLOB de arquivo; particionar por domínio se crescer |
| Bancos por conta | 10 (5 GB somados) | Não usar "um banco por cliente" |
| Linhas lidas/dia | 5 M (linhas **varridas**) | Índice para todo filtro e ordenação |
| Linhas escritas/dia | 100 k (cada índice soma +1) | Só índices necessários |
| Linha/BLOB máximo | 2 MB | JSON grande vai para o R2 |
| Parâmetros por query | 100 | Inserts em lote fatiados |
| Execução | uma query por vez por banco | Queries curtas, alvo < 5 ms |

## 2. Convenções de nome

- `snake_case`, sem acento, em inglês ou português — **um idioma só** no projeto inteiro.
- Tabelas no **plural** (`orders`), colunas no singular (`customer_id`).
- FK: `<tabela_no_singular>_id`. Booleano: prefixo `is_`/`has_`. Datas: sufixo `_at`.
- Índices: `ix_<tabela>__<col1>_<col2>`; únicos: `uq_<tabela>__<cols>`; FTS: `<tabela>_fts`.
- Proibido: palavras reservadas SQL como nome, abreviações obscuras, nomes genéricos (`data`, `info`, `value`).

## 3. Colunas obrigatórias em toda tabela de negócio

```sql
CREATE TABLE orders (
  id          TEXT    NOT NULL PRIMARY KEY CHECK (length(id) = 36),  -- UUIDv7 gerado no app
  -- ... colunas de negócio ...
  created_at  INTEGER NOT NULL,                     -- epoch ms UTC
  updated_at  INTEGER NOT NULL,                     -- epoch ms UTC, atualizado em toda escrita
  deleted_at  INTEGER,                              -- exclusão lógica (NULL = ativo)
  version     INTEGER NOT NULL DEFAULT 1,           -- concorrência otimista
  created_by  TEXT    REFERENCES users(id),
  updated_by  TEXT    REFERENCES users(id)
) STRICT;
```

- **UUIDv7** (texto, 36 chars): ordenável no tempo, gerado no cliente → registros offline sem colisão.
  Nunca `AUTOINCREMENT` em tabelas sincronizadas.
- **`STRICT` sempre**: impede o SQLite de aceitar tipo errado silenciosamente.
- Tabelas puramente técnicas (fila, contadores, cache) podem omitir `created_by/updated_by/version`.

## 4. Tipos (STRICT aceita só INTEGER, REAL, TEXT, BLOB, ANY)

| Dado | Tipo | Regra |
|---|---|---|
| Dinheiro | `INTEGER` | Centavos. **Nunca `REAL`** |
| Data/hora | `INTEGER` | Epoch ms UTC; fuso só na apresentação |
| Data sem hora | `TEXT` | `CHECK (d GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')` |
| Booleano | `INTEGER` | `CHECK (is_x IN (0,1))` |
| Enum | `TEXT` | `CHECK (status IN ('draft','paid','canceled'))` |
| JSON | `TEXT` | `CHECK (json_valid(payload))`; nunca para campo que é filtrado |
| E-mail | `TEXT` | Gravar normalizado em minúsculas; `COLLATE NOCASE` no índice único |
| Arquivo | `TEXT` | Só a chave do objeto no R2 + `size`, `mime`, `sha256` |

`NOT NULL` é o padrão; `NULL` só quando "ausência" tem significado de negócio. Use `CHECK` para
regras de domínio (valores ≥ 0, faixas, formatos) — o banco é a última linha de defesa.

## 5. Chaves estrangeiras

- D1 aplica foreign keys. Declare **toda** relação com `REFERENCES`.
- `ON DELETE RESTRICT` (padrão do projeto): com exclusão lógica, exclusão física é exceção
  e deve ser explícita. `CASCADE` só para tabelas filhas puramente dependentes (ex.: itens de pedido)
  e com comentário justificando.
- Toda coluna FK precisa de índice (ou ser a coluna inicial de um índice composto).

## 6. Índices

- Ordem das colunas: **igualdade → intervalo → ordenação**. Ex.: `WHERE tenant_id=? AND status=?
  ORDER BY created_at` → `(tenant_id, status, created_at)`.
- Índice **parcial** para registros ativos: `... WHERE deleted_at IS NULL`.
- Índice de **sincronização** em toda tabela sincronizada: `(updated_at, id)` (ou
  `(tenant_id, updated_at, id)` se multi-tenant).
- Índice **cobrindo** (inclui as colunas do SELECT) para as 3–5 consultas mais frequentes.
- Busca textual: **FTS5** (`CREATE VIRTUAL TABLE x_fts USING fts5(...)`), nunca `LIKE '%termo%'`.
- Cada índice custa escrita: justifique índices além de PK, FKs, sync e consultas de tela.
- Validar com `EXPLAIN QUERY PLAN`: a saída deve ser `SEARCH ... USING INDEX`, nunca `SCAN` em tabela
  que pode passar de ~1.000 linhas.

## 7. Multi-tenant (se aplicável)

- Coluna `tenant_id TEXT NOT NULL` em toda tabela de negócio, **primeira coluna** de todo índice.
- Todo acesso filtra por `tenant_id` vindo do token, nunca do corpo da requisição.
- Isolamento forte/realtime por cliente → Durable Object com SQLite, não um banco D1 por cliente.

## 8. Dados sensíveis e LGPD

- Coletar o mínimo. Classificar cada coluna: público, interno, pessoal, sensível.
- Dados sensíveis (documento, saúde, financeiro) cifrados na aplicação com AES-GCM (WebCrypto);
  chave em `wrangler secret`, nunca no banco ou no código. Guardar `key_version` para rotação.
- Senhas (se houver): nunca em texto; ver regras de hash na skill de back-end/autenticação.
- Tabela `audit_log` (append-only) para ações sensíveis: quem, o quê, quando, id do alvo, IP truncado.
- Exclusão de conta: anonimizar ou apagar fisicamente os dados pessoais (exigência Apple/Google/LGPD);
  `deleted_at` sozinho **não** atende.

## 9. Migrations

- Fonte da verdade: arquivos SQL em `migrations/NNNN_descricao.sql`, versionados no git.
- Fluxo: editar `db/schema.ts` (Drizzle) → `drizzle-kit generate` → **revisar o SQL**, adicionar
  `STRICT`, `CHECK` e índices parciais que o gerador não emite → `wrangler d1 migrations apply --local`
  → testes → CI aplica em staging e depois em produção, **antes** do deploy do código.
- **Nunca** editar uma migration já aplicada em qualquer ambiente; criar outra.
- **Expandir → migrar → contrair**: apps antigos ficam instalados por meses. Toda mudança deve manter a
  API compatível com a versão mínima suportada do app:
  1. adicionar coluna/tabela nova (nullable ou com default);
  2. código grava nas duas formas e backfill em lotes;
  3. só remover o antigo quando a versão mínima do app não depender mais dele.
- SQLite não altera tipo/constraint de coluna: recriar tabela (`CREATE new` → `INSERT SELECT` →
  `DROP` → `RENAME`) dentro da mesma migration.
- Backfill grande: em lotes (ex.: 1.000 linhas) via job/cron, respeitando 100 k escritas/dia.
- Antes de migration destrutiva em produção: registrar o bookmark do Time Travel
  (`wrangler d1 time-travel info`) para restauração.

## 10. Checklist de revisão (todos obrigatórios)

- [ ] `STRICT`, colunas padrão (§3) e tipos conforme §4
- [ ] Todo FK declarado e indexado
- [ ] Toda consulta prevista tem índice; `EXPLAIN QUERY PLAN` sem `SCAN` indevido
- [ ] Índice de sincronização presente
- [ ] Nenhum arquivo/BLOB grande; nenhum JSON usado em filtro
- [ ] `CHECK` para enums, booleanos, valores e formatos
- [ ] Dados pessoais classificados; sensíveis cifrados
- [ ] Migration nova, compatível com o app mínimo suportado, testada localmente
- [ ] Estimativa de tamanho: linhas/ano × bytes/linha cabe no orçamento de 500 MB
