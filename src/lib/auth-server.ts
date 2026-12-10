import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { authSecret, refreshGoogleAccessToken } from "@/lib/auth";

export type AuthErrorCode = "UNAUTHORIZED" | "REAUTH_REQUIRED";

export class AuthError extends Error {
  status: number;
  code: AuthErrorCode;

  constructor(message: string, status: number, code: AuthErrorCode) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Obtiene un access_token válido de Google en el servidor a partir del JWT de NextAuth.
 * Renueva automáticamente el token si está próximo a vencer.
 */
export async function requireGoogleAccessToken(
  req: NextRequest
): Promise<string> {
  const token = await getToken({ req, secret: authSecret });

  if (!token) {
    throw new AuthError("Sesión no iniciada.", 401, "UNAUTHORIZED");
  }

  if (token.error === "RefreshAccessTokenError") {
    throw new AuthError(
      "Tu sesión de Google expiró. Volvé a iniciar sesión.",
      401,
      "REAUTH_REQUIRED"
    );
  }

  if (token.expiresAt && Date.now() >= token.expiresAt - 60_000) {
    if (!token.refreshToken) {
      throw new AuthError(
        "El token de acceso expiró y no hay refresh_token disponible.",
        401,
        "REAUTH_REQUIRED"
      );
    }

    const refreshed = await refreshGoogleAccessToken(token);
    if (refreshed.error || !refreshed.accessToken) {
      throw new AuthError(
        "No se pudo renovar el acceso con Google Drive. Volvé a iniciar sesión.",
        401,
        "REAUTH_REQUIRED"
      );
    }

    return refreshed.accessToken;
  }

  if (!token.accessToken) {
    throw new AuthError(
      "No se encontró un token de acceso válido.",
      401,
      "UNAUTHORIZED"
    );
  }

  return token.accessToken;
}
