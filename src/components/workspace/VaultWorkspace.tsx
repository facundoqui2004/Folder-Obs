"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, FilePlus, RefreshCw, X } from "lucide-react";
import type {
  NoteDocument,
  SyncStatus,
  VaultInitResponse,
  VaultNode,
  VaultTreeResponse,
  ViewMode,
} from "@/types/vault";
import { resolveWikiLink } from "@/lib/wikilinks";
import { Sidebar } from "@/components/sidebar/Sidebar";
import {
  ActionModal,
  type ModalState,
} from "@/components/sidebar/ActionModal";
import { TopBar } from "@/components/workspace/TopBar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { EditorPane } from "@/components/editor/EditorPane";

interface VaultWorkspaceProps {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

interface MissingWikiToast {
  target: string;
}

function collectAncestorFolderIds(
  nodes: VaultNode[],
  targetId: string,
  ancestors: string[] = []
): string[] | null {
  for (const node of nodes) {
    if (node.id === targetId) {
      return ancestors;
    }
    if (node.isFolder && node.children) {
      const found = collectAncestorFolderIds(node.children, targetId, [
        ...ancestors,
        node.id,
      ]);
      if (found) return found;
    }
  }
  return null;
}

export function VaultWorkspace({ user }: VaultWorkspaceProps) {
  const [tree, setTree] = useState<VaultNode[]>([]);
  const [flatNotes, setFlatNotes] = useState<VaultNode[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    () => new Set()
  );

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoadingVault, setIsLoadingVault] = useState(true);
  const [isRefreshingTree, setIsRefreshingTree] = useState(false);

  const [activeNote, setActiveNote] = useState<NoteDocument | null>(null);
  const [editorContent, setEditorContent] = useState("");
  const [isLoadingNote, setIsLoadingNote] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | undefined>();

  const [modal, setModal] = useState<ModalState>(null);
  const [isModalSubmitting, setIsModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [authRequired, setAuthRequired] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [missingWikiToast, setMissingWikiToast] =
    useState<MissingWikiToast | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  const savedContentRef = useRef<string>("");
  const activeNoteIdRef = useRef<string | null>(null);
  const latestContentRef = useRef<string>("");
  const loadRequestIdRef = useRef(0);

  useEffect(() => {
    activeNoteIdRef.current = activeNote?.id ?? null;
  }, [activeNote]);

  useEffect(() => {
    latestContentRef.current = editorContent;
  }, [editorContent]);

  const handleApiFailure = useCallback(async (response: Response) => {
    let message = `Error de solicitud (${response.status})`;
    let code: string | undefined;

    try {
      const payload = (await response.json()) as {
        error?: string;
        code?: string;
      };
      if (payload.error) message = payload.error;
      if (payload.code) code = payload.code;
    } catch {
      // Ignoramos si el cuerpo no es JSON
    }

    if (
      response.status === 401 ||
      code === "UNAUTHORIZED" ||
      code === "REAUTH_REQUIRED"
    ) {
      setAuthRequired(true);
    }

    throw new Error(message);
  }, []);

  const fetchTree = useCallback(
    async (silent = false): Promise<VaultTreeResponse | null> => {
      if (silent) {
        setIsRefreshingTree(true);
      }

      try {
        const res = await fetch("/api/drive/tree", { cache: "no-store" });
        if (!res.ok) {
          await handleApiFailure(res);
        }
        const data = (await res.json()) as VaultTreeResponse;
        setTree(data.tree);
        setFlatNotes(data.flatNotes);
        setVaultError(null);
        return data;
      } catch (error) {
        setVaultError(
          error instanceof Error
            ? error.message
            : "No se pudo cargar la estructura de Drive."
        );
        return null;
      } finally {
        if (silent) {
          setIsRefreshingTree(false);
        }
      }
    },
    [handleApiFailure]
  );

  const saveNoteContent = useCallback(
    async (noteId: string, contentToSave: string): Promise<boolean> => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      if (contentToSave === savedContentRef.current) {
        setSyncStatus("saved");
        return true;
      }

      setSyncStatus("saving");
      try {
        const res = await fetch(`/api/drive/files/${encodeURIComponent(noteId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: contentToSave }),
        });

        if (!res.ok) {
          await handleApiFailure(res);
        }

        const updated = (await res.json()) as { modifiedTime: string };
        savedContentRef.current = contentToSave;
        setLastSyncedAt(updated.modifiedTime);
        setSyncStatus("saved");
        return true;
      } catch {
        setSyncStatus("error");
        return false;
      }
    },
    [handleApiFailure]
  );

  const flushPendingSave = useCallback(async () => {
    const noteId = activeNoteIdRef.current;
    const currentContent = latestContentRef.current;
    if (!noteId) return;
    if (currentContent === savedContentRef.current) return;
    await saveNoteContent(noteId, currentContent);
  }, [saveNoteContent]);

  const openNote = useCallback(
    async (node: VaultNode, treeSnapshot?: VaultNode[]) => {
      if (node.isFolder) return;

      if (activeNoteIdRef.current && activeNoteIdRef.current !== node.id) {
        await flushPendingSave();
      }

      const requestId = ++loadRequestIdRef.current;
      setIsLoadingNote(true);
      setMissingWikiToast(null);

      // Expandimos las carpetas ancestras para mantener visible la nota activa
      const sourceTree = treeSnapshot ?? tree;
      const ancestors = collectAncestorFolderIds(sourceTree, node.id);
      if (ancestors && ancestors.length > 0) {
        setExpandedFolders((prev) => {
          const next = new Set(prev);
          for (const id of ancestors) next.add(id);
          return next;
        });
      }

      try {
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(node.id)}`,
          { cache: "no-store" }
        );
        if (!res.ok) {
          await handleApiFailure(res);
        }
        const doc = (await res.json()) as NoteDocument;
        if (requestId !== loadRequestIdRef.current) return;

        setActiveNote(doc);
        setEditorContent(doc.content);
        savedContentRef.current = doc.content;
        latestContentRef.current = doc.content;
        setLastSyncedAt(doc.modifiedTime);
        setSyncStatus("saved");
      } catch (error) {
        if (requestId !== loadRequestIdRef.current) return;
        setVaultError(
          error instanceof Error
            ? error.message
            : "No se pudo abrir la nota seleccionada."
        );
      } finally {
        if (requestId === loadRequestIdRef.current) {
          setIsLoadingNote(false);
        }
      }
    },
    [flushPendingSave, handleApiFailure, tree]
  );

  // Inicialización del vault en Google Drive al montar el workspace
  useEffect(() => {
    let cancelled = false;

    async function bootstrapVault() {
      setIsLoadingVault(true);
      try {
        const initRes = await fetch("/api/drive/init", {
          method: "POST",
          cache: "no-store",
        });
        if (!initRes.ok) {
          await handleApiFailure(initRes);
        }
        await (initRes.json() as Promise<VaultInitResponse>);

        const treeData = await fetchTree(false);
        if (cancelled || !treeData) return;

        const welcome =
          treeData.flatNotes.find(
            (n) => n.name.toLowerCase() === "bienvenido.md"
          ) ?? treeData.flatNotes[0];

        if (welcome) {
          await openNote(welcome, treeData.tree);
        }
      } catch (error) {
        if (!cancelled) {
          setVaultError(
            error instanceof Error
              ? error.message
              : "No se pudo inicializar MyMarkdownVault."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingVault(false);
        }
      }
    }

    void bootstrapVault();

    return () => {
      cancelled = true;
    };
    // Solo ejecutamos la inicialización inicial al montar el workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Limpieza del timer de autoguardado al desmontar
  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  const handleSaveNow = useCallback(() => {
    if (!activeNoteIdRef.current) return;
    void saveNoteContent(activeNoteIdRef.current, latestContentRef.current);
  }, [saveNoteContent]);

  const handleEditorChange = useCallback(
    (nextValue: string) => {
      setEditorContent(nextValue);
      latestContentRef.current = nextValue;

      if (!activeNoteIdRef.current) return;

      if (nextValue === savedContentRef.current) {
        if (autosaveTimerRef.current !== null) {
          window.clearTimeout(autosaveTimerRef.current);
          autosaveTimerRef.current = null;
        }
        setSyncStatus("saved");
        return;
      }

      setSyncStatus("unsaved");
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }

      const targetId = activeNoteIdRef.current;
      autosaveTimerRef.current = window.setTimeout(() => {
        void saveNoteContent(targetId, latestContentRef.current);
      }, 1500);
    },
    [saveNoteContent]
  );

  // Atajos globales: Ctrl/Cmd + S, Ctrl/Cmd + K, Ctrl/Cmd + E
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.ctrlKey || event.metaKey;
      if (!hasModifier) return;

      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        handleSaveNow();
      } else if (key === "k") {
        event.preventDefault();
        setIsSidebarOpen(true);
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 40);
      } else if (key === "e") {
        event.preventDefault();
        setViewMode((prev) =>
          prev === "edit" ? "split" : prev === "split" ? "preview" : "edit"
        );
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [handleSaveNow]);

  const handleToggleFolder = useCallback((folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  }, []);

  const handleOpenWikiLink = useCallback(
    (target: string) => {
      const matched = resolveWikiLink(target, flatNotes);
      if (matched) {
        void openNote(matched);
      } else {
        setMissingWikiToast({ target });
      }
    },
    [flatNotes, openNote]
  );

  const handleCreateMissingWikiNote = useCallback(
    async (targetName: string) => {
      setMissingWikiToast(null);
      try {
        const res = await fetch("/api/drive/files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: targetName,
            parentId: activeNote?.parentId,
          }),
        });
        if (!res.ok) {
          await handleApiFailure(res);
        }
        const created = (await res.json()) as VaultNode;
        const updatedTree = await fetchTree(true);
        await openNote(created, updatedTree?.tree);
      } catch (error) {
        setVaultError(
          error instanceof Error
            ? error.message
            : "No se pudo crear la nota enlazada."
        );
      }
    },
    [activeNote?.parentId, fetchTree, handleApiFailure, openNote]
  );

  const handleConfirmModal = async (value?: string) => {
    if (!modal) return;
    setIsModalSubmitting(true);
    setModalError(null);

    try {
      if (modal.type === "create-note" && value) {
        const res = await fetch("/api/drive/files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: value,
            parentId: modal.parentId,
          }),
        });
        if (!res.ok) await handleApiFailure(res);
        const created = (await res.json()) as VaultNode;
        if (modal.parentId) {
          setExpandedFolders((prev) => new Set(prev).add(modal.parentId!));
        }
        const updatedTree = await fetchTree(true);
        setModal(null);
        await openNote(created, updatedTree?.tree);
      } else if (modal.type === "create-folder" && value) {
        const res = await fetch("/api/drive/folders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: value,
            parentId: modal.parentId,
          }),
        });
        if (!res.ok) await handleApiFailure(res);
        const created = (await res.json()) as VaultNode;
        setExpandedFolders((prev) => {
          const next = new Set(prev);
          if (modal.parentId) next.add(modal.parentId);
          next.add(created.id);
          return next;
        });
        await fetchTree(true);
        setModal(null);
      } else if (modal.type === "rename" && value) {
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(modal.node.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: value }),
          }
        );
        if (!res.ok) await handleApiFailure(res);
        const renamed = (await res.json()) as {
          id: string;
          name: string;
          displayName: string;
          modifiedTime: string;
        };
        if (activeNote && activeNote.id === renamed.id) {
          setActiveNote({
            ...activeNote,
            name: renamed.name,
            displayName: renamed.displayName,
            modifiedTime: renamed.modifiedTime,
          });
        }
        await fetchTree(true);
        setModal(null);
      } else if (modal.type === "delete") {
        const deletedId = modal.node.id;
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(deletedId)}`,
          { method: "DELETE" }
        );
        if (!res.ok) await handleApiFailure(res);

        if (activeNote && activeNote.id === deletedId) {
          if (autosaveTimerRef.current !== null) {
            window.clearTimeout(autosaveTimerRef.current);
            autosaveTimerRef.current = null;
          }
          setActiveNote(null);
          setEditorContent("");
          savedContentRef.current = "";
          latestContentRef.current = "";
          setSyncStatus("idle");
        }
        await fetchTree(true);
        setModal(null);
      }
    } catch (error) {
      setModalError(
        error instanceof Error
          ? error.message
          : "Ocurrió un error al completar la operación."
      );
    } finally {
      setIsModalSubmitting(false);
    }
  };

  const activeNoteNode = activeNote
    ? flatNotes.find((n) => n.id === activeNote.id)
    : undefined;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#1e1e1e] text-[#dcddde]">
      <Sidebar
        isOpen={isSidebarOpen}
        isLoading={isLoadingVault}
        isRefreshing={isRefreshingTree}
        tree={tree}
        flatNotes={flatNotes}
        activeNoteId={activeNote?.id ?? null}
        expandedFolders={expandedFolders}
        searchInputRef={searchInputRef}
        onCloseMobile={() => setIsSidebarOpen(false)}
        onCollapseDesktop={() => setIsSidebarOpen(false)}
        onRefreshTree={() => void fetchTree(true)}
        onToggleFolder={handleToggleFolder}
        onSelectNote={(note) => void openNote(note)}
        onOpenModal={(nextModal) => {
          setModalError(null);
          setModal(nextModal);
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          user={user}
          isSidebarOpen={isSidebarOpen}
          activeNoteTitle={activeNote?.displayName ?? null}
          activeNotePath={activeNoteNode?.path ?? null}
          viewMode={viewMode}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onChangeViewMode={setViewMode}
          onSaveNow={handleSaveNow}
          onRenameActiveNote={() => {
            if (!activeNoteNode) return;
            setModalError(null);
            setModal({ type: "rename", node: activeNoteNode });
          }}
        />

        {/* Banner de reconexión o error de Drive */}
        {(authRequired || vaultError) && (
          <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {authRequired
                  ? "Tu sesión de Google Drive expiró. Volvé a autenticarte para seguir sincronizando."
                  : vaultError}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {authRequired ? (
                <button
                  type="button"
                  onClick={async () => {
                    const { signIn } = await import("next-auth/react");
                    await signIn("google", { callbackUrl: "/" });
                  }}
                  className="rounded-md bg-[#7c3aed] px-3 py-1 font-medium text-white transition hover:bg-[#6d28d9]"
                >
                  Reconectar Google
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void fetchTree(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 px-2.5 py-1 text-amber-100 hover:bg-amber-500/20"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reintentar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setVaultError(null);
                  setAuthRequired(false);
                }}
                className="rounded p-0.5 text-amber-300 hover:bg-amber-500/20"
                aria-label="Cerrar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Área principal del editor */}
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {activeNote || isLoadingNote ? (
            <EditorPane
              noteId={activeNote?.id ?? "loading"}
              content={editorContent}
              viewMode={viewMode}
              isLoadingNote={isLoadingNote}
              flatNotes={flatNotes}
              onChange={handleEditorChange}
              onSave={handleSaveNow}
              onOpenWikiLink={handleOpenWikiLink}
            />
          ) : (
            <EmptyState
              onCreateNote={() => {
                setModalError(null);
                setModal({ type: "create-note" });
              }}
            />
          )}

          {/* Toast para enlaces [[wikilink]] hacia notas inexistentes */}
          {missingWikiToast && (
            <div className="absolute bottom-5 right-5 z-20 flex items-center gap-3 rounded-xl border border-[#333333] bg-[#252525] px-4 py-3 text-xs shadow-2xl">
              <span className="text-[#dcddde]">
                La nota{" "}
                <strong className="font-mono text-[#a78bfa]">
                  [[{missingWikiToast.target}]]
                </strong>{" "}
                no existe en el vault.
              </span>
              <button
                type="button"
                onClick={() =>
                  void handleCreateMissingWikiNote(missingWikiToast.target)
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#7c3aed] px-2.5 py-1.5 font-medium text-white transition hover:bg-[#6d28d9]"
              >
                <FilePlus className="h-3.5 w-3.5" />
                <span>Crear nota</span>
              </button>
              <button
                type="button"
                onClick={() => setMissingWikiToast(null)}
                className="rounded p-1 text-[#8b8d94] hover:bg-[#333333] hover:text-white"
                aria-label="Cerrar notificación"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </main>
      </div>

      <ActionModal
        modal={modal}
        isSubmitting={isModalSubmitting}
        errorMessage={modalError}
        onClose={() => {
          if (!isModalSubmitting) setModal(null);
        }}
        onConfirm={handleConfirmModal}
      />
    </div>
  );
}
