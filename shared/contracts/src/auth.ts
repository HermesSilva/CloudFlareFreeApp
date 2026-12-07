import { z } from "zod";

/** Limite generoso para um JWT de provedor (Google/Apple ficam bem abaixo). */
const idToken = z.string().min(20).max(8192);
const opaqueToken = z.string().min(32).max(128);
const personName = z.string().trim().min(1).max(100);

export const GoogleLoginRequest = z.object({
  idToken,
});
export type GoogleLoginRequest = z.infer<typeof GoogleLoginRequest>;

export const AppleLoginRequest = z.object({
  idToken,
  /** Nonce em texto puro gerado pelo app; a Apple recebe o SHA-256 dele. */
  rawNonce: z.string().min(16).max(128),
  /** A Apple só envia o nome no primeiro login. */
  givenName: personName.optional(),
  familyName: personName.optional(),
});
export type AppleLoginRequest = z.infer<typeof AppleLoginRequest>;

export const RefreshRequest = z.object({
  refreshToken: opaqueToken,
});
export type RefreshRequest = z.infer<typeof RefreshRequest>;

export const LogoutRequest = RefreshRequest;
export type LogoutRequest = RefreshRequest;

export const UserProfile = z.object({
  id: z.string().length(36),
  name: z.string().nullable(),
  email: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  /** Dono do app (e-mail listado em identity/owner.json): recebe contatos e push. */
  isOwner: z.boolean(),
});
export type UserProfile = z.infer<typeof UserProfile>;

export const AuthSession = z.object({
  accessToken: z.string(),
  /** Epoch ms UTC. */
  accessTokenExpiresAt: z.number().int(),
  refreshToken: opaqueToken,
  user: UserProfile,
});
export type AuthSession = z.infer<typeof AuthSession>;

export const AuthProvider = z.enum(["google", "apple"]);
export type AuthProvider = z.infer<typeof AuthProvider>;
