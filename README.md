# CloudFlare Free App

**Crie o seu próprio app de celular (Android e iPhone) sem programar e com servidor gratuito.**

Este repositório é um *template*: um app completo e pronto, que você copia e personaliza com o seu
nome, logo, cores e contas. Você não mexe no código. Tudo o que identifica o seu app fica em uma
única pasta (`identity/`), e um assistente (o **Claude Code**) faz as perguntas e preenche tudo por você.

| O que o app já faz | Como |
|---|---|
| Abre o seu site em tela cheia, como um app de verdade | Basta informar o endereço do site |
| Login com **Google** e **Apple** | Opcional: o app também pode abrir direto, sem login |
| **Formulário de contato** no site e no app | Grava cada contato e **avisa no seu celular** (notificação grátis) |
| Área do dono | Você vê e responde os contatos pelo próprio app |
| Servidor e banco de dados | **Cloudflare, plano gratuito** (sem cartão de crédito) |
| Geração dos apps | **GitHub**, na nuvem: você não precisa de Mac nem de Android Studio |

---

## Começo rápido: o Claude instala tudo para você

Faça só estas quatro coisas à mão. O resto o assistente faz:

1. **Crie uma conta no GitHub, se ainda não tiver:** acesse
   [github.com/signup](https://github.com/signup), informe e-mail, senha e nome de usuário e confirme
   o código enviado ao seu e-mail. É grátis, e é nela que o seu app vai ficar guardado.
2. **Copie o template para a sua conta do GitHub:** entre na sua conta, abra este repositório e
   clique em **Fork** (detalhes na [etapa C1](#c1-copie-o-template-para-a-sua-conta)).

   ![Página do repositório no GitHub: 1 — Sign in; 2 — botão Fork](docs/imagens/fork-passo-1.png)

3. **Instale o [Visual Studio Code](https://code.visualstudio.com/)**.
4. **Instale o Claude Code no VS Code:** ícone de **Extensões** (`Ctrl+Shift+X`) › procure
   **Claude Code** (Anthropic) › **Instalar** › entre com a sua conta Claude.

Depois, no VS Code: **Arquivo › Abrir pasta** › escolha (ou crie) uma pasta vazia, por exemplo
`Documentos\MeusApps`. Abra o **Claude Code** e cole esta mensagem:

```text
Quero criar um app a partir do meu fork do template CloudFlareFreeApp (github.com/HermesSilva/CloudFlareFreeApp).
Instale o Git se faltar, clone o meu fork nesta pasta e siga as instruções do arquivo
.claude/skills/preparar-ambiente/SKILL.md do projeto para instalar e configurar todo o resto.
```

O Claude vai:

- conferir o que falta no seu PC e instalar Git, Node.js, GitHub CLI, Java e as extensões do VS Code,
  pedindo a sua confirmação uma única vez;
- pedir que você entre no **GitHub** e na **Cloudflare** pelo navegador (ele nunca pede senhas no chat);
- baixar o seu projeto, instalar as dependências e testar se está tudo funcionando.

Ao terminar, ele pede para abrir a pasta do projeto no VS Code. Abra o Claude Code de novo e diga
**"vamos criar o meu app"**: ele faz as perguntas sobre nome, logo, cores e contas e configura tudo
(etapas C2 a C9 abaixo).

> Quando o Windows mostrar **"Deseja permitir que este aplicativo faça alterações?"**, clique em **Sim**:
> são os instaladores dos programas.

As seções a seguir explicam cada etapa em detalhe e o que fazer nos sites (contas, lojas), que o
assistente não pode fazer por você.

---

## Sumário

1. [Antes de começar](#1-antes-de-começar)
2. [Contas que você vai criar](#2-contas-que-você-vai-criar)
3. [Programas para instalar no PC](#3-programas-para-instalar-no-pc)
4. [Passo a passo: do zero ao app no celular](#4-passo-a-passo-do-zero-ao-app-no-celular)
5. [Publicar na Google Play](#5-publicar-na-google-play)
6. [Publicar na App Store (iPhone)](#6-publicar-na-app-store-iphone)
7. [Formulário de contato no seu site](#7-formulário-de-contato-no-seu-site)
8. [Dia a dia: mudar algo e lançar nova versão](#8-dia-a-dia-mudar-algo-e-lançar-nova-versão)
9. [Problemas comuns](#9-problemas-comuns)
10. [Glossário](#10-glossário)
11. [Custos](#11-custos)
12. [Para desenvolvedores](#12-para-desenvolvedores)

---

## 1. Antes de começar

### O caminho completo

| Etapa | O que acontece | Tempo aproximado |
|---|---|---|
| A. Contas | Criar GitHub, Cloudflare, Google/Firebase (e lojas, quando for publicar) | 1 hora |
| B. Programas | Instalar Git, Node.js, VS Code e Claude Code | 30 minutos |
| C. Seu app | Copiar o template e responder às perguntas do assistente | 1 a 2 horas |
| D. App de teste | Gerar o APK e instalar no seu Android | 15 minutos |
| E. Lojas | Google Play e/ou App Store | **dias** (verificação de identidade das lojas) |

> **Dica:** você consegue ter o app funcionando no seu celular (etapa D) **sem** pagar nenhuma loja.
> As lojas só são necessárias para distribuir o app ao público.

### Decida antes de começar

- **Nome do app**, como aparece na loja, e um **nome curto** (até 12 letras) para baixo do ícone.
- **Identificador do app** (`appId`), no formato de domínio ao contrário: `br.com.suaempresa.seuapp`.
  ⚠️ **Não pode ser trocado depois de publicar na loja.** Use só letras minúsculas, números e pontos.
- **Logo**: de preferência um arquivo **SVG**, símbolo simples, quadrado, com fundo transparente.
  Na falta dele, PNG quadrado de 1024×1024.
- **Cor principal** da marca, em código hexadecimal (ex.: `#9A5A3A`).
- **Site** que o app vai abrir (opcional), por exemplo `https://www.seusite.com.br/`.
- **Seu e-mail Google** (ou Apple): é ele que dá acesso à *Área do dono* no app.
- **Seu telefone** com DDI e DDD, no formato `+5511999998888`.
- **Repositório público ou privado?** Público é totalmente gratuito, mas qualquer pessoa vê os
  arquivos (inclusive e-mail e telefone do dono em `identity/owner.json`). Privado protege esses dados,
  mas o build para iPhone consome os minutos gratuitos do GitHub (veja [Custos](#11-custos)).

---

## 2. Contas que você vai criar

Use, se possível, **o mesmo e-mail Google** em todas: facilita muito.

| Conta | Para que serve | Custo | Quando |
|---|---|---|---|
| [GitHub](https://github.com/signup) | Guarda o projeto e **gera os apps** na nuvem | Grátis | Obrigatória |
| [Cloudflare](https://dash.cloudflare.com/sign-up) | Servidor, banco de dados e site do app | Grátis | Obrigatória |
| [Google Cloud](https://console.cloud.google.com/) | Login com Google | Grátis | Se usar login Google |
| [Firebase](https://console.firebase.google.com/) | Notificações no celular (avisos de contato) | Grátis | Se quiser os avisos |
| [Claude](https://claude.ai/) | Assistente que configura tudo por você (Claude Code) | Assinatura Pro ou superior | Recomendada |
| [Google Play Console](https://play.google.com/console/signup) | Publicar na loja Android | US$ 25, uma vez | Para publicar |
| [Apple Developer](https://developer.apple.com/programs/enroll/) | Publicar na App Store | US$ 99 por ano | Para publicar no iPhone |

### O que configurar em cada conta

<details>
<summary><b>GitHub</b>: ative a verificação em duas etapas</summary>

1. Crie a conta e ative **Settings › Password and authentication › Two-factor authentication**.
2. Não precisa criar nada além disso agora: o repositório do app é criado na [etapa C1](#c1-copie-o-template-para-a-sua-conta).

</details>

<details>
<summary><b>Cloudflare</b>: escolha o seu subdomínio gratuito</summary>

1. Crie a conta e confirme o e-mail.
2. No painel, abra **Compute (Workers) › Workers e Pages**. Na primeira vez, a Cloudflare pede para
   escolher um **subdomínio** `algumacoisa.workers.dev`. Anote: é o endereço gratuito do seu app.
3. Anote também o **ID da conta**: é o código longo que aparece no endereço do navegador, logo após
   `dash.cloudflare.com/`.
4. *(Opcional)* Domínio próprio (`app.suaempresa.com.br`): o domínio precisa estar na Cloudflare
   (**Adicionar domínio** e trocar os *nameservers* no registro.br ou onde ele foi comprado).
5. O resto (banco de dados, senhas do servidor) o assistente faz pelo terminal, na [etapa C4](#c4-cloudflare-servidor-e-banco).

</details>

<details>
<summary><b>Google Cloud</b>: projeto e tela de consentimento (login Google)</summary>

1. Abra o [Google Cloud Console](https://console.cloud.google.com/) e crie um **projeto** com o nome do app.
2. Vá em **Google Auth Platform** (ou *APIs e serviços › Tela de consentimento OAuth*):
   - **Branding**: nome do app, e-mail de suporte, logo, link da política de privacidade.
   - **Público-alvo**: *Externo*; depois de testar, clique em **Publicar app**.
   - **Acesso a dados**: apenas os escopos básicos `openid`, `email` e `profile`.
3. Os **clientes OAuth** (Web, Android e iOS) são criados na [etapa C5](#c5-login-com-google), porque o
   cliente Android precisa da "impressão digital" (SHA-1) gerada na etapa C3.

</details>

<details>
<summary><b>Firebase</b>: projeto para as notificações</summary>

1. No [console do Firebase](https://console.firebase.google.com/), clique em **Criar projeto**. Se
   aparecer a opção, escolha **o mesmo projeto do Google Cloud** criado acima. Analytics é opcional.
2. Os apps Android/iOS e a chave do servidor são adicionados na [etapa C6](#c6-notificações-firebase).

</details>

<details>
<summary><b>Claude</b>: o assistente que faz a configuração</summary>

Assine o plano **Pro** (ou superior) em [claude.ai](https://claude.ai/). O Claude Code usa essa mesma
conta: ao abrir pela primeira vez, ele pede para entrar pelo navegador.

</details>

---

## 3. Programas para instalar no PC

> Seguiu o [Começo rápido](#começo-rápido-o-claude-instala-tudo-para-você)? O Claude já instalou tudo
> isto. Esta seção serve para conferir ou instalar à mão.

As instruções abaixo são para **Windows 10/11**. No Mac, use os instaladores dos mesmos sites.

### Instalação rápida (Windows)

Abra o **Terminal** (menu Iniciar › digite *Terminal*) e cole, uma linha por vez:

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
winget install --id Microsoft.VisualStudioCode -e
winget install --id GitHub.cli -e
winget install --id Microsoft.OpenJDK.21 -e
```

Feche e abra o Terminal de novo, e instale o Claude Code:

```powershell
irm https://claude.ai/install.ps1 | iex
```

| Programa | Para que serve | Obrigatório? |
|---|---|---|
| **Git** | Baixa e envia o projeto para o GitHub | Sim |
| **Node.js** (versão 24 ou mais nova) | Roda as ferramentas do projeto | Sim |
| **Visual Studio Code** | Editor onde você abre o projeto e conversa com o assistente | Sim |
| **Claude Code** | Assistente que configura o app por você | Recomendado |
| **GitHub CLI** (`gh`) | Cadastra senhas no GitHub e dispara builds pelo terminal | Recomendado |
| **Java (OpenJDK 21)** | Fornece o `keytool`, usado para criar a chave de assinatura Android | Sim, para Android |

**Não é preciso** instalar Android Studio nem Xcode: os apps são gerados no GitHub.

### Confira se deu certo

```powershell
git --version      # git version 2.x
node --version     # v24.x ou maior
gh --version       # gh version 2.x
keytool -help      # lista de comandos do keytool
claude --version   # versão do Claude Code
```

Depois, faça o login no GitHub pelo terminal (uma vez só):

```powershell
gh auth login      # escolha GitHub.com › HTTPS › Login with a web browser
git config --global user.name "Seu Nome"
git config --global user.email "seu-email@exemplo.com"
```

### Extensões do VS Code

Abra o VS Code › ícone de **Extensões** (ou `Ctrl+Shift+X`) e instale:

| Extensão | Para que serve |
|---|---|
| **Claude Code** (Anthropic) | O assistente dentro do VS Code |
| **Portuguese (Brazil) Language Pack** (Microsoft) | Menus do VS Code em português |
| **GitHub Pull Requests** (GitHub) | Ver e acompanhar o projeto no GitHub sem sair do editor |

---

## 4. Passo a passo: do zero ao app no celular

> **Caminho recomendado:** a partir da etapa C2, o **Claude Code conduz tudo**. Ele percebe que o
> projeto é uma cópia do template e faz as perguntas uma a uma. As etapas abaixo explicam o que ele
> vai pedir e o que **você** precisa fazer nos sites (que ele não pode fazer por você).

### C1. Copie o template para a sua conta

- **Repositório público:** abra este repositório no GitHub e clique em **Fork** › escolha a sua conta
  (ou organização) › dê o nome do seu app › **Create fork**.
- **Repositório privado:** acesse [github.com/new/import](https://github.com/new/import), cole o
  endereço deste repositório, dê o nome do seu app e marque **Private**.

### C2. Baixe o projeto e abra no VS Code

```powershell
cd $HOME\Documents
git clone https://github.com/SUA-CONTA/SEU-APP.git
code SEU-APP
```

No VS Code, abra o **Claude Code** (ícone da Anthropic na barra lateral, ou digite `claude` no
terminal do VS Code: menu *Terminal › Novo terminal*).

Logo ao abrir, o projeto avisa que é uma **cópia do template** e o assistente começa as perguntas:
nome, `appId`, cores, logo, site inicial, login, dono, telefone e contas. Responda no chat. Ele
preenche os arquivos da pasta `identity/` e confere tudo com `npm run configure`.

<details>
<summary>Sem o Claude Code (manual)</summary>

Edite os arquivos de `identity/` seguindo [`identity/README.md`](identity/README.md), substitua
`identity/assets/logo.svg` e rode:

```powershell
npm ci
npm run configure
```

O comando valida tudo e lista o que ainda falta. No final, rode
`node scripts/identity/promote.mjs --check` (sobras do template) e
`node scripts/identity/promote.mjs --apply` (marca o repositório como produção).

</details>

### C3. Chave de assinatura do Android (uma vez na vida do app)

Todo app Android é assinado com uma chave. **Se ela for perdida, você não consegue mais atualizar o
app sem pedir ajuda ao Google.** Crie **fora** da pasta do projeto:

```powershell
mkdir $HOME\.segredos -Force
keytool -genkeypair -v -keystore $HOME\.segredos\upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

O `keytool` pede uma senha e alguns dados (nome, cidade…). Guarde **o arquivo `.jks` e a senha**
em um gerenciador de senhas ou cofre (Bitwarden, 1Password, pendrive guardado etc.).

Veja a impressão digital **SHA-1** (vai ser usada no Google e no Firebase):

```powershell
keytool -list -v -keystore $HOME\.segredos\upload.jks -alias upload
```

Copie a linha `SHA1: AB:CD:…`.

### C4. Cloudflare: servidor e banco

No terminal do VS Code, dentro do projeto:

```powershell
cd api
npx wrangler login                       # abre o navegador: clique em "Allow"
npx wrangler d1 create NOME-DO-APP-db    # cria o banco; o assistente copia o "database_id"
```

Crie a senha interna do servidor (gerada ao acaso, você não precisa guardá-la):

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))" | npx wrangler secret put JWT_SECRET
cd ..
```

**Token para o GitHub publicar o servidor:**
1. Cloudflare › ícone do perfil › **Perfil › Tokens de API › Criar token**.
2. Use o modelo **Editar Cloudflare Workers**.
3. Em *Permissões*, **adicione** a linha `Conta › D1 › Editar`.
4. Em *Recursos da conta*, escolha a sua conta; em *Recursos de zona*, o seu domínio (se tiver).
5. **Criar token** e copie o valor: ele aparece uma vez só. Ele vai para o GitHub na [etapa C7](#c7-senhas-no-github-secrets).

### C5. Login com Google

No [Google Cloud Console](https://console.cloud.google.com/) › **Google Auth Platform › Clientes ›
Criar cliente**. Crie **três** clientes:

| Tipo | Preencha | Onde vai |
|---|---|---|
| **Aplicativo da Web** | Só o nome | O ID (`….apps.googleusercontent.com`) vai em `identity/auth.json › google.webClientId` |
| **Android** | Nome do pacote = seu `appId`; SHA-1 da etapa C3 | Não vai para nenhum arquivo: o Google reconhece pelo pacote + SHA-1 |
| **iOS** (se for publicar no iPhone) | Bundle ID = seu `appId` | `identity/auth.json › google.iosClientId` |

> Depois de publicar na Google Play, crie **mais um** cliente Android com o SHA-1 da **chave de
> assinatura do Google Play** (veja a [seção 5](#5-publicar-na-google-play)).

Não quer login? Peça ao assistente para deixar o app **sem login obrigatório**
(`identity/auth.json › loginRequired: false`): o app abre direto e só o dono entra, pelo botão do menu.

### C6. Notificações (Firebase)

No [console do Firebase](https://console.firebase.google.com/), no seu projeto:

1. **Adicionar app › Android**: pacote = seu `appId`; *SHA-1* = o da etapa C3.
   Baixe o **`google-services.json`** e coloque em `identity/firebase/` do projeto.
2. *(iPhone)* **Adicionar app › iOS**: Bundle ID = seu `appId`. Baixe o **`GoogleService-Info.plist`**
   para `identity/firebase/`. Envie também a chave APNs da Apple em **Configurações do projeto ›
   Cloud Messaging** (veja a [seção 6](#6-publicar-na-app-store-iphone)).
3. **Configurações do projeto › Contas de serviço › Gerar nova chave privada**: baixa um arquivo
   `.json`. **Esse arquivo é secreto:** guarde-o em `$HOME\.segredos\` e **nunca** dentro do projeto.
   Cadastre no servidor:

   ```powershell
   cd api
   Get-Content -Raw $HOME\.segredos\NOME-DO-ARQUIVO.json | npx wrangler secret put FCM_SERVICE_ACCOUNT
   cd ..
   ```

4. Anote o **ID do projeto** (Configurações do projeto › Geral): vai em `identity/push.json › firebaseProjectId`.

### C7. Senhas no GitHub (*secrets*)

O GitHub precisa de algumas senhas para gerar e publicar o app. Elas ficam **criptografadas** no
GitHub e nunca aparecem nos arquivos.

No site: **seu repositório › Settings › Secrets and variables › Actions › New repository secret**.
Ou pelo terminal, dentro do projeto:

```powershell
gh secret set CLOUDFLARE_API_TOKEN                      # cole o token da etapa C4
gh secret set CLOUDFLARE_ACCOUNT_ID                     # cole o ID da conta Cloudflare
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$HOME\.segredos\upload.jks")) | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD                 # senha da chave (etapa C3)
gh secret set ANDROID_KEY_ALIAS --body upload
gh secret set ANDROID_KEY_PASSWORD                      # a mesma senha, se você não usou outra
```

| Secret | Para quê | Obrigatório? |
|---|---|---|
| `CLOUDFLARE_API_TOKEN` | Publicar servidor e banco | Sim |
| `CLOUDFLARE_ACCOUNT_ID` | Identificar a conta Cloudflare | Sim (ou preencha `identity/cloudflare.json › accountId`) |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Assinar o app Android | Sim, para Android |
| `PLAY_SERVICE_ACCOUNT_JSON` | Enviar sozinho para a Google Play | Opcional ([seção 5](#5-publicar-na-google-play)) |
| `APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`, `APP_STORE_CONNECT_KEY_P8` | Gerar e enviar o app de iPhone | Só para iPhone ([seção 6](#6-publicar-na-app-store-iphone)) |

### C8. Publique o servidor

Peça ao assistente: *"faça commit e push"*. Ao chegar no GitHub, a automação **Deploy Cloudflare**
cria as tabelas do banco e publica o servidor.

- Acompanhe em **seu repositório › Actions**: verde ✅ = publicado.
- Teste no navegador: `https://NOME-DO-APP.SEU-SUBDOMINIO.workers.dev/api/v1/health` deve mostrar
  `{"status":"ok"}`.

### C9. Instale o app no seu Android (sem loja)

1. GitHub › **Actions › Android APK (teste) › Run workflow › Run workflow**.
2. Espere ficar verde (cerca de 5 a 10 minutos), abra a execução e baixe o arquivo em **Artifacts**.
3. Descompacte, copie o `.apk` para o celular (cabo, Google Drive, WhatsApp para você mesmo) e abra.
   O Android pede para **permitir instalar apps desta fonte**: permita.
4. No app, toque no botão com o seu logo › **Entrar** com o e-mail de dono › **Área do dono** ›
   **Ativar avisos** e aceite as notificações.
5. Envie uma mensagem pelo formulário do site: a notificação chega no celular em segundos.

> O APK de teste vale para você e pessoas próximas. Para o público, use a loja.

---

## 5. Publicar na Google Play

1. **Conta de desenvolvedor** ([cadastro](https://play.google.com/console/signup)): pagamento único
   de US$ 25 e **verificação de identidade**, que pode levar alguns dias. Contas pessoais novas
   também precisam confirmar um celular Android.
2. **Criar app** no Play Console: nome, idioma, *App* (não jogo), gratuito.
3. Preencha **Painel › Configurar o app**: política de privacidade (link público), acesso ao app
   (como o revisor entra), anúncios, classificação de conteúdo, público-alvo, **Segurança dos dados**
   e **exclusão de conta**.
   ⚠️ A exclusão de conta dentro do app, exigida pelas duas lojas para apps com login, **ainda não
   está pronta no template** (é a próxima etapa). Se o seu app usa login, aguarde essa versão antes
   de enviar para revisão.
4. **Gere o pacote da loja (AAB):** atualize `version` em `identity/app.json` e crie uma *tag*.
   Peça ao assistente: *"lance a versão 1.0.0"* (ele cria a tag `v1.0.0`). A automação
   **Android Release** gera o arquivo `.aab` em **Actions › Artifacts**.
5. **O primeiro envio é manual:** Play Console › **Testar e lançar › Teste interno › Criar versão** ›
   envie o `.aab`. Aceite o **Play App Signing** (o Google guarda a chave final).
6. **Login Google na versão da loja:** Play Console › **Integridade do app › Assinatura de apps** ›
   copie o **SHA-1 da chave de assinatura do app** e crie mais um cliente OAuth **Android** no Google
   Cloud com ele (mesmo pacote). Adicione esse SHA-1 também no app Android do Firebase.
7. **Contas pessoais novas:** antes de publicar para todos, o Google exige um **teste fechado com
   pelo menos 12 testadores por 14 dias seguidos**. Planeje isso com antecedência.
8. *(Opcional)* **Envio automático** das próximas versões:
   - Google Cloud › **IAM › Contas de serviço › Criar** › *Chaves › Adicionar chave › JSON*.
   - Ative a **Google Play Android Developer API** no mesmo projeto.
   - Play Console › **Usuários e permissões › Convidar** o e-mail da conta de serviço, com acesso ao app.
   - `Get-Content -Raw arquivo.json | gh secret set PLAY_SERVICE_ACCOUNT_JSON`.

---

## 6. Publicar na App Store (iPhone)

Você **não precisa de Mac**: o app de iPhone é gerado num Mac do GitHub.

1. **Apple Developer Program** (US$ 99/ano). Anote o **Team ID** (10 caracteres, em *Membership
   details*): vai em `identity/stores.json › ios.teamId`.
2. **Certificates, Identifiers & Profiles › Identifiers › +** › *App IDs* › Bundle ID = seu `appId`
   › marque **Sign in with Apple** e **Push Notifications**.
3. **Keys › +** › marque **Apple Push Notifications service (APNs)** › baixe o `.p8` e envie ao
   Firebase (Configurações do projeto › Cloud Messaging › app iOS).
4. [App Store Connect](https://appstoreconnect.apple.com/) › **Apps › +** › novo app com o mesmo Bundle ID.
5. **Usuários e acesso › Integrações › App Store Connect API** › gere uma chave com função **Admin**.
   Cadastre no GitHub:

   ```powershell
   gh secret set APP_STORE_CONNECT_KEY_ID        # Key ID
   gh secret set APP_STORE_CONNECT_ISSUER_ID     # Issuer ID (topo da página)
   Get-Content -Raw $HOME\.segredos\AuthKey_XXXX.p8 | gh secret set APP_STORE_CONNECT_KEY_P8
   ```

6. A mesma tag de versão (`v1.0.0`) dispara o **iOS Release**, que envia ao **TestFlight**. Teste no
   iPhone pelo app TestFlight e depois envie para revisão no App Store Connect.

> A Apple exige **Sign in with Apple** quando o app oferece login com Google, e **exclusão de conta**
> dentro do app quando há cadastro. O template já traz o login Apple.

---

## 7. Formulário de contato no seu site

O mesmo formulário funciona no site (computador e celular) e dentro do app. Para colocar em
**qualquer site**, mesmo em outro domínio:

1. Inclua o endereço do site em `identity/cloudflare.json › extraAllowedOrigins`
   (ex.: `["https://www.seusite.com.br"]`) e publique.
2. No site, envie os dados assim:

```js
await fetch("https://ENDERECO-DO-APP/api/v1/contact", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    name, email, phone, company, interest, subject, message,
    preferredChannel: "whatsapp",          // email | phone | whatsapp
    consent: true,                          // aceite LGPD (obrigatório)
    source: location.host + location.pathname,
    website: "",                            // campo isca: deixe vazio (oculto no formulário)
    turnstileToken,                         // só se o Turnstile estiver ativo
  }),
});
```

Respostas: `201` (recebido), `400` (dados inválidos), `429` (muitos envios do mesmo endereço; o
limite padrão é 5 por hora, em `identity/contact.json`).

---

## 8. Dia a dia: mudar algo e lançar nova versão

| Quero… | Faça |
|---|---|
| Trocar cores, logo ou nome | Peça ao assistente, ou edite `identity/` e rode `npm run configure` |
| Mudar o site que o app abre | `identity/content.json › homeUrl` |
| Trocar meu telefone de dono | No próprio app: **Área do dono › Telefone** (sem nova versão) |
| Publicar mudanças no servidor | *Commit* e *push* na `main`: o deploy é automático |
| Lançar nova versão nas lojas | Aumente `version` em `identity/app.json` e crie a tag `vX.Y.Z` |
| Testar no meu Android antes da loja | **Actions › Android APK (teste) › Run workflow** |

> O `appId` **nunca** muda depois de publicado. Mudanças de nome, cor e logo são livres.

---

## 9. Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| Login Google falha no Android ("erro 10" / *developer error*) | O cliente OAuth Android não tem o SHA-1 certo. APK de teste: SHA-1 da etapa C3. Versão da loja: SHA-1 do Play App Signing ([seção 5](#5-publicar-na-google-play), passo 6). |
| Login Google não aparece | `identity/auth.json › google.webClientId` vazio. |
| Notificação não chega | 1) Na Área do dono aparece "Avisos ativos"? 2) Notificações do app permitidas nas configurações do Android? 3) **Sair** do app desliga os avisos daquele aparelho; entrar de novo religa. |
| "We received too many messages…" no site | Limite de 5 envios por hora por endereço (anti-spam). Espere uma hora ou ajuste `identity/contact.json`. |
| Deploy aparece como "pulado" | Falta `d1.id` em `identity/cloudflare.json` ou o secret `CLOUDFLARE_API_TOKEN`. |
| Automações não publicam nada | O projeto ainda está em modo template (`identity/template.json › mode`). Conclua a etapa C2. |
| "Package not found" na API da Google Play | Normal antes do primeiro envio manual do `.aab`. |
| Erro de limite da Cloudflare | O plano gratuito tem cotas diárias; ao estourar, a operação falha (não cobra) e volta no dia seguinte. |

---

## 10. Glossário

| Termo | Significado |
|---|---|
| **Template** | Modelo pronto que você copia para criar o seu app |
| **Repositório** | A pasta do projeto guardada no GitHub, com histórico de alterações |
| **Commit / push** | Salvar uma alteração / enviá-la ao GitHub |
| **Actions** | Automações do GitHub que geram e publicam o app |
| **Secret** | Senha guardada criptografada no GitHub ou na Cloudflare |
| **appId** | Identificador único do app nas lojas (`br.com.empresa.app`) |
| **Worker** | O programa do servidor, na Cloudflare |
| **D1** | O banco de dados da Cloudflare |
| **APK / AAB** | Arquivo do app Android: APK instala direto; AAB é o formato da Google Play |
| **Keystore / SHA-1** | Chave que assina o app Android / a "impressão digital" dela |
| **OAuth client** | Cadastro do app no Google que permite o login com Google |
| **FCM / push** | Serviço gratuito do Google que entrega as notificações |
| **TestFlight** | App da Apple para testar a versão de iPhone antes da loja |

---

## 11. Custos

| Item | Custo |
|---|---|
| Cloudflare (servidor, banco, site) | **US$ 0**: 100 mil acessos/dia e 5 GB de banco no plano gratuito |
| Firebase (notificações) | **US$ 0** |
| GitHub, repositório público | **US$ 0**, incluindo os builds Android e iPhone |
| GitHub, repositório privado | Grátis até a cota mensal de minutos; o build de iPhone (macOS) consome essa cota 10× mais rápido |
| Google Play | US$ 25, uma vez |
| Apple Developer | US$ 99 por ano |
| Claude Code | Assinatura Claude Pro ou superior (opcional, mas recomendada) |
| Domínio próprio | Opcional, cerca de R$ 40/ano para `.com.br` |

---

## 12. Para desenvolvedores

<details>
<summary>Stack, comandos e estrutura</summary>

**Stack:** Capacitor 8 + React 19 + TypeScript + Vite; API em Cloudflare Workers (Hono + Zod), D1,
Static Assets; login Google/Apple validado no servidor (JWKS) com tokens próprios (access de 15 min +
refresh rotativo com detecção de reuso); push FCM HTTP v1 sem SDK; CI/CD no GitHub Actions. Regras de
arquitetura e segurança em [`CLAUDE.md`](CLAUDE.md); estudo da stack em [`docs/`](docs/).

**O repositório template nunca publica:** deploy e releases só rodam com
`identity/template.json › mode = production` (job `guard` nos workflows).

```powershell
npm ci                     # dependências
npm run configure          # valida identity/ e gera configs, ícones e telas
npm run db:migrate:local   # tabelas no D1 local
npm run dev:api            # API + telas em http://localhost:8787
npm run dev:shell          # front-end com hot reload em http://localhost:5173 (proxy /api → 8787)
npm run typecheck          # tipos
npm test                   # testes (API usa D1 local real)
npm run native:android     # gera apps/shell/android
npm run native:ios         # gera apps/shell/ios (build só em macOS/CI)
```

| Automação | Quando roda |
|---|---|
| **CI** | Todo PR e push na `main`: identidade, tipos, testes, build web e Android |
| **Deploy Cloudflare** | Push na `main` (exceto docs): migrations D1 + Worker + telas |
| **Android Release** | Tag `v*`: AAB assinado (+ trilha interna, se houver `PLAY_SERVICE_ACCOUNT_JSON`) |
| **iOS Release** | Tag `v*`: IPA assinado no runner macOS → TestFlight |
| **Android APK (teste)** | Manual: APK para instalar direto |

```
identity/            identidade do app (único lugar para trocar nome, marca, IDs, contas)
scripts/             configure.mjs e native.mjs: aplicam a identidade
api/                 Worker (Hono) + migrations D1
apps/shell/          shell React embutido no app (login, sessão, telas base)
shared/contracts/    schemas Zod compartilhados entre app e API
.github/workflows/   CI, deploy Cloudflare, releases Android e iOS
.claude/skills/      regras do projeto (banco, DML, front-end, Android, iOS, identidade)
docs/                estudos e decisões
```

</details>
