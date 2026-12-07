---
name: app-android
description: Regras do app Android (Capacitor 8) — configuração do projeto, assinatura, segurança, permissões, login Google, deep links, políticas da Google Play e build/publicação via GitHub Actions. Use ao alterar a pasta android/, plugins nativos, permissões, build Android, CI Android ou publicação na Play Store.
---

# App Android

## 1. Base do projeto

- Capacitor **8.x**; usar compileSdk/targetSdk/minSdk padrão do Capacitor 8 e conferir o
  **targetSdk mínimo exigido pela Google Play no ano corrente** antes de cada release.
- `appId` definitivo desde o primeiro build (não pode mudar após publicar).
- Pasta `android/` versionada; alterações nativas mínimas e comentadas.
- `versionCode` = número do run do CI (monotônico); `versionName` = semver do shell.
- Release: **AAB**, `minifyEnabled true` + `shrinkResources true` (R8), regras ProGuard para plugins.

## 2. Segurança

- WebView: `webContentsDebuggingEnabled: false` no release; `allowMixedContent: false`.
- `network_security_config.xml`: `cleartextTrafficPermitted="false"`; nenhum domínio de exceção.
- `android:allowBackup="false"` ou `dataExtractionRules` excluindo tokens, banco local e módulos.
- `android:debuggable` nunca em release. Activities não exportadas, salvo a principal e as de deep link.
- Tokens no **Android Keystore** via plugin de armazenamento seguro; nunca `Preferences`/`localStorage`.
- Opcional recomendado: **Play Integrity API** no login e em operações sensíveis, validada no Worker.
- Nada de segredo no APK (chaves de API privadas, client_secret): tudo que é segredo fica no Worker.
- Ofuscação R8 não é proteção de segredo — só reduz tamanho.

## 3. Assinatura

- **Play App Signing** ativo. A chave local é só de *upload*.
- Keystore de upload em base64 + senhas como **secrets do GitHub**; nunca no repositório.
- Backup da keystore de upload em local seguro fora do repositório.
- Login Google: cadastrar no Google Cloud o **SHA-1 de debug, de upload e o de App Signing**
  (Play Console › Integridade do app). Sem o último, o login falha só na versão da loja.

## 4. Permissões

- Pedir apenas no momento de uso, com explicação na tela antes do diálogo do sistema.
- Fotos/vídeos: **Photo Picker** (não pedir `READ_MEDIA_*` se não for galeria completa — política Play).
- Notificações: `POST_NOTIFICATIONS` (Android 13+) pedida após o usuário entender o benefício.
- Remover do manifesto final qualquer permissão herdada de plugin não usada (`tools:node="remove"`).

## 5. Comportamento nativo

- **Botão/gesto voltar**: tratado pelo shell (`App.addListener('backButton')`) → `ctx.nav.back()`;
  na raiz, confirmar saída ou minimizar.
- **Edge-to-edge** (obrigatório ao mirar Android 15+): conteúdo respeita insets; barras de sistema
  com cor do tema.
- Splash e ícone adaptativo gerados com `@capacitor/assets`; tema escuro suportado.
- Ciclo de vida: salvar estado em `pause`; o sistema pode matar o processo a qualquer momento.
- Teclado: `resize` adequado para formulários não ficarem cobertos.

## 6. Deep links (App Links)

- Domínio próprio na Cloudflare; servir `/.well-known/assetlinks.json` pelo Static Assets com
  `Content-Type: application/json`, sem redirecionamento, contendo o SHA-256 do certificado de
  **App Signing** do Play.
- `intent-filter` com `android:autoVerify="true"`. Rotas do link passam pelo roteador do shell e
  são validadas (allowlist) antes de navegar.

## 7. Políticas da Google Play

- **Data safety** preenchido de acordo com o que o app realmente coleta (incluindo SDKs).
- **Política de privacidade** pública (página no Static Assets).
- **Exclusão de conta**: dentro do app **e** por uma URL web (exigência Play).
- Conta de desenvolvedor pessoal nova: exige **teste fechado com testadores por período mínimo**
  antes da produção — planejar no cronograma (conferir a regra vigente).
- Trilhas: interno → fechado → produção com **lançamento gradual** (ex.: 10 % → 50 % → 100 %).
- Atualizações remotas de tela não podem mudar a finalidade do app nem contornar a revisão.

## 8. CI (GitHub Actions — `.github/workflows/android-release.yml`)

1. checkout → Node (`.nvmrc`) + JDK 21 → `npm ci` → testes
2. `npm run native:android -- --build-number $run_number` (projeto gerado, nunca versionado)
3. keystore de upload restaurada do secret → `./gradlew bundleRelease` com
   `-Pandroid.injected.signing.*` (sem senha em arquivo) → keystore apagada
4. artefato AAB + `mapping.txt` (desofuscar crashes)
5. com `PLAY_SERVICE_ACCOUNT_JSON`: upload para a trilha **interna** (o primeiro AAB é manual)

Builds de PR (`ci.yml`): só `assembleDebug`, sem secrets.

## 8.1 Onde mexer

Pasta `apps/shell/android/` é gerada. applicationId, nome, versão, backup, cleartext e R8 são
aplicados por `scripts/identity/targets/android.mjs` a partir de `identity/`. Mudança nativa nova =
editar esse script (idempotente) e rodar `npm run native:android`. Trocar `appId` exige `-- --reset`.

## 9. Checklist de release

- [ ] targetSdk atende a exigência atual da Play
- [ ] Debug de WebView desligado; cleartext bloqueado; backup controlado
- [ ] Permissões mínimas; Photo Picker
- [ ] SHA-1/SHA-256 corretos no Google Cloud e no `assetlinks.json`
- [ ] Data safety, política de privacidade e exclusão de conta (app + web)
- [ ] Testado em Android antigo (minSdk) e atual, tela pequena e grande, tema escuro, fonte grande
- [ ] Lançamento gradual configurado
