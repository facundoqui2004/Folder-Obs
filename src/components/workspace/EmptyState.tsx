"use client";

import { BookMarked, FilePlus } from "lucide-react";

interface EmptyStateProps {
  onCreateNote: () => void;
}

export function EmptyState({ onCreateNote }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-1 items-center justify-center bg-[#1e1e1e] px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#333333] bg-[#252525] text-[#a78bfa]">
          <BookMarked className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-semibold text-white">
          Ninguna nota abierta
        </h2>
        <p className="mt-2 text-sm text-[#8b8d94]">
          Elegí una nota desde el explorador izquierdo o creá una nueva para
          empezar a escribir en Markdown.
        </p>

        <button
          type="button"
          onClick={onCreateNote}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#6d28d9]"
        >
          <FilePlus className="h-4 w-4" />
          <span>Crear nueva nota</span>
        </button>

        <div className="mt-8 grid grid-cols-2 gap-2.5 text-left text-xs text-[#8b8d94]">
          <div className="rounded-lg border border-[#333333] bg-[#252525] p-3">
            <kbd className="rounded bg-[#1e1e1e] px-1.5 py-0.5 font-mono text-[11px] text-[#dcddde]">
              Ctrl/Cmd + S
            </kbd>
            <p className="mt-1.5">Guardar en Drive</p>
          </div>
          <div className="rounded-lg border border-[#333333] bg-[#252525] p-3">
            <kbd className="rounded bg-[#1e1e1e] px-1.5 py-0.5 font-mono text-[11px] text-[#dcddde]">
              Ctrl/Cmd + K
            </kbd>
            <p className="mt-1.5">Buscar notas</p>
          </div>
          <div className="rounded-lg border border-[#333333] bg-[#252525] p-3">
            <kbd className="rounded bg-[#1e1e1e] px-1.5 py-0.5 font-mono text-[11px] text-[#dcddde]">
              Ctrl/Cmd + E
            </kbd>
            <p className="mt-1.5">Cambiar vista</p>
          </div>
          <div className="rounded-lg border border-[#333333] bg-[#252525] p-3">
            <code className="rounded bg-[#1e1e1e] px-1.5 py-0.5 font-mono text-[11px] text-[#a78bfa]">
              [[Nota]]
            </code>
            <p className="mt-1.5">Enlace interno</p>
          </div>
        </div>
      </div>
    </div>
  );
}
