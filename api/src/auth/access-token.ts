import { errors as joseErrors, jwtVerify, SignJWT } from "jose";
import { invalidToken, sessionExpired } from "../lib/errors";

const MIN_SECRET_LENGTH = 32;

/** Emissor/audiência derivados do slug do app (identity/app.json) — tokens de um app não valem em outro. */
export interface TokenConfig {
  secret: string;
  appSlug: string;
}

const issuerOf = (appSlug: string) => appSlug;
const audienceOf = (appSlug: string) => `${appSlug}:api`;

function secretKey(secret: string): Uint8Array {
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error("JWT_SECRET ausente ou curto demais (mínimo 32 caracteres).");
  }
  return new TextEncoder().encode(secret);
}

function requireSlug(appSlug: string): string {
  if (!appSlug) throw new Error("APP_SLUG ausente (rode `npm run configure`).");
  return appSlug;
}

export interface IssuedAccessToken {
  token: string;
  expiresAt: number;
}

export interface AccessClaims {
  userId: string;
  /** Papel de dono, calculado na emissão (login/refresh) a partir de OWNER_EMAILS. */
  isOwner: boolean;
}

export async function issueAccessToken(
  claims: AccessClaims,
  config: TokenConfig,
  ttlSeconds: number,
  now = Date.now(),
): Promise<IssuedAccessToken> {
  const { userId } = claims;
  const slug = requireSlug(config.appSlug);
  const issuedAt = Math.floor(now / 1000);
  const expiresAtSeconds = issuedAt + ttlSeconds;
  const token = await new SignJWT(claims.isOwner ? { own: true } : {})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(issuerOf(slug))
    .setAudience(audienceOf(slug))
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAtSeconds)
    .sign(secretKey(config.secret));
  return { token, expiresAt: expiresAtSeconds * 1000 };
}

/** Retorna as declarações (userId e papel) de um access token válido. */
export async function verifyAccessToken(token: string, config: TokenConfig): Promise<AccessClaims> {
  const slug = requireSlug(config.appSlug);
  try {
    const { payload } = await jwtVerify(token, secretKey(config.secret), {
      issuer: issuerOf(slug),
      audience: audienceOf(slug),
      algorithms: ["HS256"],
      requiredClaims: ["sub", "exp"],
    });
    return { userId: payload.sub!, isOwner: payload.own === true };
  } catch (error) {
    if (error instanceof joseErrors.JWTExpired) throw sessionExpired();
    if (error instanceof joseErrors.JOSEError) throw invalidToken();
    throw error;
  }
}
