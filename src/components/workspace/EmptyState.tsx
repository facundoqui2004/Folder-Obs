"use client";

import { BookMarked, FilePlus, Upload } from "lucide-react";

interface EmptyStateProps {
  onCreateNote: () => void;
  onOpenImport: () => void;
}

export function EmptyState({ onCreateNote, onOpenImport }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-1 items-center justify-center bg-[var(--bg-primary)] px-6">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--accent-soft)]">
          <BookMarked className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-semibold text-[var(--heading-color)]">
          Ninguna nota abierta
        </h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Elegí una nota desde el explorador izquierdo, creá una nueva o
          importá tus apuntes <code className="font-mono">.md</code> /{" "}
          <code className="font-mono">.zip</code> de Obsidian.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--accent-hover)]"
          >
            <FilePlus className="h-4 w-4" />
            <span>Crear nueva nota</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]"
          >
            <Upload className="h-4 w-4 text-[var(--accent-soft)]" />
            <span>Importar .md / .zip</span>
          </button>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-2.5 text-left text-xs text-[var(--text-muted)]">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
            <kbd className="rounded bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
              Ctrl/Cmd + P
            </kbd>
            <p className="mt-1.5">Paleta rápida</p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
            <kbd className="rounded bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
              Ctrl/Cmd + S
            </kbd>
            <p className="mt-1.5">Guardar en Drive</p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
            <kbd className="rounded bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
              /
            </kbd>
            <p className="mt-1.5">Insertar bloques</p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
            <code className="rounded bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent-soft)]">
              [[Nota]]
            </code>
            <p className="mt-1.5">Enlace interno</p>
          </div>
        </div>
      </div>
    </div>
  );
}
