import { NextRequest, NextResponse } from "next/server";
import { requireGoogleAccessToken } from "@/lib/auth-server";
import {
  DriveApiError,
  ensureVaultRoot,
  readNoteContent,
  renameItem,
  trashItem,
  updateNoteContent,
} from "@/lib/drive";
import { handleApiError } from "@/lib/api-response";

interface RouteContext {
  params: Promise<{ fileId: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const { fileId } = await context.params;
    const { vaultId } = await ensureVaultRoot(accessToken);
    const note = await readNoteContent(accessToken, fileId, vaultId);
    return NextResponse.json(note);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest, context: RouteContext) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const { fileId } = await context.params;
    const body = (await req.json()) as { content?: unknown };

    if (typeof body.content !== "string") {
      throw new DriveApiError("El contenido de la nota debe ser texto.", 400);
    }

    const { vaultId } = await ensureVaultRoot(accessToken);
    const updated = await updateNoteContent(
      accessToken,
      fileId,
      vaultId,
      body.content
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const { fileId } = await context.params;
    const body = (await req.json()) as { name?: unknown };

    if (typeof body.name !== "string" || !body.name.trim()) {
      throw new DriveApiError("El nuevo nombre es obligatorio.", 400);
    }

    const { vaultId } = await ensureVaultRoot(accessToken);
    const renamed = await renameItem(accessToken, fileId, vaultId, body.name);
    return NextResponse.json(renamed);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const { fileId } = await context.params;
    const { vaultId } = await ensureVaultRoot(accessToken);
    const trashed = await trashItem(accessToken, fileId, vaultId);
    return NextResponse.json(trashed);
  } catch (error) {
    return handleApiError(error);
  }
}
