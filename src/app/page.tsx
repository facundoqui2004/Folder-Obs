import { getServerSession } from "next-auth";
import { authOptions, getAuthConfigIssues } from "@/lib/auth";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { VaultWorkspace } from "@/components/workspace/VaultWorkspace";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: Promise<{
    error?: string | string[];
  }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawError = resolvedParams?.error;
  const oauthError =
    typeof rawError === "string"
      ? rawError
      : Array.isArray(rawError)
        ? (rawError[0] ?? null)
        : null;

  const configIssues = getAuthConfigIssues();
  if (configIssues.length > 0) {
    return (
      <LoginScreen configIssues={configIssues} oauthError={oauthError} />
    );
  }

  let session = null;
  try {
    session = await getServerSession(authOptions);
  } catch (error) {
    console.error("[HomePage] getServerSession error:", error);
    return (
      <LoginScreen
        oauthError={oauthError}
        serverError="No se pudo verificar la sesión en el servidor. Revisá las variables de entorno en Vercel (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AUTH_SECRET, NEXTAUTH_URL) y volvé a desplegar."
      />
    );
  }

  if (!session || session.error === "RefreshAccessTokenError") {
    return (
      <LoginScreen
        sessionExpired={Boolean(session?.error)}
        oauthError={oauthError}
      />
    );
  }

  return <VaultWorkspace user={session.user} />;
}
