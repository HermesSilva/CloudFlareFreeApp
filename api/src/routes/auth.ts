import { Hono } from "hono";
import {
  AppleLoginRequest,
  GoogleLoginRequest,
  LogoutRequest,
  RefreshRequest,
  type AuthSession,
} from "@app/contracts";
import { csv, isOwnerEmail, tokenConfig, type AppEnv, type Env } from "../env";
import { readJson } from "../lib/validate";
import { sessionExpired } from "../lib/errors";
import { issueAccessToken } from "../auth/access-token";
import { verifyAppleIdToken, verifyGoogleIdToken, type VerifiedIdentity } from "../auth/providers";
import {
  findActiveUser,
  loginWithIdentity,
  revokeByToken,
  rotateRefreshToken,
  type NewRefreshToken,
  type StoredProfile,
} from "../auth/repository";

const DAY_MS = 24 * 60 * 60 * 1000;

const refreshTtlMs = (env: Env) => Number(env.REFRESH_TOKEN_TTL_DAYS) * DAY_MS;
const accessTtlSeconds = (env: Env) => Number(env.ACCESS_TOKEN_TTL_SECONDS);

async function buildSession(env: Env, stored: StoredProfile, refresh: NewRefreshToken): Promise<AuthSession> {
  const isOwner = isOwnerEmail(env, stored.email);
  const access = await issueAccessToken({ userId: stored.id, isOwner }, tokenConfig(env), accessTtlSeconds(env));
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt,
    refreshToken: refresh.token,
    user: { ...stored, isOwner },
  };
}

async function completeLogin(env: Env, identity: VerifiedIdentity): Promise<AuthSession> {
  const { user, refresh } = await loginWithIdentity(env.DB, identity, refreshTtlMs(env));
  return buildSession(env, user, refresh);
}

function joinName(givenName?: string, familyName?: string): string | null {
  const name = [givenName, familyName].filter(Boolean).join(" ").trim();
  return name.length > 0 ? name : null;
}

export const authRoutes = new Hono<AppEnv>()
  .post("/google", async (c) => {
    const body = await readJson(c, GoogleLoginRequest);
    const identity = await verifyGoogleIdToken(body.idToken, csv(c.env.GOOGLE_CLIENT_IDS));
    return c.json(await completeLogin(c.env, identity));
  })

  .post("/apple", async (c) => {
    const body = await readJson(c, AppleLoginRequest);
    const identity = await verifyAppleIdToken(
      body.idToken,
      csv(c.env.APPLE_AUDIENCES),
      body.rawNonce,
      joinName(body.givenName, body.familyName),
    );
    return c.json(await completeLogin(c.env, identity));
  })

  .post("/refresh", async (c) => {
    const body = await readJson(c, RefreshRequest);
    const result = await rotateRefreshToken(c.env.DB, body.refreshToken, refreshTtlMs(c.env));
    if (result.kind !== "ok") throw sessionExpired();

    const user = await findActiveUser(c.env.DB, result.userId);
    if (!user) throw sessionExpired();
    return c.json(await buildSession(c.env, user, result.refresh));
  })

  .post("/logout", async (c) => {
    const body = await readJson(c, LogoutRequest);
    await revokeByToken(c.env.DB, body.refreshToken);
    return c.body(null, 204);
  });
