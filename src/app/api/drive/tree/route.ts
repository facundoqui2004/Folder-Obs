import { NextRequest, NextResponse } from "next/server";
import { requireGoogleAccessToken } from "@/lib/auth-server";
import { ensureVaultRoot, getVaultTree } from "@/lib/drive";
import { handleApiError } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const { vaultId } = await ensureVaultRoot(accessToken);
    const { tree, flatNotes } = await getVaultTree(accessToken, vaultId);

    return NextResponse.json({
      vaultId,
      tree,
      flatNotes,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
