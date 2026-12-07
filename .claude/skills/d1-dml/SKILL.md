---
name: d1-dml
description: Regras para escrever consultas e gravações (SELECT, INSERT, UPDATE, DELETE, upsert, batch, paginação, sincronização, cache) no Cloudflare D1 a partir do Worker, economizando linhas lidas/escritas e queries por requisição. Use ao criar ou revisar qualquer acesso a dados na API, endpoints, repositórios ou jobs.
---

# Manipulação de dados no D1 (DML)

Objetivo: cada requisição gasta o mínimo de **queries**, **linhas varridas** e **CPU** (10 ms/req no
Free). Limites: 50 queries por requisição, 5 M linhas lidas/dia, 100 k linhas escritas/dia.

## 1. Orçamento por requisição

| Métrica | Alvo | Máximo aceito |
|---|---|---|
| Round-trips ao D1 | 1 | 3 |
| Statements | ≤ 5 | 20 |
| Linhas lidas (`meta.rows_read`) | ≤ 10 × linhas retornadas | 1.000 |
| Linhas escritas | só as necessárias | 100 |

- Agrupe statements independentes em **um** `env.DB.batch([...])`: um round-trip, execução atômica.
- Proibido N+1: nunca query dentro de loop. Use `IN (...)` (≤ 100 parâmetros) ou `JOIN`.
- Em dev/staging, logar `meta.rows_read`, `meta.rows_written` e `meta.duration` por rota; teste que
  ultrapassar o máximo **falha**.

## 2. Segurança

- **Sempre** `prepare(sql).bind(...)`. Proibido concatenar/interpolar valor em SQL.
- Nomes dinâmicos (coluna de ordenação, filtro) só via **allowlist** no código.
- `tenant_id`/`user_id` vêm do token validado, nunca do corpo/URL.
- Toda query de leitura de negócio inclui `deleted_at IS NULL` (salvo endpoints de sync/auditoria).
- Entrada validada com Zod **antes** de chegar ao SQL; tamanhos máximos em strings e arrays.
- Erros do banco nunca vão crus ao cliente: mapear para código de erro do app e logar o detalhe.

## 3. Leitura

- Colunas explícitas — **proibido `SELECT *`** (economiza CPU e protege contra vazamento de coluna nova).
- Sempre `LIMIT` (padrão 50, máximo 200).
- Paginação **keyset**, nunca `OFFSET` (OFFSET varre e cobra todas as linhas puladas):
  ```sql
  SELECT id, title, created_at FROM orders
  WHERE tenant_id = ?1 AND deleted_at IS NULL
    AND (created_at, id) < (?2, ?3)          -- cursor da página anterior
  ORDER BY created_at DESC, id DESC
  LIMIT ?4;
  ```
  O cursor devolvido ao cliente é opaco (base64 de `created_at|id`).
- `COUNT(*)` em tabela grande é varredura: mantenha contadores em tabela própria atualizados no mesmo
  `batch` da escrita, ou mostre "mais de N".
- Busca textual: FTS5 (`MATCH`), nunca `LIKE '%x%'`.
- Antes de aceitar uma query nova: `EXPLAIN QUERY PLAN` deve mostrar `SEARCH ... USING INDEX`
  (ou `COVERING INDEX`).
- Agregações pesadas (relatórios) → tabela de resumo atualizada por cron/queue, não calculadas a cada
  requisição.

## 4. Escrita

- `INSERT` com `RETURNING` quando precisar do resultado — evita um SELECT extra.
- Upsert: `INSERT ... ON CONFLICT(id) DO UPDATE SET ... WHERE excluded.version > orders.version`.
- **Concorrência otimista** em todo UPDATE de registro editável pelo usuário:
  ```sql
  UPDATE orders SET status=?1, version=version+1, updated_at=?2, updated_by=?3
  WHERE id=?4 AND tenant_id=?5 AND version=?6 AND deleted_at IS NULL;
  ```
  `meta.changes === 0` → responder **409 Conflict** com a versão atual.
- Não há transação interativa: operações que precisam ser atômicas vão no **mesmo `batch`**.
  "Ler e depois decidir" deve virar escrita condicional (`WHERE` / `INSERT ... SELECT ... WHERE NOT EXISTS`).
- Inserts em lote: fatiar para ≤ 100 parâmetros por statement; vários statements no mesmo `batch`.
- Exclusão = `UPDATE ... SET deleted_at=?, version=version+1, updated_at=?`. Exclusão física só em
  rotinas de expurgo/LGPD.
- `updated_at` definido pelo servidor (`Date.now()` no Worker), nunca aceito do cliente.

## 5. Idempotência e confiabilidade

- POST/PUT que criam ou cobram algo exigem header `Idempotency-Key` (UUID do app). Guardar em
  `idempotency_keys(key, user_id, response_hash, created_at)` no mesmo `batch`; repetição devolve a
  resposta original. Expurgar após 24 h via cron.
- Como o app gera o `id` (UUIDv7), reenvio do mesmo create é naturalmente idempotente via
  `ON CONFLICT(id) DO NOTHING`.
- Retry apenas em erro transitório do D1 (rede/sobrecarga), no máximo 2 tentativas com backoff e
  **somente** para operações idempotentes.
- Trabalho que não precisa acontecer na requisição (e-mail, push, agregação) → **Queues**
  (10 k ops/dia) ou `ctx.waitUntil()`.

## 6. Sincronização com o app (offline)

- Endpoint `GET /api/sync/<entidade>?since=<updated_at>&cursor=<id>` usando o índice
  `(tenant_id, updated_at, id)`, retornando inclusive registros com `deleted_at` (tombstones).
- Envio do app: lote de mudanças com `id` + `version`; servidor aplica com concorrência otimista e
  devolve conflitos para o app resolver.
- Limitar lote (ex.: 100 registros) para respeitar CPU e parâmetros.

## 7. Cache (economiza o D1)

| Camada | Quando | Cuidado |
|---|---|---|
| App (IndexedDB) | Tudo que a tela mostra; revalidar em segundo plano | Respeitar logout/limpeza |
| HTTP `ETag` / `If-None-Match` | GETs de listas e detalhes | Responder 304 sem corpo |
| Cache API do Worker | Dados públicos iguais para todos | Nunca dado por usuário |
| KV | Configuração e catálogos lidos muito, alterados raramente | **1.000 escritas/dia** no Free |

Invalidação explícita na escrita; TTL curto como rede de segurança.

## 8. Réplicas de leitura

Se a leitura dominar e os usuários forem distribuídos, usar `env.DB.withSession(bookmark)`:
leitura com `"first-unconstrained"`, escrita com `"first-primary"`, e devolver o bookmark ao app no
header `x-d1-bookmark` para ler o que acabou de gravar.

## 9. Drizzle

Permitido para tipagem, mas: conferir o SQL gerado (`.toSQL()`) nas queries quentes; usar
`db.batch()` do Drizzle; colunas explícitas no `select({...})`; nada de relações carregadas
automaticamente que gerem N+1.

## 10. Checklist do endpoint

- [ ] Validação Zod da entrada e da saída
- [ ] Prepared statements; nenhum SQL concatenado
- [ ] Filtro por `tenant_id`/`user_id` do token e `deleted_at IS NULL`
- [ ] Colunas explícitas + `LIMIT` + paginação keyset
- [ ] 1 round-trip (batch) sempre que possível; sem N+1
- [ ] `EXPLAIN QUERY PLAN` sem `SCAN` indevido
- [ ] UPDATE com `version`; POST com idempotência
- [ ] `rows_read`/`rows_written` medidos e dentro do orçamento
- [ ] Cache/ETag avaliados
