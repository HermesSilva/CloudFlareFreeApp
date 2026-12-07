import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { ROOT } from "./load.mjs";

/** Grava só se o conteúdo mudou (evita rebuilds e diffs desnecessários). Retorna o caminho relativo. */
export function writeGenerated(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  const current = existsSync(path) ? readFileSync(path) : null;
  const next = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  if (!current || !current.equals(next)) writeFileSync(path, next);
  return relative(ROOT, path).replaceAll("\\", "/");
}
