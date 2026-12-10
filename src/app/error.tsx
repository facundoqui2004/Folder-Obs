"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("[App ErrorBoundary]:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#1e1e1e] px-4 py-12 text-[#dcddde]">
      <section className="w-full max-w-md rounded-2xl border border-[#333333] bg-[#252525] p-8 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/15 text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-white">
              Ocurrió un error inesperado
            </h1>
            <p className="text-xs text-[#8b8d94]">MyMarkdownVault</p>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-[#b8bac0]">
          No pudimos cargar el espacio de trabajo. Si estás ejecutando la app en
          Vercel, revisá los <strong>Runtime Logs</strong> y confirmá que las
          variables de entorno estén configuradas correctamente.
        </p>

        {error.digest && (
          <p className="mb-5 rounded-lg border border-[#333333] bg-[#1e1e1e] px-3 py-2 font-mono text-xs text-[#8b8d94]">
            Código de referencia: {error.digest}
          </p>
        )}

        <button
          type="button"
          onClick={reset}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#6d28d9]"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reintentar</span>
        </button>
      </section>
    </main>
  );
}
