import { createRemoteJWKSet, errors as joseErrors, jwtVerify, type JWTPayload } from "jose";
import type { AuthProvider } from "@app/contracts";
import { invalidToken } from "../lib/errors";
import { sha256Hex, timingSafeEqual } from "../lib/crypto";

/** Identidade normalizada extraída do ID token do provedor. */
export interface VerifiedIdentity {
  provider: AuthProvider;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

// JWKS em memória do isolate (jose faz cache e respeita rotação de chaves).
const googleJwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const appleJwks = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

const CLOCK_TOLERANCE_SECONDS = 30;

async function verify(
  token: string,
  jwks: ReturnType<typeof createRemoteJWKSet>,
  issuer: string | string[],
  audience: string[],
): Promise<JWTPayload> {
  if (audience.length === 0) {
    // Configuração ausente: falha fechada, nunca aceita qualquer `aud`.
    throw invalidToken("Provedor de login não configurado.");
  }
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer,
      audience,
      algorithms: ["RS256"],
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      requiredClaims: ["sub", "exp", "iat"],
    });
    return payload;
  } catch (error) {
    if (error instanceof joseErrors.JOSEError) throw invalidToken();
    throw error;
  }
}

function stringClaim(payload: JWTPayload, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Google envia email_verified como boolean; a Apple às vezes como string "true". */
function booleanClaim(payload: JWTPayload, key: string): boolean {
  const value = payload[key];
  return value === true || value === "true";
}

export async function verifyGoogleIdToken(
  idToken: string,
  clientIds: string[],
): Promise<VerifiedIdentity> {
  const payload = await verify(
    idToken,
    googleJwks,
    ["https://accounts.google.com", "accounts.google.com"],
    clientIds,
  );
  const emailVerified = booleanClaim(payload, "email_verified");
  return {
    provider: "google",
    subject: payload.sub!,
    email: emailVerified ? stringClaim(payload, "email") : null,
    emailVerified,
    name: stringClaim(payload, "name"),
    avatarUrl: stringClaim(payload, "picture"),
  };
}

export async function verifyAppleIdToken(
  idToken: string,
  audiences: string[],
  rawNonce: string,
  displayName: string | null,
): Promise<VerifiedIdentity> {
  const payload = await verify(idToken, appleJwks, "https://appleid.apple.com", audiences);

  // O app envia SHA-256(hex) do nonce à Apple; aqui conferimos contra o nonce puro.
  const expectedNonce = await sha256Hex(rawNonce);
  const tokenNonce = stringClaim(payload, "nonce");
  if (!tokenNonce || !timingSafeEqual(tokenNonce, expectedNonce)) {
    throw invalidToken("Nonce inválido.");
  }

  const emailVerified = booleanClaim(payload, "email_verified");
  return {
    provider: "apple",
    subject: payload.sub!,
    email: stringClaim(payload, "email"),
    emailVerified,
    // A Apple não coloca nome no token; vem do app apenas no primeiro login.
    name: displayName,
    avatarUrl: null,
  };
}
