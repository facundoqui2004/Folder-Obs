import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth-server";
import { DriveApiError } from "@/lib/drive";

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  if (error instanceof DriveApiError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }

  console.error("Error inesperado en API de Drive:", error);
  return NextResponse.json(
    { error: "Error interno del servidor." },
    { status: 500 }
  );
}
