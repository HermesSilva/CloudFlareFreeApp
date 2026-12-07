import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { requestId } from "hono/request-id";
import type { ErrorResponse } from "@app/contracts";
import { csv, type AppEnv } from "./env";
import { AppError } from "./lib/errors";
import { authRoutes } from "./routes/auth";
import { meRoutes } from "./routes/me";
import { contactRoutes } from "./routes/contact";
import { ownerRoutes } from "./routes/owner";
import { deviceRoutes } from "./routes/devices";

const api = new Hono<AppEnv>()
  .use(requestId())
  .use(
    secureHeaders({
      strictTransportSecurity: "max-age=63072000; includeSubDomains",
      referrerPolicy: "no-referrer",
      xFrameOptions: "DENY",
    }),
  )
  .use(
    cors({
      // Somente origens configuradas (WebView iOS/Android e site web).
      origin: (origin, c) => (csv(c.env.ALLOWED_ORIGINS).includes(origin) ? origin : null),
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Authorization", "Content-Type", "Idempotency-Key", "x-d1-bookmark"],
      exposeHeaders: ["x-request-id", "x-d1-bookmark"],
      maxAge: 600,
    }),
  )
  .use(async (c, next) => {
    await next();
    // Respostas da API nunca devem ser armazenadas por caches intermediários.
    if (!c.res.headers.has("Cache-Control")) c.res.headers.set("Cache-Control", "no-store");
  })
  .get("/health", (c) => c.json({ status: "ok" }))
  .route("/auth", authRoutes)
  .route("/me", meRoutes)
  .route("/contact", contactRoutes)
  .route("/owner", ownerRoutes)
  .route("/devices", deviceRoutes);

const app = new Hono<AppEnv>()
  .route("/api/v1", api)
  .notFound((c) => {
    const body: ErrorResponse = {
      error: { code: "not_found", message: "Rota não encontrada.", requestId: c.get("requestId") },
    };
    return c.json(body, 404);
  })
  .onError((error, c) => {
    const requestIdValue = c.get("requestId");
    if (error instanceof AppError) {
      const body: ErrorResponse = { error: { code: error.code, message: error.message, requestId: requestIdValue } };
      return c.json(body, error.status);
    }
    // Detalhe só no log (sem dados pessoais); cliente recebe mensagem genérica.
    console.error(JSON.stringify({ requestId: requestIdValue, path: c.req.path, error: String(error) }));
    const limitHit = /limit|quota|exceeded/i.test(String(error));
    const body: ErrorResponse = {
      error: {
        code: limitHit ? "limit_exceeded" : "internal",
        message: limitHit
          ? "O serviço atingiu o limite diário. Tente novamente mais tarde."
          : "Erro inesperado. Tente novamente.",
        requestId: requestIdValue,
      },
    };
    return c.json(body, limitHit ? 503 : 500);
  });

export default app;
