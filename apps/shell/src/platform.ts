import { Capacitor } from "@capacitor/core";
import { identity } from "./generated/identity";

export type Platform = "ios" | "android" | "web";

export const platform = Capacitor.getPlatform() as Platform;
export const isNative = platform !== "web";

/** No app nativo a API é absoluta; na web, mesma origem (o Worker serve telas e API). */
export const apiBaseUrl = isNative ? identity.apiBaseUrl : "";

export type LoginProvider = "google" | "apple";

/** Provedores disponíveis nesta plataforma, conforme identity/auth.json. */
export function availableProviders(): LoginProvider[] {
  const { google, apple } = identity.auth;
  const providers: LoginProvider[] = [];
  if (platform === "ios" && apple.enabled) providers.push("apple");
  if (google.enabled) {
    const configured = platform === "ios" ? google.iosClientId : google.webClientId;
    if (configured) providers.push("google");
  }
  return providers;
}
