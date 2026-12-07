#!/usr/bin/env node
// Detecta se este repositório é um fork/cópia do template que ainda não recebeu identidade própria.
//
// Uso:
//   node scripts/identity/detect.mjs          → relatório legível
//   node scripts/identity/detect.mjs --json   → estado em JSON
//   node scripts/identity/detect.mjs --hook   → saída para o hook SessionStart do Claude Code
//                                                (silencioso quando nada precisa ser feito)
//
// Regra: precisa de setup quando identity/template.json está em mode "template" E o remoto
// `origin` não é o repositório do template (fork, "Use this template", clone renomeado ou sem remoto).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");

/** "https://github.com/Dono/Repo.git" | "git@github.com:Dono/Repo.git" → "dono/repo". */
export function normalizeRepo(url) {
  const match = /github\.com[:/]+([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i.exec(url ?? "");
  return match ? `${match[1]}/${match[2]}`.toLowerCase() : null;
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function originUrl() {
  try {
    return execFileSync("git", ["-C", ROOT, "remote", "get-url", "origin"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
}

/** Campos da identidade atual que ainda carregam valores do template. */
function leftovers(templateIdentity) {
  const app = readJson(join(ROOT, "identity", "app.json"));
  const cloudflare = readJson(join(ROOT, "identity", "cloudflare.json"));
  const current = {
    name: app.name,
    appId: app.appId,
    slug: app.slug,
    urlScheme: app.urlScheme,
    workerName: cloudflare.workerName,
    d1Name: cloudflare.d1?.name,
  };
  return Object.keys(templateIdentity).filter((key) => current[key] === templateIdentity[key]);
}

export function detect() {
  const marker = readJson(join(ROOT, "identity", "template.json"));
  const url = originUrl();
  const origin = normalizeRepo(url);
  const templateRepo = marker.templateRepository.toLowerCase();
  const isTemplateRepo = origin === templateRepo;
  const pending = marker.mode === "template" ? leftovers(marker.templateIdentity) : [];

  return {
    mode: marker.mode,
    templateRepository: marker.templateRepository,
    origin: url,
    isTemplateRepo,
    templateValuesInUse: pending,
    needsSetup: marker.mode === "template" && !isTemplateRepo,
  };
}

function hookOutput(state) {
  if (!state.needsSetup) return null;
  const where = state.origin ? `remoto "${state.origin}"` : "sem remoto `origin`";
  const context =
    `ATENÇÃO — repositório derivado do template ${state.templateRepository} (${where}) ainda com a ` +
    `identidade do template (campos com valores do template: ${state.templateValuesInUse.join(", ") || "nenhum, mas mode=template"}). ` +
    "Antes de qualquer outra tarefa, carregue a skill `identidade-producao` e conduza o processo de " +
    "identidade e produção: faça as perguntas NO TIMELINE (nunca via AskUserQuestion), aplique as respostas " +
    "em identity/ e só então siga com o pedido do usuário. Se o usuário disser que este repositório é o " +
    "próprio template, apenas registre isso e não pergunte de novo.";
  return {
    systemMessage: "Repositório derivado do template detectado — o Claude vai conduzir a configuração de identidade.",
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: context },
  };
}

function main() {
  const args = process.argv.slice(2);
  let state;
  try {
    state = detect();
  } catch (error) {
    // Nunca quebrar o início da sessão por causa da detecção.
    if (args.includes("--hook")) return;
    throw error;
  }

  if (args.includes("--require-production")) {
    if (state.mode !== "production") {
      console.error(
        "Publicação bloqueada: este é o repositório template (identity/template.json › mode = template).\n" +
          "Publique a partir de um fork promovido a produção (skill identidade-producao).",
      );
      process.exit(1);
    }
    return;
  }

  if (args.includes("--hook")) {
    const output = hookOutput(state);
    if (output) process.stdout.write(JSON.stringify(output));
    return;
  }
  if (args.includes("--json")) {
    process.stdout.write(JSON.stringify(state, null, 2) + "\n");
    return;
  }
  console.log(`Modo: ${state.mode}`);
  console.log(`Template: ${state.templateRepository}`);
  console.log(`Remoto origin: ${state.origin ?? "(nenhum)"}`);
  console.log(`É o repositório do template: ${state.isTemplateRepo ? "sim" : "não"}`);
  console.log(`Valores do template ainda em uso: ${state.templateValuesInUse.join(", ") || "nenhum"}`);
  console.log(state.needsSetup ? "→ Precisa de setup: use a skill identidade-producao." : "→ Nada a fazer.");
}

if (process.argv[1] && import.meta.filename === (await import("node:path")).resolve(process.argv[1])) main();
