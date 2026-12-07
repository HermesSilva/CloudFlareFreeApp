// Envio de push pelo Firebase Cloud Messaging (API HTTP v1), sem SDK: OAuth via conta de serviço.
import { importPKCS8, SignJWT } from "jose";
import { z } from "zod";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/firebase.messaging";

const ServiceAccount = z.object({
  client_email: z.email(),
  private_key: z.string().includes("PRIVATE KEY"),
  project_id: z.string().min(1).optional(),
});
type ServiceAccount = z.infer<typeof ServiceAccount>;

export interface PushMessage {
  title: string;
  body: string;
  /** Dados para o app abrir a tela certa ao tocar na notificação (valores string). */
  data?: Record<string, string>;
}

export interface PushResult {
  sent: number;
  /** Tokens rejeitados pelo FCM (app desinstalado, token expirado): devem ser removidos. */
  invalidTokens: string[];
  failed: number;
}

type FetchLike = typeof fetch;

/** Cache do access token OAuth no isolate (evita assinar RSA a cada envio). */
let cachedToken: { value: string; expiresAt: number; account: string } | null = null;

export function parseServiceAccount(json: string | undefined): ServiceAccount | null {
  if (!json) return null;
  try {
    const parsed = ServiceAccount.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function accessToken(account: ServiceAccount, fetchFn: FetchLike, now = Date.now()): Promise<string> {
  if (cachedToken && cachedToken.account === account.client_email && cachedToken.expiresAt - 60_000 > now) {
    return cachedToken.value;
  }
  const key = await importPKCS8(account.private_key, "RS256");
  const issuedAt = Math.floor(now / 1000);
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(account.client_email)
    .setAudience(TOKEN_URL)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + 3600)
    .sign(key);

  const response = await fetchFn(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw new Error(`FCM OAuth falhou: HTTP ${response.status}`);
  const data = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("FCM OAuth sem access_token.");
  cachedToken = {
    value: data.access_token,
    expiresAt: now + (data.expires_in ?? 3600) * 1000,
    account: account.client_email,
  };
  return data.access_token;
}

/** Erros do FCM que indicam token morto (remover do banco). */
function isDeadToken(status: number, body: unknown): boolean {
  if (status === 404) return true;
  const details = (body as { error?: { status?: string; details?: { errorCode?: string }[] } })?.error;
  const code = details?.details?.find((d) => d.errorCode)?.errorCode;
  return code === "UNREGISTERED" || (status === 400 && code === "INVALID_ARGUMENT");
}

export async function sendPush(
  account: ServiceAccount,
  projectId: string,
  tokens: string[],
  message: PushMessage,
  fetchFn: FetchLike = fetch,
): Promise<PushResult> {
  const result: PushResult = { sent: 0, invalidTokens: [], failed: 0 };
  if (tokens.length === 0) return result;

  const bearer = await accessToken(account, fetchFn);
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`;

  const outcomes = await Promise.all(
    tokens.map(async (token) => {
      const response = await fetchFn(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          message: {
            token,
            notification: { title: message.title, body: message.body },
            data: message.data ?? {},
            android: { priority: "HIGH", notification: { sound: "default" } },
            apns: { payload: { aps: { sound: "default" } } },
          },
        }),
      });
      if (response.ok) return { token, ok: true, dead: false };
      const body = await response.json().catch(() => null);
      return { token, ok: false, dead: isDeadToken(response.status, body) };
    }),
  );

  for (const outcome of outcomes) {
    if (outcome.ok) result.sent += 1;
    else if (outcome.dead) result.invalidTokens.push(outcome.token);
    else result.failed += 1;
  }
  return result;
}

/** Só para testes. */
export function resetFcmCache(): void {
  cachedToken = null;
}
