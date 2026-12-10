import type { DefaultSession } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

export type AuthSessionError = "RefreshAccessTokenError";

declare module "next-auth" {
  interface Session {
    user?: DefaultSession["user"];
    error?: AuthSessionError;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: number;
    error?: AuthSessionError;
  }
}
