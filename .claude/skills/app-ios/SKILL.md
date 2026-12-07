---
name: app-ios
description: Regras do app iOS/iPhone (Capacitor 8) — configuração do projeto, privacidade, segurança, Sign in with Apple, exclusão de conta, Universal Links, regras da App Store e build/publicação via GitHub Actions (macOS). Use ao alterar a geração de ios/, scripts/identity/targets/ios.mjs, plugins nativos, Info.plist, entitlements, build iOS ou publicação na App Store/TestFlight.
---

# App iOS

## 1. Base do projeto

- Capacitor **8.x** com **Swift Package Manager** (padrão em projetos novos; sem CocoaPods).
- Deployment target = mínimo do Capacitor 8 (conferir); build com o **Xcode/SDK exigido pela App Store**
  no momento do envio.
- Bundle ID definitivo desde o primeiro build.
- `CFBundleVersion` = número do build do CI; `CFBundleShortVersionString` = semver do shell.
- Pasta `ios/` versionada; alterações nativas mínimas e comentadas.

## 2. Privacidade (bloqueia envio se faltar)

- **`PrivacyInfo.xcprivacy`** do app declarando: dados coletados, uso de rastreamento (padrão: não) e
  as *required reason APIs* usadas (ex.: `UserDefaults` usado por plugins de preferências).
  Conferir se cada plugin traz o seu próprio manifesto.
- Toda permissão com texto claro em pt-BR no `Info.plist` (`NSCameraUsageDescription`,
  `NSPhotoLibraryUsageDescription`, etc.) — só as que o app usa de fato.
- Rótulos de privacidade no App Store Connect coerentes com o manifesto e com a política de privacidade.
- Sem rastreamento entre apps → não usar ATT nem SDKs de anúncio.
- `ITSAppUsesNonExemptEncryption = false` (apenas HTTPS/criptografia padrão do sistema).

## 3. Segurança

- **ATS** sem exceções (`NSAllowsArbitraryLoads` proibido).
- WebView: `isInspectable` desligado no release (`ios.webContentsDebuggingEnabled: false`).
- Tokens no **Keychain** com acessibilidade `AfterFirstUnlockThisDeviceOnly`; nunca `UserDefaults`.
- Nenhum segredo no binário; client_secret da Apple é gerado no Worker.
- Opcional recomendado: **App Attest** (DeviceCheck) em login e operações sensíveis, validado no Worker.
- Tela de multitarefa: ocultar conteúdo sensível ao ir para segundo plano, se o domínio exigir.

## 4. Login

- Se houver login Google (ou outro social) para a conta principal, oferecer **Sign in with Apple**
  como opção equivalente (Guideline 4.8), com o mesmo destaque.
- Capability "Sign in with Apple" no App ID e nos entitlements.
- Nome/e-mail chegam **só no primeiro login**: o shell envia junto ao token e a API grava na hora.
- E-mail *private relay*: registrar o domínio remetente no portal Apple para os e-mails chegarem.
- **Exclusão de conta dentro do app** (Guideline 5.1.1(v)), fácil de achar; para contas Apple,
  revogar o token via API REST da Apple no Worker.
- Sem login obrigatório para funções que não dependem de conta.

## 5. Regras de revisão que afetam este modelo

- **4.2 Funcionalidade mínima**: o app não pode ser "um site embrulhado". Shell nativo funcional
  offline, integração com recursos do aparelho e navegação com padrão iOS.
- **Código baixado (módulos remotos)**: permitido para HTML/JS executado na WebView, desde que **não
  mude a finalidade principal** do app, não crie loja/catálogo de apps e não esconda funções da revisão.
  Funções novas relevantes passam por uma versão revisada.
- Conta de demonstração ativa e instruções nas notas de revisão quando houver login.
- Pagamentos de conteúdo digital dentro do app → In-App Purchase (avaliar antes de qualquer cobrança).

## 6. Comportamento nativo

- Áreas seguras (notch, Dynamic Island, home indicator) via `env(safe-area-inset-*)`.
- Gesto de voltar (swipe) coerente com o roteador do shell.
- Suporte a **Dynamic Type** (fonte em rem), modo escuro, `prefers-reduced-motion`.
- Teclado: `Keyboard` plugin com `resize` adequado; botão "Concluído" em campos numéricos.
- Service Worker não funciona no esquema `capacitor://` → cache feito pelo loader do shell.
- Ciclo de vida: persistir estado ao ir para segundo plano.

## 7. Universal Links

- Servir `/.well-known/apple-app-site-association` pelo Static Assets: sem extensão,
  `Content-Type: application/json`, sem redirecionamento, HTTPS.
- Entitlement `applinks:<dominio>`. Rotas validadas por allowlist no roteador do shell.

## 8. Push

APNs por chave **.p8** (uma por equipe, não expira) — enviada pelo Worker direto ao APNs ou via FCM.
Pedir permissão só após o usuário entender o benefício.

## 9. CI (GitHub Actions — `.github/workflows/ios-release.yml`)

- Runner `macos-26` + `setup-xcode latest-stable`. Repositório privado: minutos macOS consomem o
  crédito do plano → disparo só por tag `v*` ou manual, nunca a cada push.
- Projeto gerado no CI: `npm run native:ios -- --build-number $run_number` (nunca versionado).
- Assinatura automática via **App Store Connect API key** (`-allowProvisioningUpdates` +
  `-authenticationKey*`); secrets `APP_STORE_CONNECT_KEY_ID/ISSUER_ID/KEY_P8`; chave apagada ao final.
- `xcodebuild archive` → `-exportArchive` com `destination=upload` → **TestFlight**.
- Produção: liberação **em fases** (phased release) na App Store.

## 9.1 Onde mexer

Pasta `apps/shell/ios/` é gerada. Info.plist, entitlements, `PrivacyInfo.xcprivacy`, versão, Team e
Bundle ID são aplicados por `scripts/identity/targets/ios.mjs` a partir de `identity/`. Mudança
nativa nova = editar esse script (idempotente) e rodar `npm run native:ios`.

## 10. Checklist de release

- [ ] `PrivacyInfo.xcprivacy` completo; textos de permissão; rótulos de privacidade
- [ ] ATS sem exceções; inspeção de WebView desligada; tokens no Keychain
- [ ] Sign in with Apple (se houver login social) e exclusão de conta com revogação
- [ ] Shell funcional offline (evitar 4.2)
- [ ] AASA publicado e testado
- [ ] Testado em iPhone pequeno e grande, modo escuro, fonte grande, VoiceOver
- [ ] Conta demo nas notas de revisão; phased release ativado
