---
name: frontend-modulos
description: Regras para criar telas do app — shell embutido no Capacitor e módulos remotos publicados no Cloudflare Workers Static Assets (manifesto, contrato mount/unmount, build, assinatura, cache, fallback, design system, acessibilidade). Use ao criar, alterar, empacotar ou publicar qualquer tela, componente, módulo remoto ou o próprio shell.
---

# Front-end: shell embutido + módulos remotos

Framework de UI: **React 19 + TypeScript** (Vite 8). O shell fica em `apps/shell/src`.

Identidade: nome, cores, fonte e logo vêm **somente** de `apps/shell/src/generated/` (gerado de
`identity/`) e das variáveis CSS de `generated/brand.css`. Proibido valor de marca fixo em tela.
Textos via `t()` de `src/i18n.ts`. Chamadas autenticadas via `useSession().request` (injeta e renova
o token); nunca `fetch` direto com token.

## 1. O que fica onde

| Shell (no binário — muda só pela loja) | Módulo remoto (Cloudflare — muda com deploy) |
|---|---|
| Inicialização, roteador, layout, menu | Telas de negócio, formulários, listas, relatórios |
| Login, sessão, cliente HTTP (`ctx.api`) | Conteúdo e regras de tela que mudam com frequência |
| Loader de módulos, verificação de assinatura | |
| Telas que precisam funcionar **sem nunca ter tido rede** | |
| Acesso a plugins nativos (fachada `ctx.native`) | |
| Design system, bibliotecas compartilhadas | |
| Cópia de fallback de cada módulo | |

Na dúvida: se quebrar a tela impede o usuário de entrar ou de se recuperar, é shell.

## 2. Contrato do módulo (versão `contract: 1`)

```ts
// Cada módulo exporta exatamente isto como default
export default {
  contract: 1,
  id: "orders",
  mount(el: HTMLElement, ctx: ShellContext): void | Promise<void>,
  unmount(): void | Promise<void>,          // libera listeners, timers, assinaturas
} satisfies RemoteModule;

interface ShellContext {
  api: ApiClient;          // fetch autenticado: token, refresh, offline, erros padronizados
  nav: { go(route: string, params?: object): void; back(): void; params: object };
  i18n: { t(key: string, vars?: object): string; locale: string };
  ui: DesignSystem;        // componentes, tokens, toast, dialog, skeleton
  store: ModuleStorage;    // IndexedDB isolado por módulo
  native: NativeFacade;    // câmera, arquivos, share, haptics — com pedido de permissão
  telemetry: { event(name: string, data?: object): void; error(e: unknown): void };
  user: { id: string; name: string; roles: string[] };   // nunca tokens
}
```

- Mudança incompatível no contrato = `contract: 2` + nova versão do shell; o manifesto diz qual
  contrato cada versão de módulo exige, e o loader só carrega o que o shell suporta.
- Módulos **não** importam plugins Capacitor nem fazem `fetch` direto; tudo passa por `ctx`.
- Módulos não se importam entre si; comunicação via `ctx.nav` ou eventos do shell.

## 3. Build

- Um repositório, Vite: alvo `shell` (entra no Capacitor) e um alvo por módulo
  (`build.lib`, formato `es`, **um arquivo JS por versão**, CSS embutido no JS ou um `.css` listado no
  manifesto).
- Bibliotecas compartilhadas (framework, design system) são **externas** no módulo e resolvidas para
  caminhos absolutos do shell (`/shared/<lib>@<major>.js`), servidos localmente pelo app e
  identicamente no site web.
- Orçamento por módulo: **≤ 150 KB gzip** (JS+CSS). Imagem fixa pequena: SVG inline. Imagem grande ou
  dinâmica: R2 por URL absoluta. Nunca embutir mídia em base64 grande.
- Saída publicada: `dist/modules/<id>/<versão>/index.js` (caminho **imutável**) +
  `dist/modules/manifest.json`.

## 4. Manifesto e integridade

```json
{
  "issuedAt": 1765065600000,
  "minShell": "1.0.0",
  "modules": {
    "orders": { "version": "1.4.2", "contract": 1,
                "url": "/modules/orders/1.4.2/index.js",
                "sha256": "base64…", "size": 48213, "rollout": 100 }
  },
  "signature": "base64…"
}
```

- **Assinado** no CI (ECDSA P-256) com chave privada guardada só nos segredos do CI — nunca na
  Cloudflare. A chave pública vai embutida no shell. Comprometer a conta Cloudflare não permite
  injetar código.
- Loader: baixa manifesto → verifica assinatura → rejeita `issuedAt` mais antigo que o último aceito
  (anti-rollback) → baixa módulo → confere `sha256` → grava em `Filesystem` (Directory.Data) →
  `import(Capacitor.convertFileSrc(caminho))`. O módulo executa na **origem local** do app, com CSP
  `script-src 'self'`, e resolve `/shared/...` no shell.
- `rollout` (0–100): o shell sorteia de forma estável por usuário → liberação gradual.
- Rollback = publicar manifesto apontando para a versão anterior (os arquivos antigos continuam lá).

## 5. Cache e offline

- Manifesto: `Cache-Control: no-cache` (revalida com ETag). Módulos versionados:
  `Cache-Control: public, max-age=31536000, immutable`. Definir em `_headers` do Static Assets.
- Ordem de carga: versão em disco válida → abre imediatamente; checa manifesto em segundo plano;
  versão nova fica pronta para a **próxima** abertura da tela (nunca trocar tela aberta sob o usuário).
- Sem rede e sem cópia em disco → cópia de fallback embutida no shell.
- Manter em disco a versão atual e a anterior; apagar o resto.

## 6. Confiabilidade

- Cada `mount` roda dentro de um error boundary do shell. Falha ao montar → reverter para a versão
  anterior em disco, marcar a versão ruim como bloqueada no aparelho e reportar via telemetria.
- Timeout de download (ex.: 10 s) e de `mount` (ex.: 5 s) com fallback.
- `unmount` obrigatório e testado: zero listeners/timers vazando após sair da tela.
- Toda chamada `ctx.api` trata: carregando (skeleton), vazio, erro com ação de tentar de novo, offline.

## 7. Segurança

- Proibido: `eval`, `new Function`, `innerHTML`/`v-html`/`dangerouslySetInnerHTML` com conteúdo não
  sanitizado, scripts de terceiros (analytics, chat, ads) dentro de módulos, `localStorage` para
  qualquer dado pessoal ou token.
- CSP do app: `default-src 'self'; script-src 'self'; connect-src 'self' https://<api>;
  img-src 'self' data: https://<r2-publico>; style-src 'self' 'unsafe-inline'`.
- Links externos abrem no navegador do sistema (`ctx.native.openExternal`), nunca dentro da WebView.
- Dados digitados validados com o mesmo schema Zod da API (`shared/contracts`).

## 8. Elegância e experiência

- Design tokens do shell (cores, tipografia, espaçamento, raio, sombra) — **proibido** valor fixo de
  cor/tamanho em módulo. Tema claro/escuro seguindo o sistema.
- Áreas seguras: `env(safe-area-inset-*)` em topo/rodapé (notch, barra de gestos, edge-to-edge no Android 15+).
- Toques: alvo mínimo 44×44 pt (iOS) / 48×48 dp (Android). Feedback tátil leve em ações via `ctx.native.haptics`.
- Movimento: transições ≤ 250 ms, respeitar `prefers-reduced-motion`.
- Acessibilidade **WCAG 2.2 AA**: contraste, rótulos, foco visível, ordem de leitura, suporte a fonte
  aumentada (rem, sem altura fixa em texto).
- Textos só via `ctx.i18n.t` (pt-BR padrão); datas, números e moeda com `Intl`.
- Performance: primeira tela útil < 1 s com módulo em disco; listas longas virtualizadas; imagens
  com tamanho declarado e `loading="lazy"`.

## 9. Versão web

O mesmo shell e módulos são servidos pelo Static Assets (SPA com
`not_found_handling: "single-page-application"`). Na web o loader importa o módulo direto da URL
versionada; a fachada `ctx.native` degrada para APIs web ou esconde a função.

## 10. Checklist do módulo

- [ ] Exporta o contrato correto; sem import de plugin, sem `fetch` direto
- [ ] ≤ 150 KB gzip; libs compartilhadas externas
- [ ] Estados: carregando, vazio, erro, offline
- [ ] `unmount` limpa tudo (testado)
- [ ] Tokens de design, tema escuro, áreas seguras, a11y AA, i18n
- [ ] Sem HTML não sanitizado, sem script de terceiros
- [ ] Publicado em caminho imutável; manifesto assinado pelo CI; `rollout` definido
