export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  // Segredos (wrangler secret / .dev.vars)
  JWT_SECRET: string;
  FCM_SERVICE_ACCOUNT?: string;
  TURNSTILE_SECRET_KEY?: string;
  // Variáveis geradas de identity/ (npm run configure)
  APP_SLUG: string;
  ALLOWED_ORIGINS: string;
  GOOGLE_CLIENT_IDS: string;
  APPLE_AUDIENCES: string;
  ACCESS_TOKEN_TTL_SECONDS: string;
  REFRESH_TOKEN_TTL_DAYS: string;
  OWNER_EMAILS: string;
  OWNER_PHONE: string;
  FIREBASE_PROJECT_ID: string;
  CONTACT_MAX_PER_HOUR: string;
}

export interface AppVariables {
  requestId: string;
  userId: string;
  isOwner: boolean;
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

/** Dono = e-mail do usuário listado em identity/owner.json (comparação sem maiúsculas). */
export function isOwnerEmail(env: Env, email: string | null): boolean {
  if (!email) return false;
  return csv(env.OWNER_EMAILS)
    .map((e) => e.toLowerCase())
    .includes(email.toLowerCase());
}
