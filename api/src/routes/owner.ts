import { Hono } from "hono";
import {
  ContactStatus,
  ContactStatusUpdate,
  OwnerSettingsUpdate,
  type ContactPage,
  type OwnerSettings,
} from "@app/contracts";
import type { AppEnv } from "../env";
import { readJson } from "../lib/validate";
import { AppError, badRequest, notFound } from "../lib/errors";
import { requireAuth, requireOwner } from "../middleware/auth";
import {
  decodeCursor,
  findContactVersion,
  getOwnerSettings,
  listContacts,
  setOwnerPhone,
  updateContactStatus,
} from "../contact/repository";

const PAGE_SIZE = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Área do dono: caixa de entrada de contatos e configurações (telefone). */
export const ownerRoutes = new Hono<AppEnv>()
  .use(requireAuth, requireOwner)

  .get("/contacts", async (c) => {
    const statusParam = c.req.query("status");
    const status = statusParam ? ContactStatus.safeParse(statusParam) : null;
    if (status && !status.success) throw badRequest("Status inválido.");
    const cursorParam = c.req.query("cursor");
    const cursor = decodeCursor(cursorParam);
    if (cursorParam && !cursor) throw badRequest("Cursor inválido.");

    const page = await listContacts(c.env.DB, { status: status?.data, cursor, limit: PAGE_SIZE });
    return c.json(page satisfies ContactPage);
  })

  .patch("/contacts/:id", async (c) => {
    const id = c.req.param("id");
    if (!UUID.test(id)) throw notFound("Contato não encontrado.");
    const body = await readJson(c, ContactStatusUpdate);
    const updated = await updateContactStatus(c.env.DB, id, body.status, body.version, c.get("userId"));
    if (updated) return c.json(updated);

    const current = await findContactVersion(c.env.DB, id);
    if (current === null) throw notFound("Contato não encontrado.");
    throw new AppError(409, "conflict", "Este contato foi alterado em outro aparelho. Atualize a lista.");
  })

  .get("/settings", async (c) => {
    const settings = await getOwnerSettings(c.env.DB, c.env.OWNER_PHONE);
    return c.json(settings satisfies OwnerSettings);
  })

  .put("/settings", async (c) => {
    const body = await readJson(c, OwnerSettingsUpdate);
    await setOwnerPhone(c.env.DB, body.phone, c.get("userId"));
    return c.json((await getOwnerSettings(c.env.DB, c.env.OWNER_PHONE)) satisfies OwnerSettings);
  });
