import type { Env } from "../env";
import { parseServiceAccount, sendPush, type PushMessage } from "../lib/fcm";
import { markNotified, ownerDeviceTokens, removeTokens } from "./repository";

export interface ContactSummary {
  id: string;
  name: string;
  interest?: string;
  subject?: string;
  message: string;
}

function preview(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function contactPushMessage(contact: ContactSummary): PushMessage {
  const topic = contact.interest ?? contact.subject;
  return {
    title: `Novo contato: ${preview(contact.name, 40)}`,
    body: preview(topic ? `${topic} — ${contact.message}` : contact.message, 140),
    data: { type: "contact", contactId: contact.id },
  };
}

/**
 * Avisa os donos por push. Roda em segundo plano (ctx.waitUntil): nunca falha o envio do contato.
 * Sem FCM configurado o contato fica só no banco (o dono vê na caixa de entrada do app).
 */
export async function notifyOwners(env: Env, contact: ContactSummary): Promise<void> {
  const account = parseServiceAccount(env.FCM_SERVICE_ACCOUNT);
  const projectId = env.FIREBASE_PROJECT_ID || account?.project_id;
  if (!account || !projectId) {
    console.log(JSON.stringify({ event: "contact.push.skipped", contactId: contact.id, reason: "fcm-not-configured" }));
    return;
  }
  try {
    const tokens = await ownerDeviceTokens(env.DB);
    const result = await sendPush(account, projectId, tokens, contactPushMessage(contact));
    await removeTokens(env.DB, result.invalidTokens);
    if (result.sent > 0) await markNotified(env.DB, contact.id);
    console.log(
      JSON.stringify({
        event: "contact.push",
        contactId: contact.id,
        devices: tokens.length,
        sent: result.sent,
        removed: result.invalidTokens.length,
        failed: result.failed,
      }),
    );
  } catch (error) {
    console.error(JSON.stringify({ event: "contact.push.error", contactId: contact.id, error: String(error) }));
  }
}
