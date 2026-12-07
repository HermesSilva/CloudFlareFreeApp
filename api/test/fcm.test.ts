import { beforeEach, describe, expect, it } from "vitest";
import { decodeJwt } from "jose";
import { parseServiceAccount, resetFcmCache, sendPush } from "../src/lib/fcm";
import { contactPushMessage } from "../src/contact/notify";

async function serviceAccountJson(): Promise<string> {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  const der = new Uint8Array((await crypto.subtle.exportKey("pkcs8", pair.privateKey)) as ArrayBuffer);
  const pkcs8 = btoa(String.fromCharCode(...der));
  const pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
  return JSON.stringify({ client_email: "push@projeto.iam.gserviceaccount.com", private_key: pem, project_id: "projeto" });
}

describe("FCM", () => {
  beforeEach(() => resetFcmCache());

  it("rejeita conta de serviço ausente ou malformada", () => {
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount("{nao-e-json")).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ client_email: "x" }))).toBeNull();
  });

  it("assina o OAuth, envia, separa tokens mortos e reutiliza o access token", async () => {
    const account = parseServiceAccount(await serviceAccountJson())!;
    const calls: { url: string; body: string }[] = [];
    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = String(init?.body ?? "");
      calls.push({ url, body });
      if (url.includes("oauth2")) {
        const assertion = new URLSearchParams(body).get("assertion")!;
        const claims = decodeJwt(assertion);
        expect(claims).toMatchObject({ iss: "push@projeto.iam.gserviceaccount.com", aud: "https://oauth2.googleapis.com/token" });
        return Response.json({ access_token: "ya29.teste", expires_in: 3600 });
      }
      const token = JSON.parse(body).message.token as string;
      if (token === "morto") {
        return Response.json({ error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } }, { status: 404 });
      }
      if (token === "instavel") return new Response("erro", { status: 503 });
      return Response.json({ name: "projects/projeto/messages/1" });
    }) as typeof fetch;

    const message = contactPushMessage({ id: "c1", name: "Maria", interest: "Contratar modelo", message: "Olá, tudo bem?" });
    const first = await sendPush(account, "projeto", ["vivo", "morto", "instavel"], message, fakeFetch);
    expect(first).toEqual({ sent: 1, invalidTokens: ["morto"], failed: 1 });

    await sendPush(account, "projeto", ["vivo"], message, fakeFetch);
    expect(calls.filter((c) => c.url.includes("oauth2"))).toHaveLength(1);

    const sent = JSON.parse(calls.find((c) => c.url.includes("messages:send"))!.body).message;
    expect(sent.notification.title).toBe("Novo contato: Maria");
    expect(sent.data).toEqual({ type: "contact", contactId: "c1" });
  });

  it("resume mensagens longas no corpo do push", () => {
    const message = contactPushMessage({ id: "c2", name: "A".repeat(80), message: "x ".repeat(200) });
    expect(message.title.length).toBeLessThanOrEqual(55);
    expect(message.body.length).toBeLessThanOrEqual(140);
  });
});
