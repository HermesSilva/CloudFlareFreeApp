import { Hono } from "hono";
import { ContactRequest, type ContactCreated } from "@app/contracts";
import type { AppEnv } from "../env";
import { readJson } from "../lib/validate";
import { AppError } from "../lib/errors";
import { sha256Base64url } from "../lib/crypto";
import { verifyTurnstile } from "../lib/turnstile";
import { optionalClaims } from "../middleware/auth";
import { insertContact } from "../contact/repository";
import { notifyOwners } from "../contact/notify";

/** IDs falsos para o robô que preenche o campo isca: parece sucesso, nada é gravado. */
const DECOY_ID = "00000000-0000-7000-8000-000000000000";

/**
 * POST /api/v1/contact — público (site no PC, no celular e app).
 * Camadas anti-spam: campo isca, Turnstile (se configurado), limite por IP/hora no próprio INSERT.
 */
export const contactRoutes = new Hono<AppEnv>().post("/", async (c) => {
  const body = await readJson(c, ContactRequest);

  if (body.website) return c.json({ id: DECOY_ID } satisfies ContactCreated, 201);

  const ip = c.req.header("CF-Connecting-IP") ?? null;
  if (c.env.TURNSTILE_SECRET_KEY) {
    const human = await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, body.turnstileToken, ip);
    if (!human) throw new AppError(400, "bad_request", "Verificação anti-robô falhou. Recarregue a página e tente novamente.");
  }

  // IP nunca é gravado puro: hash com sal secreto (LGPD), só para limitar abuso.
  const ipHash = await sha256Base64url(`${ip ?? "unknown"}|${c.env.JWT_SECRET}`);
  const claims = await optionalClaims(c);
  const cf = (c.req.raw as Request & { cf?: { country?: string } }).cf;

  const id = await insertContact(
    c.env.DB,
    {
      ...body,
      country: typeof cf?.country === "string" && cf.country.length === 2 ? cf.country : null,
      userId: claims?.userId ?? null,
      ipHash,
      userAgent: c.req.header("User-Agent")?.slice(0, 300) ?? null,
    },
    Number(c.env.CONTACT_MAX_PER_HOUR) || 5,
  );
  if (!id) throw new AppError(429, "rate_limited", "Muitos envios em pouco tempo. Tente novamente mais tarde.");

  c.executionCtx.waitUntil(
    notifyOwners(c.env, { id, name: body.name, interest: body.interest, subject: body.subject, message: body.message }),
  );
  return c.json({ id } satisfies ContactCreated, 201);
});
