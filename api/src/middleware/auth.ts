import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { tokenConfig, type AppEnv } from "../env";
import { AppError, unauthorized } from "../lib/errors";
import { verifyAccessToken, type AccessClaims } from "../auth/access-token";

function bearer(c: Context<AppEnv>): string | null {
  const header = c.req.header("Authorization") ?? "";
  return /^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? null;
}

/** Exige `Authorization: Bearer <access token>` válido e expõe `userId`/`isOwner` no contexto. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const token = bearer(c);
  if (!token) throw unauthorized();
  const claims = await verifyAccessToken(token, tokenConfig(c.env));
  c.set("userId", claims.userId);
  c.set("isOwner", claims.isOwner);
  await next();
});

/** Exige papel de dono (usar depois de requireAuth). */
export const requireOwner = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get("isOwner")) throw new AppError(403, "forbidden", "Acesso restrito ao dono do app.");
  await next();
});

/** Autenticação opcional: identifica o usuário se houver token válido, sem exigir. */
export async function optionalClaims(c: Context<AppEnv>): Promise<AccessClaims | null> {
  const token = bearer(c);
  if (!token) return null;
  try {
    return await verifyAccessToken(token, tokenConfig(c.env));
  } catch {
    return null;
  }
}
