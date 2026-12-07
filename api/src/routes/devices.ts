import { Hono } from "hono";
import { DeviceRegistration, DeviceRemoval } from "@app/contracts";
import type { AppEnv } from "../env";
import { readJson } from "../lib/validate";
import { requireAuth } from "../middleware/auth";
import { removeDevice, upsertDevice } from "../contact/repository";

/** Registro do token FCM do aparelho do usuário logado (o dono recebe os avisos de contato). */
export const deviceRoutes = new Hono<AppEnv>()
  .use(requireAuth)

  .put("/", async (c) => {
    const body = await readJson(c, DeviceRegistration);
    await upsertDevice(c.env.DB, { userId: c.get("userId"), isOwner: c.get("isOwner"), ...body });
    return c.body(null, 204);
  })

  .delete("/", async (c) => {
    const body = await readJson(c, DeviceRemoval);
    await removeDevice(c.env.DB, c.get("userId"), body.token);
    return c.body(null, 204);
  });
