"use client";

import {
  ChevronDown,
  ChevronRight,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import type { VaultNode } from "@/types/vault";
import { cn } from "@/lib/utils";
import type { ModalState } from "@/components/sidebar/ActionModal";

interface FileTreeNodeProps {
  node: VaultNode;
  depth: number;
  activeNoteId: string | null;
  expandedFolders: Set<string>;
  onToggleFolder: (folderId: string) => void;
  onSelectNote: (note: VaultNode) => void;
  onOpenModal: (modal: NonNullable<ModalState>) => void;
}

export function FileTreeNode({
  node,
  depth,
  activeNoteId,
  expandedFolders,
  onToggleFolder,
  onSelectNote,
  onOpenModal,
}: FileTreeNodeProps) {
  const isExpanded = node.isFolder && expandedFolders.has(node.id);
  const isActive = !node.isFolder && activeNoteId === node.id;

  const handleRowClick = () => {
    if (node.isFolder) {
      onToggleFolder(node.id);
    } else {
      onSelectNote(node);
    }
  };

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={handleRowClick}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleRowClick();
          }
        }}
        style={{ paddingLeft: `${10 + depth * 14}px` }}
        className={cn(
          "group flex cursor-pointer items-center justify-between gap-1 rounded-md py-1.5 pr-2 text-sm transition-colors",
          isActive
            ? "border-l-2 border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
            : "border-l-2 border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        )}
        title={node.path}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {node.isFolder ? (
            <>
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              )}
              {isExpanded ? (
                <FolderOpen className="h-4 w-4 shrink-0 text-[var(--accent-soft)]" />
              ) : (
                <Folder className="h-4 w-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--accent-soft)]" />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" aria-hidden="true" />
              <FileText
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive
                    ? "text-[var(--accent-soft)]"
                    : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                )}
              />
            </>
          )}
          <span className="truncate text-[13px]">{node.displayName}</span>
        </div>

        <div
          className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100"
          onClick={(event) => event.stopPropagation()}
        >
          {node.isFolder && (
            <>
              <button
                type="button"
                onClick={() =>
                  onOpenModal({
                    type: "create-note",
                    parentId: node.id,
                    parentName: node.name,
                  })
                }
                className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                title="Nueva nota aquí"
                aria-label={`Nueva nota en ${node.name}`}
              >
                <FilePlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenModal({
                    type: "create-folder",
                    parentId: node.id,
                    parentName: node.name,
                  })
                }
                className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                title="Nueva subcarpeta"
                aria-label={`Nueva subcarpeta en ${node.name}`}
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onOpenModal({ type: "rename", node })}
            className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            title="Renombrar"
            aria-label={`Renombrar ${node.displayName}`}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onOpenModal({ type: "delete", node })}
            className="rounded p-1 text-[var(--text-muted)] transition hover:bg-red-500/20 hover:text-red-400"
            title="Enviar a papelera"
            aria-label={`Eliminar ${node.displayName}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {node.isFolder && isExpanded && node.children && (
        <div>
          {node.children.length === 0 ? (
            <p
              style={{ paddingLeft: `${26 + depth * 14}px` }}
              className="py-1 text-xs italic text-[var(--text-muted)] opacity-75"
            >
              Carpeta vacía
            </p>
          ) : (
            node.children.map((child) => (
              <FileTreeNode
                key={child.id}
                node={child}
                depth={depth + 1}
                activeNoteId={activeNoteId}
                expandedFolders={expandedFolders}
                onToggleFolder={onToggleFolder}
                onSelectNote={onSelectNote}
                onOpenModal={onOpenModal}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
