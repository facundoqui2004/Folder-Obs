"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { BookMarked, FolderLock, Loader2, Sparkles } from "lucide-react";

interface LoginScreenProps {
  sessionExpired?: boolean;
}

export function LoginScreen({ sessionExpired = false }: LoginScreenProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    setIsLoading(true);
    await signIn("google", { callbackUrl: "/" });
  };

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#1e1e1e] px-4 py-12 text-[#dcddde]">
      {/* Brillo ambiental violeta sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#7c3aed]/15 blur-[120px]"
      />

      <section className="relative w-full max-w-md rounded-2xl border border-[#333333] bg-[#252525]/95 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7c3aed]/40 bg-[#7c3aed]/15 text-[#a78bfa]">
            <BookMarked className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">
              MyMarkdownVault
            </h1>
            <p className="text-xs text-[#8b8d94]">
              Tu segundo cerebro en Google Drive
            </p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-[#b8bac0]">
          Escribí y organizá tus notas en{" "}
          <span className="font-medium text-[#dcddde]">Markdown</span> con
          experiencia estilo Obsidian, enlaces{" "}
          <code className="rounded bg-[#1e1e1e] px-1.5 py-0.5 font-mono text-xs text-[#a78bfa]">
            [[wikilinks]]
          </code>{" "}
          y sincronización automática en la nube.
        </p>

        {sessionExpired && (
          <div className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Tu sesión de Google expiró o fue revocada. Iniciá sesión nuevamente
            para seguir sincronizando tu vault.
          </div>
        )}

        <button
          type="button"
          onClick={handleLogin}
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#7c3aed] px-4 py-3 text-sm font-medium text-white shadow-lg shadow-[#7c3aed]/20 transition hover:bg-[#6d28d9] focus:outline-none focus:ring-2 focus:ring-[#a78bfa] focus:ring-offset-2 focus:ring-offset-[#252525] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Conectando con Google...</span>
            </>
          ) : (
            <>
              <GoogleMark />
              <span>Iniciar sesión con Google</span>
            </>
          )}
        </button>

        <div className="mt-6 space-y-2.5 border-t border-[#333333] pt-5 text-xs text-[#8b8d94]">
          <div className="flex items-center gap-2">
            <FolderLock className="h-3.5 w-3.5 shrink-0 text-[#a78bfa]" />
            <span>
              Opera exclusivamente dentro de la carpeta{" "}
              <strong className="font-medium text-[#dcddde]">
                MyMarkdownVault
              </strong>{" "}
              en tu Drive.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#a78bfa]" />
            <span>
              Permiso mínimo (<code className="font-mono">drive.file</code>): no
              accede al resto de tus archivos.
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#ffffff"
        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
      />
    </svg>
  );
}
