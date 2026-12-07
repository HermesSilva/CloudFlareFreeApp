import type { ErrorCode } from "@app/contracts";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const unauthorized = (message = "Autenticação necessária.") =>
  new AppError(401, "unauthorized", message);

export const invalidToken = (message = "Token inválido.") =>
  new AppError(401, "invalid_token", message);

export const sessionExpired = () =>
  new AppError(401, "session_expired", "Sessão expirada. Entre novamente.");

export const badRequest = (message = "Requisição inválida.") =>
  new AppError(400, "bad_request", message);

export const notFound = (message = "Não encontrado.") => new AppError(404, "not_found", message);
