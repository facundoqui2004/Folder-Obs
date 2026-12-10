import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LoginScreen } from "@/components/auth/LoginScreen";
import { VaultWorkspace } from "@/components/workspace/VaultWorkspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (!session || session.error === "RefreshAccessTokenError") {
    return <LoginScreen sessionExpired={Boolean(session?.error)} />;
  }

  return <VaultWorkspace user={session.user} />;
}
