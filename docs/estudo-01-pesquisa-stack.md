# Estudo 01 — Pesquisa de stack: Capacitor + Cloudflare (gratuito) + CI/CD

Data da pesquisa: 2026-12-07. Os limites mudam com frequência; reconfirmar antes de decisões finais.

## 1. Arquitetura recomendada

```
┌──────────────────────────┐        HTTPS/JSON        ┌───────────────────────────────┐
│ App Capacitor (iOS/Andr.)│ ───────────────────────► │ Cloudflare Worker (API, Hono) │
│ SPA empacotada no binário│                          │  ├─ D1  (SQL relacional)      │
└──────────────────────────┘                          │  ├─ KV  (cache/config)        │
┌──────────────────────────┐                          │  ├─ R2  (arquivos/imagens)    │
│ Versão Web/PWA (opcional)│ ── Workers Static Assets │  ├─ Durable Objects (realtime)│
└──────────────────────────┘                          │  └─ Queues / Cron (jobs)      │
                                                      └───────────────────────────────┘
CI/CD:  GitHub Actions (web, API, Android)   +   Codemagic (iOS, macOS M2)
```

Ponto-chave: no Capacitor o front-end (HTML/JS/CSS) vai **dentro do binário** do app; a Cloudflare
hospeda a **API e os dados**, e opcionalmente a versão web/PWA e os bundles de live update.

## 2. Cloudflare — plano gratuito (Workers Free)

| Serviço | Limite gratuito | Uso no app |
|---|---|---|
| Workers | 100.000 req/dia, **10 ms CPU/req**, 128 MB, 50 subrequests/req, 5 Cron Triggers | API |
| Static Assets (Workers) | requisições a assets **gratuitas e ilimitadas**; 20.000 arquivos, 25 MiB/arquivo | Web/PWA |
| D1 (SQLite) | 5 M linhas lidas/dia, 100 k linhas escritas/dia, 5 GB total, 10 bancos | Banco principal |
| KV | 100 k leituras/dia, **1.000 escritas/dia**, 1 GB | Cache, flags, config |
| R2 | 10 GB-mês, 1 M ops classe A/mês, 10 M classe B/mês, **egress grátis** | Uploads, bundles OTA |
| Durable Objects (só SQLite) | 100 k req/dia, 13.000 GB-s/dia, 5 GB total (1 GB por objeto) | WebSocket, chat, contadores |
| Queues | 10.000 ops/dia, retenção 24 h | Jobs assíncronos |
| Workers Builds | 3.000 min/mês, 1 build concorrente, timeout 20 min | Deploy da API/web |

Comportamento ao estourar: no plano Free a operação **falha com erro** (não há cobrança). Limites diários
zeram 00:00 UTC.

Observações de design:
- **Cloudflare Pages vs Workers Static Assets**: a documentação atual direciona projetos novos para
  Workers + Static Assets (guias de migração "Pages → Workers"). Recomendo começar direto em Workers,
  um único projeto servindo SPA (`not_found_handling = "single-page-application"`) + API.
- **10 ms de CPU** é o limite mais restritivo: evitar bcrypt/argon2 em JS puro, renderização pesada,
  parsing de JSON enorme. Usar WebCrypto nativo (PBKDF2/HMAC/JWT) e consultas D1 com índices.
- **KV com 1.000 escritas/dia**: KV só para dados raramente alterados; escrita frequente vai no D1.
- D1 é o banco natural (SQL, migrations via Wrangler). ORM leve sugerido: Drizzle.
- Framework de API sugerido: **Hono** (feito para Workers, tipado, roteamento rápido).

## 3. Capacitor

- Versão estável atual: **Capacitor 8.x** (8.0 em dez/2025; 8.5 em jul/2026). Capacitor 9 está em
  preparação ("The Road to Capacitor 9", ago/2026), sem data.
- Capacitor 7 sai do suporte estendido em 2026-12-08 → **começar no 8**.
- Novidade relevante do 8: iOS usa **Swift Package Manager** por padrão (sem CocoaPods em projetos novos),
  o que simplifica o build no CI.
- Front-end: qualquer SPA (Vite + React/Vue/Svelte/Angular). Ionic Framework é opcional (componentes UI).

### Live updates (OTA)
- **Ionic Appflow será descontinuado em 2027-12-31** (vendas novas encerradas em fev/2025) → não usar.
- Alternativas:
  - **Capgo** (`@capgo/capacitor-updater`): plugin open-source; pode ser usado em modo self-hosted,
    servindo os bundles a partir do **R2** (egress grátis) → custo zero.
  - **Capawesome Cloud**: pago (a partir de ~US$ 9/mês para live updates, segundo o fornecedor).
- Recomendação: Capgo self-hosted com R2 + Worker de manifesto, se OTA for necessário.

## 4. CI/CD — GitHub Actions x Codemagic

| | GitHub Actions | Codemagic (Free, conta pessoal) |
|---|---|---|
| Repo público | runners padrão **grátis e ilimitados** | 500 min/mês |
| Repo privado | US$ 12/mês de crédito incluso (≈ 2.000 min Linux a US$ 0,006/min) | 500 min/mês |
| macOS | US$ 0,062/min → ≈ **190 min/mês** do crédito em repo privado | **500 min macOS M2/mês** |
| Concorrência | — | 1 build, até 120 min |
| Ponto forte | API, web, Android, testes | iOS: assinatura de código, envio ao TestFlight/App Store |

Recomendação:
- **GitHub Actions**: lint/testes, deploy do Worker (`wrangler deploy`) e build Android (AAB assinado →
  Google Play via `r0adkll/upload-google-play` ou fastlane).
- **Codemagic**: build iOS (gerenciamento automático de certificados/perfis via App Store Connect API) e
  envio ao TestFlight. Os 500 min M2 cobrem com folga dezenas de builds iOS/mês.
- Alternativa "tudo no GitHub": viável se o repositório for público (macOS grátis).

## 5. Custos inevitáveis (fora da Cloudflare)

| Item | Custo |
|---|---|
| Apple Developer Program | US$ 99/ano (obrigatório para publicar iOS) |
| Google Play Console | US$ 25 (taxa única) |
| Domínio próprio (opcional) | ~US$ 10/ano; o subdomínio `*.workers.dev` é grátis |
| Push notifications | FCM gratuito (APNs via FCM para iOS) |

## 6. Riscos e pontos de atenção
1. Teto de 100 k req/dia na API: suficiente para MVP/milhares de usuários ativos; cache no cliente reduz uso.
2. 10 ms CPU: definir cedo a estratégia de autenticação (JWT assinado com WebCrypto).
3. Sem cobrança automática no Free: picos causam erro, não fatura — monitorar uso.
4. Codemagic Free não vale para Teams (só conta pessoal).
5. Upgrade para Workers Paid (US$ 5/mês) remove a maioria dos tetos quando necessário.

## 7. Requisito: telas hospedadas na parte estática da Cloudflare

Requisito do dono: as telas (front-end) devem ficar no Workers Static Assets da Cloudflare.
Há três formas de atender isso com Capacitor:

| Modelo | Como funciona | Offline | Atualização de tela | Risco loja | Suporte Capacitor |
|---|---|---|---|---|---|
| A. Remoto puro (`server.url`) | WebView abre `https://app.dominio` direto | Não (só `errorPath` local) | Instantânea | **Alto** (Apple 4.2: "site empacotado") | Docs: "not intended for use in production" |
| B. Híbrido OTA (recomendado) | Telas publicadas no Static Assets; app baixa o bundle (Capgo self-hosted), guarda localmente e roda local | Sim | No próximo início do app | Baixo (bundle inicial no binário) | Suportado |
| C. Embutido + web espelho | Mesmas telas no binário e no Static Assets (versão web/PWA) | Sim | Só via loja (app) / instantânea (web) | Baixo | Suportado |

Recomendação: **Modelo B**. A Cloudflare Static Assets é a fonte única das telas
(`/app/` para web/PWA e `/ota/<versão>.zip` + manifesto para o app), um único build Vite gera os dois,
e o deploy do Worker publica tudo de uma vez. Restrições: OTA só pode trocar HTML/JS/CSS — mudanças de
plugin nativo ou de permissão exigem nova versão na loja; a Apple aceita atualizar o código web dessa forma
desde que o propósito principal do app não mude (confirmar o texto atual das regras da Apple antes de publicar).

Detalhes de limite: bundle OTA ≤ 25 MiB por arquivo (limite do Static Assets) — se passar, usar R2.

### 7.1 Decisão do dono: parte das telas no app, parte na Cloudflare

Modelo escolhido: **Shell local + módulos remotos**.

```
App (binário)                                   Cloudflare Workers Static Assets
├─ Shell: roteador, layout, menu, login         ├─ /modules/manifest.json   (versão + hash de cada módulo)
├─ Telas críticas/offline (embutidas)           ├─ /modules/vendas/1.4.2/index.js
├─ Cópia de fallback dos módulos remotos        ├─ /modules/relatorios/2.0.0/index.js
└─ Loader: baixa manifest → import() módulo     └─ _headers (CORS para a origem do app)
```

Como funciona:
1. O shell (embutido) sobe sempre, mesmo offline.
2. Ao abrir, busca `manifest.json` na Cloudflare; para cada tela remota obtém URL + SHA-256.
3. Baixa o módulo, **verifica o hash com WebCrypto**, guarda no aparelho (IndexedDB/Filesystem) e
   carrega via `import()` de Blob URL. O código roda na origem local → **tem acesso aos plugins Capacitor**
   (diferente de iframe).
4. Sem rede: usa a última versão guardada; se não houver, usa a cópia de fallback embutida.

O que fica onde:
| No app (muda via loja) | Na Cloudflare (muda com `wrangler deploy`) |
|---|---|
| Shell, navegação, login, telas offline, integração nativa | Telas de negócio, formulários, relatórios, conteúdo que muda com frequência |

Requisitos técnicos:
- CORS no Static Assets (`_headers`) liberando as origens `capacitor://localhost` (iOS) e
  `https://localhost` (Android).
- Contrato estável entre shell e módulos: cada módulo exporta `mount(el, ctx)` / `unmount()`; o `ctx`
  fornece API, sessão, navegação e plugins. Mudar o contrato exige nova versão do shell na loja →
  versionar o contrato (`shellApi: 1`) no manifesto.
- Dependências compartilhadas (framework de UI) ficam no shell e são passadas/expostas aos módulos,
  para os módulos remotos serem pequenos.
- Build: um único repositório Vite; um alvo gera o shell, outro gera cada módulo como ES module.
- CSP do app permitindo `blob:` em `script-src` e o domínio da API em `connect-src`.

Comparação com o OTA completo (modelo B): o OTA troca o pacote inteiro e só vale no próximo início do app;
os módulos remotos atualizam tela a tela, ao abrir, sem reiniciar, e o shell continua garantido offline.

### 7.2 Limites de tamanho (telas e mídias)

| Onde | Limite (Free) | Uso |
|---|---|---|
| Static Assets — por arquivo | **25 MiB** | Módulos JS/CSS, ícones, imagens fixas do layout |
| Static Assets — por versão | **20.000 arquivos** | Todas as versões de módulos publicadas juntas |
| Static Assets — tráfego | grátis e ilimitado | — |
| R2 — por objeto | 5 GiB (PUT único) / 5 TiB (multipart) | Mídias grandes e conteúdo de usuário |
| R2 — total | 10 GB-mês grátis, egress grátis | — |
| Upload passando pelo Worker | **100 MB** por requisição (plano Free da zona) | Acima disso: URL pré-assinada direto no R2 |
| Image/Media Transformations | 5.000 transformações únicas/mês grátis | Redimensionar imagens/miniaturas sob demanda |
| Cache CDN por arquivo | 512 MB | — |

Regras práticas:
- Módulo de tela: meta < 200 KB gzip (performance na WebView), muito abaixo do teto de 25 MiB.
- Mídia fixa da tela (ícone, ilustração) → junto do módulo no Static Assets.
- Mídia dinâmica ou grande (fotos, vídeos, PDFs, uploads) → **R2**, servida por Worker (com suporte a
  Range para vídeo) ou domínio público do bucket. Sem transcodificação grátis (Stream é pago):
  vídeo deve subir já em MP4/H.264 otimizado.
- Como o 20.000 é por versão de deploy, manter só as N últimas versões de cada módulo no build.

### 7.3 Acesso ao back-end

Um único Worker serve telas e API:

```jsonc
// wrangler.jsonc
{
  "main": "./src/api/index.ts",
  "assets": { "directory": "./dist", "binding": "ASSETS",
              "run_worker_first": ["/api/*"] },
  "d1_databases": [{ "binding": "DB", "database_name": "app" }],
  "r2_buckets":   [{ "binding": "MEDIA", "bucket_name": "app-media" }],
  "kv_namespaces":[{ "binding": "CACHE" }]
}
```

- `/api/*` executa o código do Worker (Hono), que acessa D1/R2/KV por **bindings** (sem credenciais,
  sem rede extra). Demais caminhos são arquivos estáticos e não consomem as 100 k req/dia.
- O app roda na origem `capacitor://localhost` (iOS) / `https://localhost` (Android), então chama
  `https://<dominio>/api/...` cross-origin: a API responde CORS para essas origens (ou o app usa
  `CapacitorHttp`, que faz a chamada nativa e dispensa CORS).
- Autenticação por **token Bearer (JWT)**, não cookie: cookies cross-origin em WebView são bloqueados
  ou instáveis (especialmente no iOS). Access token curto + refresh token, guardados em armazenamento
  seguro (Keychain/Keystore via plugin), não em `localStorage`.
- Os módulos remotos **não** fazem `fetch` direto: usam `ctx.api` fornecido pelo shell, que injeta o
  token, renova quando expira, trata offline e padroniza erros. Assim, token e regras de rede ficam
  só no código embutido.
- Upload grande: app pede à API uma URL pré-assinada do R2 → envia o arquivo direto ao R2 → avisa a API.
  Evita o limite de 100 MB e os 10 ms de CPU do Worker.

### 7.4 Login social: Google (Android) e Apple (iOS)

Dificuldade geral: **média-baixa no código, média na configuração dos consoles**. Nenhum custo extra
(Google Cloud OAuth é grátis; Apple já está incluso nos US$ 99/ano).

Fluxo único para os dois provedores:
```
Plugin nativo (no shell) ──► ID token (JWT do Google/Apple)
        └─► POST /api/auth/{google|apple} ──► Worker valida assinatura (JWKS) + aud + iss + exp
                                              ├─ cria/encontra usuário no D1
                                              └─ devolve access + refresh token próprios do app
```
A validação no Worker é verificação RS256 via WebCrypto (lib `jose`), barata — cabe nos 10 ms de CPU.
JWKS do Google/Apple em cache no KV ou na memória do isolate.

Plugin sugerido: `@capgo/capacitor-social-login` (Google + Apple, Capacitor 8; Android usa
Credential Manager, iOS usa AuthenticationServices). Alternativa: `@capacitor-firebase/authentication`
(traz dependência do Firebase — desnecessário aqui).

**Google no Android**
| Item | Esforço |
|---|---|
| Google Cloud Console: tela de consentimento + OAuth Client "Web" (o `aud` do token) + Client "Android" | 30–60 min |
| Client Android exige **SHA-1 do certificado** de assinatura: debug, upload **e o de App Signing do Play** | Ponto nº 1 de erro ("DEVELOPER_ERROR"/"No credentials") |
| Código | baixo |
Armadilha: o app instalado pela Play Store é re-assinado pelo Google → cadastrar o SHA-1 que aparece em
Play Console › Integridade do app.

**Apple no iOS**
| Item | Esforço |
|---|---|
| App ID com capability "Sign in with Apple" + capability no Xcode (Codemagic aplica no perfil) | 15 min |
| Código nativo via AuthenticationServices | baixo |
| Nome e e-mail vêm **só no primeiro login** → gravar no D1 imediatamente | atenção |
| E-mail pode ser *private relay* (`@privaterelay.appleid.com`); para enviar e-mail a ele, registrar o domínio remetente no portal Apple | médio |
| **Exclusão de conta obrigatória no app** (5.1.1(v)); para usuários Apple, revogar o token via REST da Apple (exige chave .p8 + client_secret JWT ES256, assinável no Worker) | médio |

**Regra da App Store 4.8**: se o app oferecer Google como login da conta principal, precisa oferecer
também uma opção equivalente com privacidade (na prática, Sign in with Apple). Ou seja: no iOS, oferecer
**Google + Apple**; no Android, Google (Apple no Android é opcional e usa fluxo web com Services ID +
URL de retorno → mais trabalho).

Estimativa: Google Android ~1 dia; Apple iOS ~1–2 dias (incluindo exclusão de conta/revogação);
back-end de validação + sessão ~1–2 dias.

### 7.5 Back-end e banco de dados

**Stack do back-end (um único Worker):**
| Camada | Escolha | Motivo |
|---|---|---|
| Runtime | Cloudflare Workers (TypeScript) | Free, mesmo deploy das telas |
| HTTP | **Hono** | Feito para Workers, leve, middleware de CORS/JWT pronto |
| Validação | **Zod** | Mesmo schema validando no app e na API |
| Banco | **D1** (SQLite) | Relacional, SQL padrão, binding direto |
| ORM/migrations | **Drizzle** + `drizzle-kit` | Tipado, leve; gera SQL aplicado por `wrangler d1 migrations apply` |
| Arquivos | R2 | URLs pré-assinadas |
| Jobs | Cron Triggers (5) + Queues | Limpeza, e-mails, agregações |

Estrutura sugerida:
```
src/api/
  index.ts            ← Hono app, CORS, erro padrão
  middleware/auth.ts  ← valida JWT do app
  routes/<módulo>.ts  ← uma rota por módulo de tela remota
  db/schema.ts        ← Drizzle
migrations/           ← SQL versionado (git)
shared/contracts/     ← schemas Zod usados por API e telas
```

**Limites do D1 no plano Free (decisivos para a modelagem):**
| Limite | Free | Paid |
|---|---|---|
| Tamanho **por banco** | **500 MB** | 10 GB |
| Bancos por conta | 10 (5 GB somados) | 100 k inclusos |
| Linhas lidas / escritas | 5 M/dia · 100 k/dia | 25 bi/mês · 50 M/mês |
| Queries por requisição do Worker | **50** | 1.000 |
| Linha/BLOB máximo | 2 MB | 2 MB |
| Parâmetros por query | 100 | 100 |
| Time Travel (restauração) | 7 dias | 30 dias |

Regras de modelagem derivadas:
- "Linhas lidas" conta linhas **varridas**, não retornadas → todo filtro/ordenação precisa de índice,
  senão um `SELECT` numa tabela de 100 k linhas consome 100 k do limite diário.
- Cada índice conta +1 linha escrita por insert/update → só os índices necessários.
- Nada de arquivo em BLOB: binários no R2, no D1 só a chave.
- Sem transação interativa (`BEGIN…COMMIT` entre chamadas): escritas atômicas via `db.batch([...])`.
- IDs texto ordenáveis (UUIDv7/ULID) gerados no app → permitem criar registros offline sem conflito.
- Colunas `created_at`/`updated_at` (epoch ms) e exclusão lógica (`deleted_at`) → base para
  sincronização incremental ("me dê o que mudou desde X").
- D1 executa as queries de um banco em série: queries curtas e indexadas (alvo < 5 ms).
- Read replication (Sessions API) disponível sem custo extra quando houver leitura pesada global.

**Escala/saída quando crescer:**
1. Particionar por domínio (ex.: `app-core`, `app-logs`) — até 10 bancos no Free.
2. Workers Paid (US$ 5/mês): 10 GB por banco e limites mensais muito maiores.
3. Dados por usuário/tenant isolados ou tempo real → Durable Objects com SQLite (1 GB por objeto no Free).
4. Postgres externo via Hyperdrive — rota de fuga se precisar de recursos que SQLite não tem.

**Backup:** Time Travel (7 dias) + workflow agendado no GitHub Actions rodando `wrangler d1 export`
e guardando o `.sql` no R2 (cópia fora da janela de 7 dias).

**Ambientes:** D1 local (`wrangler dev`, arquivo SQLite em `.wrangler/state`) para desenvolvimento;
bancos `app-staging` e `app-prod` separados; migrations aplicadas pelo CI antes do deploy.

## 8. Próximas decisões
- Tipo de app (domínio, offline-first? realtime?)
- Framework de UI (React/Vue/Svelte/Angular; com ou sem Ionic)
- Autenticação (própria em D1, ou provedor externo)
- Repositório público ou privado (impacta o custo de CI macOS)

## Fontes
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers/D1/KV pricing: https://developers.cloudflare.com/workers/platform/pricing/
- R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Durable Objects pricing/limits: https://developers.cloudflare.com/durable-objects/platform/pricing/
- Queues pricing: https://developers.cloudflare.com/queues/platform/pricing/
- Static Assets billing: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Workers Builds limits: https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/
- Capacitor 8: https://ionic.io/blog/announcing-capacitor-8 · 8.5: https://ionic.io/blog/capacitor-8-5-released
- Capacitor support policy: https://capacitorjs.com/docs/v8/main/reference/support-policy
- Appflow sunset: https://ionic.zendesk.com/hc/en-us/articles/29907381079831
- Capgo: https://capgo.app/alternatives/ionic-appflow/ · Capawesome: https://capawesome.io/alternatives/ionic-appflow/
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- Codemagic pricing: https://docs.codemagic.io/billing/pricing/
