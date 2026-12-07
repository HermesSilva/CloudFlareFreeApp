import { createMiddleware } from "hono/factory";
import { tokenConfig, type AppEnv } from "../env";
import { unauthorized } from "../lib/errors";
import { verifyAccessToken } from "../auth/access-token";

/** Exige `Authorization: Bearer <access token>` válido e expõe `userId` no contexto. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match?.[1]) throw unauthorized();
  c.set("userId", await verifyAccessToken(match[1], tokenConfig(c.env)));
  await next();
});
