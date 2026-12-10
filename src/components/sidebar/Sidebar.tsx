"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  BookMarked,
  FilePlus,
  FileText,
  FolderPlus,
  PanelLeftClose,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import type { VaultNode } from "@/types/vault";
import { cn } from "@/lib/utils";
import { FileTreeNode } from "@/components/sidebar/FileTreeNode";
import type { ModalState } from "@/components/sidebar/ActionModal";

interface SidebarProps {
  isOpen: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  tree: VaultNode[];
  flatNotes: VaultNode[];
  activeNoteId: string | null;
  expandedFolders: Set<string>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onRefreshTree: () => void;
  onToggleFolder: (folderId: string) => void;
  onSelectNote: (note: VaultNode) => void;
  onOpenModal: (modal: NonNullable<ModalState>) => void;
  onOpenImportExport: (tab: "import" | "export", droppedFiles?: File[]) => void;
}

export function Sidebar({
  isOpen,
  isLoading,
  isRefreshing,
  tree,
  flatNotes,
  activeNoteId,
  expandedFolders,
  searchInputRef,
  onCloseMobile,
  onCollapseDesktop,
  onRefreshTree,
  onToggleFolder,
  onSelectNote,
  onOpenModal,
  onOpenImportExport,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return flatNotes.filter(
      (note) =>
        note.displayName.toLowerCase().includes(query) ||
        note.path.toLowerCase().includes(query)
    );
  }, [flatNotes, searchQuery]);

  const handleSelectAndCloseOnMobile = (note: VaultNode) => {
    onSelectNote(note);
    onCloseMobile();
  };

  return (
    <>
      {/* Backdrop móvil */}
      {isOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-black/55 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const files = Array.from(e.dataTransfer.files || []);
          if (files.length > 0) {
            onOpenImportExport("import", files);
          }
        }}
        className={cn(
          "no-print fixed inset-y-0 left-0 z-40 flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] transition-all duration-200 md:static",
          isOpen
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full md:w-0 md:translate-x-0 md:overflow-hidden md:border-r-0"
        )}
        aria-label="Explorador del vault"
      >
        {/* Overlay de drag & drop para importar */}
        {isDragOver && (
          <div className="pointer-events-none absolute inset-2 z-50 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--bg-secondary)]/95 p-4 text-center">
            <Upload className="mb-2 h-7 w-7 text-[var(--accent-soft)]" />
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Soltá tus .md o .zip para importar
            </p>
          </div>
        )}

        {/* Cabecera del explorador */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3">
          <div className="flex min-w-0 items-center gap-2">
            <BookMarked className="h-4 w-4 shrink-0 text-[var(--accent-soft)]" />
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
              MyMarkdownVault
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onOpenModal({ type: "create-note" })}
              className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Nueva nota"
              aria-label="Nueva nota"
            >
              <FilePlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenModal({ type: "create-folder" })}
              className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Nueva carpeta"
              aria-label="Nueva carpeta"
            >
              <FolderPlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRefreshTree}
              disabled={isRefreshing}
              className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
              title="Sincronizar árbol con Drive"
              aria-label="Sincronizar árbol con Drive"
            >
              <RefreshCw
                className={cn("h-4 w-4", isRefreshing && "animate-spin")}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                onCollapseDesktop();
                onCloseMobile();
              }}
              className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Colapsar barra lateral"
              aria-label="Colapsar barra lateral"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Buscador rápido */}
        <div className="shrink-0 border-b border-[var(--border-subtle)] p-2.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar notas... (Ctrl+K)"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none transition focus:border-[var(--accent)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label="Limpiar búsqueda"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Árbol de archivos o resultados de búsqueda */}
        <div className="flex-1 overflow-y-auto px-1.5 py-2">
          {isLoading ? (
            <div className="space-y-2 px-2 py-1">
              {Array.from({ length: 7 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-6 animate-pulse rounded-md bg-[var(--bg-elevated)]"
                  style={{ width: `${62 + ((idx * 17) % 32)}%` }}
                />
              ))}
            </div>
          ) : searchQuery.trim() ? (
            filteredNotes.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                No se encontraron notas para &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
            ) : (
              <div className="space-y-0.5">
                {filteredNotes.map((note) => {
                  const isActive = activeNoteId === note.id;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => handleSelectAndCloseOnMobile(note)}
                      className={cn(
                        "flex w-full items-start gap-2 rounded-md px-2.5 py-1.5 text-left transition",
                        isActive
                          ? "border-l-2 border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                          : "border-l-2 border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium">
                          {note.displayName}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {note.path}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          ) : tree.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-[var(--text-muted)]">
                Tu vault está vacío por ahora.
              </p>
              <button
                type="button"
                onClick={() => onOpenModal({ type: "create-note" })}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
              >
                <FilePlus className="h-3.5 w-3.5" />
                <span>Crear primera nota</span>
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              {tree.map((node) => (
                <FileTreeNode
                  key={node.id}
                  node={node}
                  depth={0}
                  activeNoteId={activeNoteId}
                  expandedFolders={expandedFolders}
                  onToggleFolder={onToggleFolder}
                  onSelectNote={handleSelectAndCloseOnMobile}
                  onOpenModal={onOpenModal}
                />
              ))}
            </div>
          )}
        </div>

        {/* Pie del explorador con acceso a Importar / Exportar */}
        <div className="flex h-10 shrink-0 items-center justify-between border-t border-[var(--border-subtle)] px-3 text-[11px] text-[var(--text-muted)]">
          <span>
            {flatNotes.length} {flatNotes.length === 1 ? "nota" : "notas"}
          </span>
          <button
            type="button"
            onClick={() => onOpenImportExport("import")}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            title="Importar o exportar notas y backups .zip"
          >
            <ArrowUpDown className="h-3 w-3 text-[var(--accent-soft)]" />
            <span>Importar / Exportar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
