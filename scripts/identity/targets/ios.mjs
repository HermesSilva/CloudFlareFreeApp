// Aplica identidade, privacidade e capabilities ao projeto iOS gerado pelo Capacitor.
// Puro Node (plist + xcode): roda e é testável também no Windows; o build continua exigindo macOS.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as plist from "plist";
import xcode from "xcode";
import { ROOT } from "../load.mjs";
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

function patchInfoPlist({ app, derived, auth }) {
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

function patchProject({ app, stores, auth }, { buildNumber }) {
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
  if (auth.apple.enabled) set("CODE_SIGN_ENTITLEMENTS", quote("App/App.entitlements"));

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

  return writeGenerated(PBXPROJ, project.writeSync());
}

export function patchIos(identity, options) {
  if (!existsSync(PBXPROJ)) return [];
  const written = [];

  written.push(writeGenerated(join(APP_DIR, "PrivacyInfo.xcprivacy"), plist.build(privacyManifest()) + "\n"));
  if (identity.auth.apple.enabled) {
    const entitlements = { "com.apple.developer.applesignin": ["Default"] };
    written.push(writeGenerated(join(APP_DIR, "App.entitlements"), plist.build(entitlements) + "\n"));
  }
  written.push(patchInfoPlist(identity));
  written.push(patchProject(identity, options));
  return written;
}
