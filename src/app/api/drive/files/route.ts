import { NextRequest, NextResponse } from "next/server";
import { requireGoogleAccessToken } from "@/lib/auth-server";
import { createNote, DriveApiError, ensureVaultRoot } from "@/lib/drive";
import { handleApiError } from "@/lib/api-response";

export async function POST(req: NextRequest) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const body = (await req.json()) as {
      name?: unknown;
      parentId?: unknown;
      content?: unknown;
    };

    if (typeof body.name !== "string" || !body.name.trim()) {
      throw new DriveApiError("El nombre de la nota es obligatorio.", 400);
    }

    const { vaultId } = await ensureVaultRoot(accessToken);
    const created = await createNote(accessToken, vaultId, {
      name: body.name,
      parentId:
        typeof body.parentId === "string" && body.parentId.trim()
          ? body.parentId
          : undefined,
      content: typeof body.content === "string" ? body.content : undefined,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
