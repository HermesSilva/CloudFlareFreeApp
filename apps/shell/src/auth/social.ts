import { SocialLogin } from "@capgo/capacitor-social-login";
import type { AppleLoginRequest, GoogleLoginRequest } from "@app/contracts";
import { identity } from "../generated/identity";
import { platform } from "../platform";

export class LoginCancelledError extends Error {
  constructor() {
    super("Login cancelado pelo usuário.");
    this.name = "LoginCancelledError";
  }
}

let initialization: Promise<void> | null = null;

function initialize(): Promise<void> {
  initialization ??= SocialLogin.initialize({
    ...(identity.auth.google.enabled && {
      google: {
        webClientId: identity.auth.google.webClientId || undefined,
        iOSClientId: identity.auth.google.iosClientId || undefined,
        mode: "online",
      },
    }),
    // iOS usa o Bundle ID; redirectUrl vazio evita fluxo web.
    ...(identity.auth.apple.enabled && platform === "ios" && { apple: { redirectUrl: "" } }),
  }).catch((error: unknown) => {
    initialization = null; // permite nova tentativa
    throw error;
  });
  return initialization;
}

function isCancellation(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const message = error instanceof Error ? error.message : String(error);
  return code === "USER_CANCELLED" || /cancel/i.test(message);
}

async function run<T>(action: () => Promise<T>): Promise<T> {
  await initialize();
  try {
    return await action();
  } catch (error) {
    if (isCancellation(error)) throw new LoginCancelledError();
    throw error;
  }
}

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signInWithGoogle(): Promise<GoogleLoginRequest> {
  const { result } = await run(() => SocialLogin.login({ provider: "google", options: {} }));
  if (result.responseType !== "online" || !result.idToken) throw new Error("Google não retornou ID token.");
  return { idToken: result.idToken };
}

export async function signInWithApple(): Promise<AppleLoginRequest> {
  // Nonce: a Apple recebe o hash; a API confere contra o valor puro (anti-replay).
  const rawNonce = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const nonce = await sha256Hex(rawNonce);
  const { result } = await run(() =>
    SocialLogin.login({ provider: "apple", options: { scopes: ["name", "email"], nonce } }),
  );
  if (!result.idToken) throw new Error("Apple não retornou ID token.");
  return {
    idToken: result.idToken,
    rawNonce,
    givenName: result.profile.givenName ?? undefined,
    familyName: result.profile.familyName ?? undefined,
  };
}

/** Encerra também a sessão no provedor (melhor esforço; não bloqueia o logout do app). */
export async function signOutProviders(): Promise<void> {
  if (!initialization) return;
  await Promise.allSettled([
    identity.auth.google.enabled ? SocialLogin.logout({ provider: "google" }) : Promise.resolve(),
  ]);
}
