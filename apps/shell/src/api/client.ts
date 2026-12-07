import { ErrorResponse, type ErrorCode } from "@app/contracts";
import type { z } from "zod";
import { apiBaseUrl } from "../platform";

const TIMEOUT_MS = 15_000;

export type ApiErrorCode = ErrorCode | "network";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  accessToken?: string;
  signal?: AbortSignal;
}

/** Requisição JSON à API com timeout, erro padronizado e validação opcional da resposta. */
export async function apiRequest<T>(path: string, schema: z.ZodType<T> | null, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.accessToken) headers.Authorization = `Bearer ${options.accessToken}`;

  const signals = [AbortSignal.timeout(TIMEOUT_MS), ...(options.signal ? [options.signal] : [])];

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.any(signals),
      credentials: "omit",
    });
  } catch {
    throw new ApiError(0, "network", "Falha de rede.");
  }

  if (!response.ok) {
    const parsed = ErrorResponse.safeParse(await response.json().catch(() => null));
    if (parsed.success) {
      const { code, message, requestId } = parsed.data.error;
      throw new ApiError(response.status, code, message, requestId);
    }
    throw new ApiError(response.status, "internal", `HTTP ${response.status}`);
  }

  if (response.status === 204 || schema === null) return undefined as T;
  const data: unknown = await response.json();
  const result = schema.safeParse(data);
  if (!result.success) throw new ApiError(response.status, "internal", "Resposta inesperada da API.");
  return result.data;
}
