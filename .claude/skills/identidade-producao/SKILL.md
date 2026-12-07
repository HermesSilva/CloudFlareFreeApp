---
name: identidade-producao
description: Converte um repositório derivado do template (fork, "Use this template", clone renomeado ou cópia sem remoto) em repositório de produção com identidade própria — nome, appId, marca, logo, Cloudflare, login Google/Apple, lojas e GitHub. Use SEMPRE que o hook de início de sessão avisar "repositório derivado do template", quando `node scripts/identity/detect.mjs` indicar "Precisa de setup", ou quando o usuário pedir para renomear o app, trocar a identidade ou "tornar produção".
---

# Identidade e promoção para produção

Objetivo: em uma conversa guiada, colher **tudo** o que identifica o novo app, aplicar em `identity/`,
regenerar o projeto, eliminar qualquer resto do template e deixar o repositório pronto para publicar.

## 0. Regras do processo

- **Perguntas só no timeline**, em texto da resposta — **nunca** usar a ferramenta AskUserQuestion.
- Perguntar em **blocos numerados** (um bloco por mensagem), cada pergunta com uma **sugestão padrão**
  entre colchetes. O usuário pode responder "ok" (aceita todas as sugestões), responder só algumas,
  ou "depois" (campo fica vazio e vira pendência).
- Antes de perguntar, **descubra o que der**: `node scripts/identity/detect.mjs --json`,
  `git remote get-url origin`, `gh repo view --json name,owner,visibility,isFork,parent`.
  Use isso para sugerir valores (ex.: repo `Padaria/AppPadaria` → nome "App Padaria",
  appId `com.padaria.apppadaria`).
- Nunca inventar valores de contas (IDs Cloudflare, client IDs Google, Team ID Apple): se o usuário
  não souber, deixar vazio e listar como pendência com o passo a passo de onde obter.
- Ações externas (criar banco D1, `wrangler secret put`, renomear/alterar repo no GitHub, configurar
  secrets, commit/push) só **após confirmação explícita** do usuário naquele momento.
- Se o usuário disser que este repositório é o próprio template: não alterar nada e encerrar.

## 1. Blocos de perguntas

### Bloco 1 — O app
1. Nome completo do app (loja, título) — até 50 caracteres.
2. Nome curto (sob o ícone) — até ~12 caracteres para não truncar.
3. Descrição em uma frase.
4. **appId** (Android applicationId = iOS Bundle ID), reverse-DNS minúsculo, ex.: `com.empresa.app`.
   Avisar: **não pode mudar depois de publicar** nas lojas.
5. Slug técnico (minúsculas e hífen) — usado no Worker, banco e emissor dos tokens.
6. Idioma principal [pt-BR].
7. URL scheme de deep link [slug sem hífen].
8. Versão inicial [0.1.0].

### Bloco 2 — Marca
1. Cor primária (#RRGGBB) e cor do texto sobre ela [#FFFFFF].
2. Preferência de tema: seguir o sistema (claro/escuro) [sim] — paletas claro/escuro: propor a partir
   da primária (neutros frios ou quentes) e mostrar os valores antes de aplicar.
3. Logo: caminho de um **SVG** (símbolo branco, fundo transparente, quadrado) **ou** PNGs prontos
   (icon-only 1024, icon-foreground 1024, icon-background 1024, splash 2732, splash-dark 2732), ou
   "manter provisório" (pendência).
4. Fonte [system-ui] e raio dos cantos [14px].

### Bloco 3 — Cloudflare
1. Conta Cloudflare: Account ID (ou "usar secret CLOUDFLARE_ACCOUNT_ID") [vazio].
2. Nome do Worker [slug].
3. Domínio próprio (ex.: `app.empresa.com.br`) **ou** subdomínio `xxxx.workers.dev`.
4. Nome do banco D1 [`<slug>-db`]. Oferecer criar agora (`npx wrangler d1 create`, pasta `api/`) e
   preencher o `d1.id` — **só com confirmação**.
5. Gerar e cadastrar o `JWT_SECRET` agora (`npx wrangler secret put JWT_SECRET`) — só com confirmação;
   o valor nunca é mostrado nem gravado em arquivo versionado.
6. Origens web extras para CORS [nenhuma].

### Bloco 4 — Login
1. Login Google? [sim] → Web Client ID e iOS Client ID (ou "depois"). Lembrar: cliente Android no
   Google Cloud com SHA-1 de debug, upload **e App Signing** do Play.
2. Sign in with Apple? [sim — obrigatório no iOS se houver Google]. Services ID só se houver login
   Apple fora do iOS [vazio].
3. Duração da sessão: access token [900 s], refresh token [30 dias].

### Bloco 4b — Dono, contato e push
1. E-mail(s) do dono — a conta Google/Apple que verá os contatos e receberá os avisos.
2. **Telefone do dono (obrigatório)**, E.164 [sem sugestão]. Avisar: em repositório público fica visível.
3. Push: Project ID do Firebase e os arquivos `google-services.json` / `GoogleService-Info.plist` para
   `identity/firebase/` (ou "depois"). Lembrar: chave APNs no Firebase e secret `FCM_SERVICE_ACCOUNT`.
4. Formulário: limite por IP/hora [5]; Turnstile (site key + secret) [não].
5. Origens web do formulário (sites que vão enviar contato) → `cloudflare.json › extraAllowedOrigins`.

### Bloco 5 — Lojas
1. Apple Team ID (10 caracteres) [depois].
2. iOS mínimo [15.0].
3. Android: backup de dados desativado [sim — recomendado].

### Bloco 6 — Repositório e publicação
1. Repositório **público ou privado**? Explicar: público = builds macOS grátis; privado = minutos
   macOS consomem o crédito do plano. Se for **fork de repositório público**, ele não pode virar
   privado: oferecer criar um repositório novo independente (push espelhado) — com confirmação.
2. Renomear o repositório no GitHub para o slug? [não] — com confirmação (`gh repo rename`).
3. Configurar agora os secrets do GitHub? Listar quais (README) e cadastrar só os que o usuário fornecer
   via `gh secret set` — nunca ecoar valores no timeline.

## 2. Aplicação (após as respostas)

1. Mostrar um **resumo** de todos os valores e pendências e pedir "confirma?".
2. Escrever `identity/app.json`, `brand.json`, `cloudflare.json`, `auth.json`, `stores.json`
   (manter formato e chaves; validar com `npm run configure:check`).
3. Logo: copiar o SVG/PNGs fornecidos para `identity/assets/` (PNGs com os nomes do
   `identity/README.md`); remover `identity/assets/generated/` para regenerar.
4. Textos que citam o template — reescrever para o produto:
   - `README.md`: título e introdução viram os do app (manter as seções técnicas do guia);
   - `CLAUDE.md`: título e primeiro parágrafo descrevem o app (manter todas as regras);
   - qualquer outra ocorrência apontada pelo passo 6.
5. `node scripts/identity/promote.mjs --apply` — marca `identity/template.json` como `production`,
   renomeia o pacote, regenera e atualiza o lockfile. A partir daí o hook fica em silêncio.
6. `node scripts/identity/promote.mjs --check` deve terminar **sem sobras**. Se houver, corrigir e repetir.
7. Validar: `npm run typecheck`, `npm test`, `npm run build`. Se existirem pastas nativas locais,
   `npm run native:android -- --reset` (o appId mudou).
8. Oferecer commit (mensagem: `chore: identidade de produção <Nome do app>`) e push — com confirmação.

## 3. Entrega

Responder com:
- tabela da identidade aplicada (app, marca, Cloudflare, login, lojas, repositório);
- o que foi validado (comandos e resultado real);
- **pendências** com o passo a passo de cada uma (onde obter o ID, qual arquivo preencher, qual secret
  cadastrar) — copiar do `README.md` § "Criar um app a partir deste template";
- próximos passos: primeiro deploy (`deploy-cloudflare`), tag `v0.1.0` para os releases.

## 4. Checklist final

- [ ] Nenhuma pergunta feita via AskUserQuestion
- [ ] `identity/*.json` válidos (`configure:check`) e sem valores do template
- [ ] Logo e cores aplicados (ou registrados como pendência)
- [ ] `identity/template.json` em `mode: production`
- [ ] `promote.mjs --check` sem sobras
- [ ] typecheck, testes e build verdes
- [ ] Nenhum segredo gravado em arquivo versionado nem exibido no timeline
- [ ] Ações externas executadas só com confirmação
