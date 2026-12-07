import { Hono } from "hono";
import type { UserProfile } from "@app/contracts";
import type { AppEnv } from "../env";
import { requireAuth } from "../middleware/auth";
import { findActiveUser } from "../auth/repository";
import { notFound } from "../lib/errors";

export const meRoutes = new Hono<AppEnv>().use(requireAuth).get("/", async (c) => {
  const stored = await findActiveUser(c.env.DB, c.get("userId"));
  if (!stored) throw notFound("Usuário não encontrado.");
  const user: UserProfile = { ...stored, isOwner: c.get("isOwner") };
  return c.json(user);
});
