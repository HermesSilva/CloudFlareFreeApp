import type { Context } from "hono";
import type { z } from "zod";
import { badRequest } from "./errors";

const MAX_JSON_BYTES = 16 * 1024;

/** Lê e valida o corpo JSON com um schema Zod; rejeita corpo grande ou malformado. */
export async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const length = Number(c.req.header("Content-Length") ?? "0");
  if (length > MAX_JSON_BYTES) throw badRequest("Corpo da requisição grande demais.");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw badRequest("JSON inválido.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw badRequest("Dados inválidos.");
  return parsed.data;
}
