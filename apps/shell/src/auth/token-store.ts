import { KeychainAccess, SecureStorage } from "@aparajita/capacitor-secure-storage";
import { isNative } from "../platform";

/**
 * Guarda o refresh token.
 * - Nativo: Keychain (iOS, sem iCloud, só neste aparelho) / Keystore (Android).
 * - Web: somente em memória — nunca localStorage (regra de segurança do projeto).
 */
const KEY = "session.refresh_token";
let memoryToken: string | null = null;
let ready: Promise<void> | null = null;

function prepare(): Promise<void> {
  ready ??= (async () => {
    await SecureStorage.setSynchronize(false);
    await SecureStorage.setDefaultKeychainAccess(KeychainAccess.afterFirstUnlockThisDeviceOnly);
  })();
  return ready;
}

export async function readRefreshToken(): Promise<string | null> {
  if (!isNative) return memoryToken;
  await prepare();
  const value = await SecureStorage.get(KEY).catch(() => null);
  return typeof value === "string" ? value : null;
}

export async function saveRefreshToken(token: string): Promise<void> {
  if (!isNative) {
    memoryToken = token;
    return;
  }
  await prepare();
  await SecureStorage.set(KEY, token);
}

export async function clearRefreshToken(): Promise<void> {
  memoryToken = null;
  if (!isNative) return;
  await prepare();
  await SecureStorage.remove(KEY).catch(() => false);
}
