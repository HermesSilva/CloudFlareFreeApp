// Aplica identidade e endurecimento de segurança ao projeto Android gerado pelo Capacitor.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { FIREBASE_ANDROID_CONFIG, IDENTITY_DIR, ROOT } from "../load.mjs";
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

/* ---------------- Push (FCM) ---------------- */

const PUSH_ICON_SIZES = { mdpi: 24, hdpi: 36, xhdpi: 48, xxhdpi: 72, xxxhdpi: 96 };
const PUSH_META_START = "<!-- push:identity -->";
const PUSH_META_END = "<!-- /push:identity -->";

/** Firebase + ícone de notificação (branco, fundo transparente) + cor da marca. Idempotente. */
export async function patchAndroidPush({ app, brand, push }) {
  if (!existsSync(ANDROID_DIR) || !push.enabled) return [];
  const written = [];

  if (existsSync(FIREBASE_ANDROID_CONFIG)) {
    const config = readFileSync(FIREBASE_ANDROID_CONFIG, "utf8");
    if (!config.includes(`"package_name": "${app.appId}"`)) {
      throw new Error(`identity/firebase/google-services.json não tem o pacote ${app.appId}. Baixe o arquivo do app certo no Firebase.`);
    }
    // O build.gradle do Capacitor aplica o plugin google-services quando este arquivo existe.
    written.push(writeGenerated(join(ANDROID_DIR, "app", "google-services.json"), config));
  }

  // Ícone da barra de status: Android exige silhueta branca; gerado do logo da identidade.
  const logo = readFileSync(join(IDENTITY_DIR, "assets", "logo.svg"));
  const res = join(ANDROID_DIR, "app", "src", "main", "res");
  for (const [density, size] of Object.entries(PUSH_ICON_SIZES)) {
    const png = await sharp(logo, { density: 600 })
      .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    written.push(writeGenerated(join(res, `drawable-${density}`, "ic_stat_notify.png"), png));
  }
  written.push(
    writeGenerated(
      join(res, "values", "push_colors.xml"),
      `<?xml version="1.0" encoding="utf-8"?>\n<!-- GERADO por npm run configure (identity/brand.json) -->\n<resources>\n    <color name="notification_color">${brand.colors.primary}</color>\n</resources>\n`,
    ),
  );

  const manifestPath = join(ANDROID_DIR, "app", "src", "main", "AndroidManifest.xml");
  let manifest = readFileSync(manifestPath, "utf8");
  const block = `${PUSH_META_START}
        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_notify" />
        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/notification_color" />
        <meta-data android:name="firebase_analytics_collection_enabled" android:value="false" />
        <meta-data android:name="google_analytics_adid_collection_enabled" android:value="false" />
        ${PUSH_META_END}`;
  const existing = new RegExp(`${PUSH_META_START}[\\s\\S]*?${PUSH_META_END}`);
  manifest = existing.test(manifest)
    ? manifest.replace(existing, block)
    : manifest.replace(/(<application\b[^>]*>)/, `$1\n        ${block}`);
  written.push(writeGenerated(manifestPath, manifest));

  return written;
}
