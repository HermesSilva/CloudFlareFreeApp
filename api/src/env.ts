export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET: string;
  APP_SLUG: string;
  ALLOWED_ORIGINS: string;
  GOOGLE_CLIENT_IDS: string;
  APPLE_AUDIENCES: string;
  ACCESS_TOKEN_TTL_SECONDS: string;
  REFRESH_TOKEN_TTL_DAYS: string;
}

export interface AppVariables {
  requestId: string;
  userId: string;
}

export type AppEnv = { Bindings: Env; Variables: AppVariables };

export const tokenConfig = (env: Env) => ({ secret: env.JWT_SECRET, appSlug: env.APP_SLUG });

/** Lista separada por vírgula → array sem vazios. */
export function csv(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}
