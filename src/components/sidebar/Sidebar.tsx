"use client";

import { useMemo, useState } from "react";
import {
  BookMarked,
  FilePlus,
  FileText,
  FolderPlus,
  PanelLeftClose,
  RefreshCw,
  Search,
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
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState("");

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
          className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-full flex-col border-r border-[#333333] bg-[#252525] transition-all duration-200 md:static",
          isOpen
            ? "w-72 translate-x-0"
            : "w-72 -translate-x-full md:w-0 md:translate-x-0 md:overflow-hidden md:border-r-0"
        )}
        aria-label="Explorador del vault"
      >
        {/* Cabecera del explorador */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#333333] px-3">
          <div className="flex min-w-0 items-center gap-2">
            <BookMarked className="h-4 w-4 shrink-0 text-[#a78bfa]" />
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-[#dcddde]">
              MyMarkdownVault
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onOpenModal({ type: "create-note" })}
              className="rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white"
              title="Nueva nota"
              aria-label="Nueva nota"
            >
              <FilePlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenModal({ type: "create-folder" })}
              className="rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white"
              title="Nueva carpeta"
              aria-label="Nueva carpeta"
            >
              <FolderPlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRefreshTree}
              disabled={isRefreshing}
              className="rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white disabled:opacity-50"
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
              className="rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white"
              title="Colapsar barra lateral"
              aria-label="Colapsar barra lateral"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Buscador rápido */}
        <div className="shrink-0 border-b border-[#333333] p-2.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8b8d94]" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar notas... (Ctrl+K)"
              className="w-full rounded-lg border border-[#333333] bg-[#1e1e1e] py-1.5 pl-8 pr-7 text-xs text-[#dcddde] placeholder-[#6c6e75] outline-none transition focus:border-[#7c3aed]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 rounded p-0.5 text-[#8b8d94] hover:text-white"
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
                  className="h-6 animate-pulse rounded-md bg-[#2f2f32]"
                  style={{ width: `${62 + ((idx * 17) % 32)}%` }}
                />
              ))}
            </div>
          ) : searchQuery.trim() ? (
            filteredNotes.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-[#8b8d94]">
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
                          ? "border-l-2 border-[#7c3aed] bg-[#7c3aed]/20 text-white"
                          : "border-l-2 border-transparent text-[#b8bac0] hover:bg-[#2c2c2c] hover:text-[#dcddde]"
                      )}
                    >
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#a78bfa]" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-medium">
                          {note.displayName}
                        </div>
                        <div className="truncate text-[11px] text-[#6c6e75]">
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
              <p className="text-xs text-[#8b8d94]">
                Tu vault está vacío por ahora.
              </p>
              <button
                type="button"
                onClick={() => onOpenModal({ type: "create-note" })}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#6d28d9]"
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

        {/* Pie del explorador */}
        <div className="flex h-9 shrink-0 items-center justify-between border-t border-[#333333] px-3 text-[11px] text-[#8b8d94]">
          <span>
            {flatNotes.length} {flatNotes.length === 1 ? "nota" : "notas"}
          </span>
          <span className="font-mono text-[10px] text-[#6c6e75]">
            Google Drive
          </span>
        </div>
      </aside>
    </>
  );
}
