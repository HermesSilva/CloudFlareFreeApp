import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS = join(import.meta.dirname, "..", "migrations");

/** Aplica todas as migrations em ordem (mesmo efeito de `wrangler d1 migrations apply`). */
export async function applyMigrations(db: D1Database): Promise<void> {
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    const statements = readFileSync(join(MIGRATIONS, file), "utf8")
      .replace(/--.*$/gm, "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const statement of statements) await db.prepare(statement).run();
  }
}

/** ExecutionContext mínimo que guarda as promessas de waitUntil para o teste aguardar. */
export function testContext(): ExecutionContext & { settle(): Promise<void> } {
  const pending: Promise<unknown>[] = [];
  return {
    waitUntil: (p: Promise<unknown>) => void pending.push(p),
    passThroughOnException: () => {},
    props: {},
    settle: async () => {
      await Promise.allSettled(pending);
    },
  } as unknown as ExecutionContext & { settle(): Promise<void> };
}
