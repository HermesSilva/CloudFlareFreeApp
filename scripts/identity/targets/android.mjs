// Aplica identidade e endurecimento de segurança ao projeto Android gerado pelo Capacitor.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../load.mjs";
import { writeGenerated } from "../write.mjs";

export const ANDROID_DIR = join(ROOT, "apps", "shell", "android");

function replaceOrFail(content, pattern, replacement, what) {
  if (!pattern.test(content)) throw new Error(`Android: não encontrei ${what} para ajustar.`);
  return content.replace(pattern, replacement);
}

const xmlEscape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("'", "\\'").replaceAll('"', '\\"');

export function patchAndroid({ app, stores }, { buildNumber }) {
  if (!existsSync(ANDROID_DIR)) return [];
  const written = [];

  // build.gradle: o pacote Java (MainActivity) nasce do appId no `cap add`; trocar o appId
  // depois exige regenerar a pasta, senão a Activity não é encontrada.
  const gradlePath = join(ANDROID_DIR, "app", "build.gradle");
  let gradle = readFileSync(gradlePath, "utf8");
  const namespace = /namespace\s*=?\s*"([^"]*)"/.exec(gradle)?.[1];
  if (namespace !== app.appId) {
    throw new Error(
      `Android: projeto gerado com "${namespace}", mas identity/app.json usa "${app.appId}". ` +
        "Rode `npm run native:android -- --reset` para regenerar.",
    );
  }
  gradle = replaceOrFail(gradle, /applicationId\s+"[^"]*"/, `applicationId "${app.appId}"`, "applicationId");
  gradle = replaceOrFail(gradle, /versionCode\s+\d+/, `versionCode ${buildNumber}`, "versionCode");
  gradle = replaceOrFail(gradle, /versionName\s+"[^"]*"/, `versionName "${app.version}"`, "versionName");
  // Release com R8: remove código não usado e reduz o APK/AAB (plugins trazem suas regras ProGuard).
  gradle = replaceOrFail(gradle, /minifyEnabled\s+(false|true)/, "minifyEnabled true", "minifyEnabled");
  if (!/shrinkResources\s+true/.test(gradle)) {
    gradle = gradle.replace(/minifyEnabled true/, "minifyEnabled true\n            shrinkResources true");
  }
  written.push(writeGenerated(gradlePath, gradle));

  // strings.xml: nome exibido e esquema de URL.
  const stringsPath = join(ANDROID_DIR, "app", "src", "main", "res", "values", "strings.xml");
  let strings = readFileSync(stringsPath, "utf8");
  const setString = (key, value) => {
    strings = replaceOrFail(
      strings,
      new RegExp(`(<string name="${key}">)[^<]*(</string>)`),
      `$1${xmlEscape(value)}$2`,
      `string ${key}`,
    );
  };
  setString("app_name", app.shortName);
  setString("title_activity_main", app.shortName);
  setString("package_name", app.appId);
  setString("custom_url_scheme", app.urlScheme);
  written.push(writeGenerated(stringsPath, strings));

  // AndroidManifest: backup controlado e tráfego sem TLS proibido.
  const manifestPath = join(ANDROID_DIR, "app", "src", "main", "AndroidManifest.xml");
  let manifest = readFileSync(manifestPath, "utf8");
  manifest = replaceOrFail(
    manifest,
    /android:allowBackup="(true|false)"/,
    `android:allowBackup="${stores.android.allowBackup}"`,
    "android:allowBackup",
  );
  if (!manifest.includes("android:usesCleartextTraffic")) {
    manifest = manifest.replace(/<application\b/, '<application\n        android:usesCleartextTraffic="false"');
  }
  written.push(writeGenerated(manifestPath, manifest));

  return written;
}
