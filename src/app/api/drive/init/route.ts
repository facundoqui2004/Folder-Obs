import { NextRequest, NextResponse } from "next/server";
import { requireGoogleAccessToken } from "@/lib/auth-server";
import { ensureVaultRoot } from "@/lib/drive";
import { handleApiError } from "@/lib/api-response";

async function handleInit(req: NextRequest) {
  try {
    const accessToken = await requireGoogleAccessToken(req);
    const result = await ensureVaultRoot(accessToken);
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(req: NextRequest) {
  return handleInit(req);
}

export async function POST(req: NextRequest) {
  return handleInit(req);
}
