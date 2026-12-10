import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import GoogleProvider from "next-auth/providers/google";

export function getAuthSecret(): string | undefined {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    undefined
  );
}

export const authSecret = getAuthSecret();

export function getAuthConfigIssues(): string[] {
  const issues: string[] = [];

  if (!process.env.GOOGLE_CLIENT_ID?.trim()) {
    issues.push(
      "Falta configurar GOOGLE_CLIENT_ID en las variables de entorno."
    );
  }

  if (!process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    issues.push(
      "Falta configurar GOOGLE_CLIENT_SECRET en las variables de entorno."
    );
  }

  if (!getAuthSecret()) {
    issues.push(
      "Falta configurar AUTH_SECRET (o NEXTAUTH_SECRET) en las variables de entorno."
    );
  }

  const rawNextAuthUrl = process.env.NEXTAUTH_URL;
  if (rawNextAuthUrl !== undefined) {
    const trimmedUrl = rawNextAuthUrl.trim();
    if (!trimmedUrl) {
      issues.push(
        "NEXTAUTH_URL está definida pero vacía. Configurala como https://tu-dominio.vercel.app (sin comillas)."
      );
    } else if (
      (trimmedUrl.startsWith('"') && trimmedUrl.endsWith('"')) ||
      (trimmedUrl.startsWith("'") && trimmedUrl.endsWith("'"))
    ) {
      issues.push(
        "NEXTAUTH_URL tiene comillas alrededor. En Vercel pegá solo la URL sin comillas (ej: https://folder-obs.vercel.app)."
      );
    } else {
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          issues.push(
            "NEXTAUTH_URL debe comenzar con https:// o http://."
          );
        }
      } catch {
        issues.push(
          `NEXTAUTH_URL no es una URL válida (${trimmedUrl}). Debe iniciar con https:// o http://.`
        );
      }
    }
  }

  return issues;
}

interface GoogleTokenRefreshResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

/**
 * Solicita un nuevo access_token a Google OAuth 2.0 usando el refresh_token persistido en el JWT.
 */
export async function refreshGoogleAccessToken(token: JWT): Promise<JWT> {
  if (!token.refreshToken) {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
        grant_type: "refresh_token",
        refresh_token: token.refreshToken,
      }),
      cache: "no-store",
    });

    const data = (await response.json()) as Partial<GoogleTokenRefreshResponse> & {
      error?: string;
    };

    if (!response.ok || !data.access_token || !data.expires_in) {
      throw new Error(data.error || "Error al refrescar el token de Google");
    }

    return {
      ...token,
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
      refreshToken: data.refresh_token ?? token.refreshToken,
      error: undefined,
    };
  } catch {
    return {
      ...token,
      error: "RefreshAccessTokenError",
    };
  }
}

export const authOptions: NextAuthOptions = {
  secret: authSecret,
  pages: {
    signIn: "/",
    error: "/",
  },
  session: {
    strategy: "jwt",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
      authorization: {
        params: {
          scope:
            "openid email profile https://www.googleapis.com/auth/drive.file",
          access_type: "offline",
          prompt: "consent",
          response_type: "code",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      if (account) {
        const expiresAt = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + 3600 * 1000;

        return {
          ...token,
          accessToken: account.access_token,
          refreshToken: account.refresh_token ?? token.refreshToken,
          expiresAt,
          error: undefined,
        };
      }

      if (token.expiresAt && Date.now() < token.expiresAt - 60_000) {
        return token;
      }

      return refreshGoogleAccessToken(token);
    },
    async session({ session, token }) {
      // No exponemos accessToken ni refreshToken al cliente por seguridad.
      session.error = token.error;
      return session;
    },
  },
};
