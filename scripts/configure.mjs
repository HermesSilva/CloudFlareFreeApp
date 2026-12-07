#!/usr/bin/env node
// Aplica a identidade do app (identity/*.json + identity/assets) a todo o repositório.
//
// Uso:
//   node scripts/configure.mjs                 → arquivos gerados (wrangler, shell, imagens base)
//   node scripts/configure.mjs --native        → + ajusta android/ e ios/ existentes
//   node scripts/configure.mjs --build-number 42
//   node scripts/configure.mjs --check         → só valida, não grava nada
import { identityWarnings, loadIdentity } from "./identity/load.mjs";
import { writeWranglerConfig } from "./identity/targets/wrangler.mjs";
import {
  writeCapacitorConfig,
  writeShellBrandCss,
  writeShellIdentity,
  writeShellPublicAssets,
} from "./identity/targets/shell.mjs";
import { renderAssets } from "./identity/targets/assets.mjs";
import { patchAndroid, patchAndroidPush } from "./identity/targets/android.mjs";
import { patchIos } from "./identity/targets/ios.mjs";

function parseArgs(argv) {
  const args = { native: false, check: false, buildNumber: Number(process.env.BUILD_NUMBER ?? 1) };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--native") args.native = true;
    else if (arg === "--check") args.check = true;
    else if (arg === "--build-number") args.buildNumber = Number(argv[++i]);
    else throw new Error(`Argumento desconhecido: ${arg}`);
  }
  if (!Number.isInteger(args.buildNumber) || args.buildNumber < 1) {
    throw new Error("--build-number deve ser inteiro positivo.");
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const identity = loadIdentity();
  const warnings = identityWarnings(identity);

  console.log(`Identidade: ${identity.app.name} (${identity.app.appId}) v${identity.app.version}`);
  for (const warning of warnings) console.warn(`  aviso: ${warning}`);
  if (args.check) return;

  const written = [
    writeWranglerConfig(identity),
    writeShellIdentity(identity),
    writeCapacitorConfig(identity),
    writeShellBrandCss(identity),
    ...writeShellPublicAssets(identity),
    ...(await renderAssets(identity)),
  ];
  if (args.native) {
    written.push(...patchAndroid(identity, args), ...(await patchAndroidPush(identity)), ...patchIos(identity, args));
  }
  console.log(`  ${written.length} arquivos gerados/conferidos.`);
}

main().catch((error) => {
  console.error(`\nconfigure: ${error.message}`);
  process.exit(1);
});
