#!/usr/bin/env node
// Gera/atualiza os projetos nativos a partir da identidade. As pastas android/ e ios/ são
// artefatos: nunca editadas à mão e fora do git — toda customização vive em scripts/identity.
//
// Uso:
//   node scripts/native.mjs android            → cria (se faltar) e sincroniza o Android
//   node scripts/native.mjs ios                → idem iOS (build exige macOS)
//   node scripts/native.mjs android --reset    → apaga e recria (após trocar appId)
//   node scripts/native.mjs android --build-number 42
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { loadIdentity, ROOT } from "./identity/load.mjs";

const SHELL = join(ROOT, "apps", "shell");
const PLATFORMS = ["android", "ios"];

function run(command, args, cwd = ROOT) {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) throw new Error(`Falhou: ${command} ${args.join(" ")}`);
}

function parseArgs(argv) {
  const args = { platforms: [], reset: false, buildNumber: process.env.BUILD_NUMBER ?? "1" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (PLATFORMS.includes(arg)) args.platforms.push(arg);
    else if (arg === "--reset") args.reset = true;
    else if (arg === "--build-number") args.buildNumber = argv[++i];
    else throw new Error(`Argumento desconhecido: ${arg}`);
  }
  if (args.platforms.length === 0) throw new Error("Informe a plataforma: android e/ou ios.");
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const { brand } = loadIdentity();

  run("node", ["scripts/configure.mjs", "--build-number", args.buildNumber]);
  run("npm", ["-w", "apps/shell", "run", "build"]);

  for (const platform of args.platforms) {
    const dir = join(SHELL, platform);
    if (args.reset && existsSync(dir)) {
      console.log(`\nRemovendo ${platform}/ para regenerar…`);
      rmSync(dir, { recursive: true, force: true });
    }
    if (!existsSync(dir)) run("npx", ["cap", "add", platform], SHELL);
    run("npx", ["cap", "sync", platform], SHELL);
    run(
      "npx",
      [
        "capacitor-assets",
        "generate",
        `--${platform}`,
        "--assetPath",
        "../../identity/assets/generated",
        "--iconBackgroundColor",
        brand.colors.primary,
        "--iconBackgroundColorDark",
        brand.colors.primary,
        "--splashBackgroundColor",
        brand.splashBackground.light,
        "--splashBackgroundColorDark",
        brand.splashBackground.dark,
      ],
      SHELL,
    );
  }

  // Ajustes finais de identidade, segurança e versão nos projetos nativos.
  run("node", ["scripts/configure.mjs", "--native", "--build-number", args.buildNumber]);
  console.log("\nProjetos nativos prontos.");
}

try {
  main();
} catch (error) {
  console.error(`\nnative: ${error.message}`);
  process.exit(1);
}
