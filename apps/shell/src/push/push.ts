import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import type { DeviceRegistration } from "@app/contracts";
import { identity } from "../generated/identity";
import { isNative, platform } from "../platform";

/** Cliente autenticado (useSession().request) — recebido por parâmetro para evitar ciclo de imports. */
type AuthedRequest = <T>(
  path: string,
  schema: null,
  options?: { method?: "PUT" | "DELETE"; body?: unknown },
) => Promise<T>;

export type PushPermission = "granted" | "denied" | "prompt" | "unavailable";

/** Push só no app nativo e com Firebase configurado em identity/push.json. */
export const pushAvailable = isNative && identity.push.enabled;

let currentToken: string | null = null;

export async function pushPermission(): Promise<PushPermission> {
  if (!pushAvailable) return "unavailable";
  const { receive } = await FirebaseMessaging.checkPermissions();
  return receive === "granted" ? "granted" : receive === "denied" ? "denied" : "prompt";
}

async function sendToken(request: AuthedRequest, token: string): Promise<void> {
  const body: DeviceRegistration = { token, platform: platform === "ios" ? "ios" : "android" };
  await request("/devices", null, { method: "PUT", body });
  currentToken = token;
}

/**
 * Pede permissão (se ainda não decidida), obtém o token FCM e registra o aparelho na API.
 * Chamar só depois de explicar o benefício ao usuário (regra das lojas).
 */
export async function enablePush(request: AuthedRequest): Promise<PushPermission> {
  if (!pushAvailable) return "unavailable";
  let permission = await pushPermission();
  if (permission === "prompt") {
    const { receive } = await FirebaseMessaging.requestPermissions();
    permission = receive === "granted" ? "granted" : "denied";
  }
  if (permission !== "granted") return permission;

  const { token } = await FirebaseMessaging.getToken();
  await sendToken(request, token);
  return "granted";
}

/** Token renovado pelo FCM: reenviar à API. Retorna função para remover o listener. */
export function watchTokenRefresh(request: AuthedRequest): () => void {
  if (!pushAvailable) return () => {};
  const handle = FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
    void sendToken(request, token).catch(() => {});
  });
  return () => void handle.then((h) => h.remove());
}

/** Toque numa notificação de contato: abre a caixa de entrada. */
export function onContactNotificationTap(open: (contactId: string) => void): () => void {
  if (!pushAvailable) return () => {};
  const handle = FirebaseMessaging.addListener("notificationActionPerformed", ({ notification }) => {
    const data = notification.data as { type?: string; contactId?: string } | undefined;
    if (data?.type === "contact" && data.contactId) open(data.contactId);
  });
  return () => void handle.then((h) => h.remove());
}

/** No logout: o aparelho deixa de receber avisos desta conta. Melhor esforço. */
export async function disablePushForThisDevice(request: AuthedRequest): Promise<void> {
  if (!pushAvailable || !currentToken) return;
  const token = currentToken;
  currentToken = null;
  await request("/devices", null, { method: "DELETE", body: { token } }).catch(() => {});
}
