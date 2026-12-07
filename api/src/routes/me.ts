import { Hono } from "hono";
import type { AppEnv } from "../env";
import { requireAuth } from "../middleware/auth";
import { findActiveUser } from "../auth/repository";
import { notFound } from "../lib/errors";

export const meRoutes = new Hono<AppEnv>().use(requireAuth).get("/", async (c) => {
  const user = await findActiveUser(c.env.DB, c.get("userId"));
  if (!user) throw notFound("Usuário não encontrado.");
  return c.json(user);
});
