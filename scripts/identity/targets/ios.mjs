// Aplica identidade, privacidade e capabilities ao projeto iOS gerado pelo Capacitor.
// Puro Node (plist + xcode): roda e é testável também no Windows; o build continua exigindo macOS.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as plist from "plist";
import xcode from "xcode";
import { FIREBASE_IOS_CONFIG, ROOT } from "../load.mjs";
import { writeGenerated } from "../write.mjs";

export const IOS_DIR = join(ROOT, "apps", "shell", "ios");
const APP_DIR = join(IOS_DIR, "App", "App");
const PBXPROJ = join(IOS_DIR, "App", "App.xcodeproj", "project.pbxproj");
const TARGET = "App";

/** Manifesto de privacidade exigido pela App Store (dados coletados pelo login). */
function privacyManifest() {
  const collected = (type) => ({
    NSPrivacyCollectedDataType: type,
    NSPrivacyCollectedDataTypeLinked: true,
    NSPrivacyCollectedDataTypeTracking: false,
    NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
  });
  return {
    NSPrivacyTracking: false,
    NSPrivacyTrackingDomains: [],
    NSPrivacyCollectedDataTypes: [
      collected("NSPrivacyCollectedDataTypeName"),
      collected("NSPrivacyCollectedDataTypeEmailAddress"),
      collected("NSPrivacyCollectedDataTypeUserID"),
    ],
    NSPrivacyAccessedAPITypes: [
      {
        // Preferências do próprio app (plugins Capacitor usam UserDefaults).
        NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults",
        NSPrivacyAccessedAPITypeReasons: ["CA92.1"],
      },
    ],
  };
}

function patchInfoPlist({ app, derived, auth, push }) {
  const path = join(APP_DIR, "Info.plist");
  const info = plist.parse(readFileSync(path, "utf8"));

  info.CFBundleDisplayName = app.shortName;
  info.CFBundleDevelopmentRegion = app.locale;
  info.ITSAppUsesNonExemptEncryption = false; // apenas HTTPS/criptografia padrão do sistema
  info.UIRequiredDeviceCapabilities = ["arm64"];

  const urlTypes = [{ CFBundleURLName: app.appId, CFBundleURLSchemes: [app.urlScheme] }];
  if (auth.google.enabled && derived.googleReversedClientId) {
    urlTypes.push({ CFBundleURLName: "google-sign-in", CFBundleURLSchemes: [derived.googleReversedClientId] });
  }
  info.CFBundleURLTypes = urlTypes;

  // Push: permite entregar a notificação com o app em segundo plano.
  const modes = new Set(Array.isArray(info.UIBackgroundModes) ? info.UIBackgroundModes : []);
  if (push.enabled) modes.add("remote-notification");
  else modes.delete("remote-notification");
  if (modes.size > 0) info.UIBackgroundModes = [...modes];
  else delete info.UIBackgroundModes;

  // ATS sem exceções (regra de segurança do projeto).
  delete info.NSAppTransportSecurity;

  return writeGenerated(path, plist.build(info, { indent: "\t" }) + "\n");
}

/** O pacote `xcode` grava "undefined" literal em campos opcionais, o que o Xcode não aceita. */
function dropUndefinedFields(entry) {
  if (!entry) return;
  for (const [key, value] of Object.entries(entry)) {
    if (value === undefined || value === "undefined") delete entry[key];
  }
}

function patchProject({ app, stores, auth, push }, { buildNumber }) {
  const project = xcode.project(PBXPROJ);
  project.parseSync();

  const quote = (value) => `"${value}"`;
  const set = (key, value) => project.updateBuildProperty(key, value, undefined, TARGET);

  set("PRODUCT_BUNDLE_IDENTIFIER", app.appId);
  set("MARKETING_VERSION", app.version);
  set("CURRENT_PROJECT_VERSION", String(buildNumber));
  set("IPHONEOS_DEPLOYMENT_TARGET", stores.ios.deploymentTarget);
  set("CODE_SIGN_STYLE", "Automatic");
  if (stores.ios.teamId) set("DEVELOPMENT_TEAM", stores.ios.teamId);
  if (needsEntitlements({ auth, push })) set("CODE_SIGN_ENTITLEMENTS", quote("App/App.entitlements"));

  // PrivacyInfo.xcprivacy precisa estar no grupo App e na fase "Copy Bundle Resources".
  const appGroupKey = project.findPBXGroupKey({ path: "App" }) ?? project.findPBXGroupKey({ name: "App" });
  if (!appGroupKey) throw new Error("iOS: grupo 'App' não encontrado no project.pbxproj.");
  const target = project.pbxTargetByName(TARGET);
  if (!target) throw new Error("iOS: target 'App' não encontrado.");
  const added = project.addResourceFile(
    "PrivacyInfo.xcprivacy",
    { target: project.findTargetKey(TARGET), lastKnownFileType: "text.xml" },
    appGroupKey,
  );
  if (added) dropUndefinedFields(project.pbxFileReferenceSection()[added.fileRef]);

  // Configuração do Firebase (push) também vai como recurso do app.
  if (push.enabled && existsSync(FIREBASE_IOS_CONFIG)) {
    const firebase = project.addResourceFile(
      "GoogleService-Info.plist",
      { target: project.findTargetKey(TARGET), lastKnownFileType: "text.plist.xml" },
      appGroupKey,
    );
    if (firebase) dropUndefinedFields(project.pbxFileReferenceSection()[firebase.fileRef]);
  }

  return writeGenerated(PBXPROJ, project.writeSync());
}

const needsEntitlements = ({ auth, push }) => auth.apple.enabled || push.enabled;

const APNS_START = "    // push:identity (gerado por npm run configure — repassa o token APNs ao Firebase)";
const APNS_END = "    // /push:identity";
const APNS_METHODS = `${APNS_START}
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }

    func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any], fetchCompletionHandler completionHandler: @escaping (UIBackgroundFetchResult) -> Void) {
        NotificationCenter.default.post(name: Notification.Name("didReceiveRemoteNotification"), object: completionHandler, userInfo: userInfo)
    }
${APNS_END}`;

/** GoogleService-Info.plist + métodos APNs no AppDelegate (idempotente). */
function patchPush({ app }) {
  const written = [];
  if (existsSync(FIREBASE_IOS_CONFIG)) {
    const config = readFileSync(FIREBASE_IOS_CONFIG, "utf8");
    const bundleId = plist.parse(config).BUNDLE_ID;
    if (bundleId && bundleId !== app.appId) {
      throw new Error(`identity/firebase/GoogleService-Info.plist é do app ${bundleId}, não de ${app.appId}.`);
    }
    written.push(writeGenerated(join(APP_DIR, "GoogleService-Info.plist"), config));
  }

  const delegatePath = join(APP_DIR, "AppDelegate.swift");
  let delegate = readFileSync(delegatePath, "utf8");
  const existing = new RegExp(`${APNS_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${APNS_END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
  if (existing.test(delegate)) {
    delegate = delegate.replace(existing, APNS_METHODS);
  } else {
    const lastBrace = delegate.lastIndexOf("}");
    if (lastBrace < 0) throw new Error("iOS: AppDelegate.swift inesperado.");
    delegate = `${delegate.slice(0, lastBrace).trimEnd()}\n\n${APNS_METHODS}\n}\n`;
  }
  written.push(writeGenerated(delegatePath, delegate));
  return written;
}

export function patchIos(identity, options) {
  if (!existsSync(PBXPROJ)) return [];
  const written = [];

  written.push(writeGenerated(join(APP_DIR, "PrivacyInfo.xcprivacy"), plist.build(privacyManifest()) + "\n"));
  if (needsEntitlements(identity)) {
    const entitlements = {};
    if (identity.auth.apple.enabled) entitlements["com.apple.developer.applesignin"] = ["Default"];
    // "development" no projeto; o export para a App Store re-assina como "production".
    if (identity.push.enabled) entitlements["aps-environment"] = "development";
    written.push(writeGenerated(join(APP_DIR, "App.entitlements"), plist.build(entitlements) + "\n"));
  }
  if (identity.push.enabled) written.push(...patchPush(identity));
  written.push(patchInfoPlist(identity));
  written.push(patchProject(identity, options));
  return written;
}
