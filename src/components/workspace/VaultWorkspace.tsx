"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FilePlus,
  FileText,
  Palette,
  RefreshCw,
  X,
} from "lucide-react";
import type {
  NoteDocument,
  SyncStatus,
  VaultInitResponse,
  VaultNode,
  VaultTreeResponse,
  ViewMode,
} from "@/types/vault";
import { resolveWikiLink } from "@/lib/wikilinks";
import { computeNoteStats } from "@/lib/markdown-codec";
import {
  applyAppearanceToDocument,
  DEFAULT_APPEARANCE,
  loadAppearance,
  saveAppearance,
  THEMES,
  type AppearanceSettings,
} from "@/lib/themes";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/sidebar/Sidebar";
import {
  ActionModal,
  type ModalState,
} from "@/components/sidebar/ActionModal";
import { TopBar } from "@/components/workspace/TopBar";
import { EmptyState } from "@/components/workspace/EmptyState";
import { EditorPane } from "@/components/editor/EditorPane";
import { RightPanel } from "@/components/workspace/RightPanel";
import { AppearanceModal } from "@/components/workspace/AppearanceModal";
import { QuickSwitcherModal } from "@/components/workspace/QuickSwitcherModal";
import { ImportExportModal } from "@/components/workspace/ImportExportModal";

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

interface OpenTab {
  id: string;
  displayName: string;
  path: string;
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
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [isFocusMode, setIsFocusMode] = useState(false);

  const [isLoadingVault, setIsLoadingVault] = useState(true);
  const [isRefreshingTree, setIsRefreshingTree] = useState(false);

  const [activeNote, setActiveNote] = useState<NoteDocument | null>(null);
  const [openTabs, setOpenTabs] = useState<OpenTab[]>([]);
  const [editorContent, setEditorContent] = useState("");
  const [isLoadingNote, setIsLoadingNote] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("visual");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | undefined>();

  const [appearance, setAppearance] =
    useState<AppearanceSettings>(DEFAULT_APPEARANCE);
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [isQuickSwitcherOpen, setIsQuickSwitcherOpen] = useState(false);
  const [importExportState, setImportExportState] = useState<{
    isOpen: boolean;
    tab: "import" | "export";
    droppedFiles: File[] | null;
  }>({
    isOpen: false,
    tab: "import",
    droppedFiles: null,
  });

  const [scrollToHeadingRequest, setScrollToHeadingRequest] = useState<{
    index: number;
    nonce: number;
  } | null>(null);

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

  // Cargamos y aplicamos tema/apariencia al montar en el cliente
  useEffect(() => {
    const loaded = loadAppearance();
    setAppearance(loaded);
    applyAppearanceToDocument(loaded);
  }, []);

  const handleAppearanceChange = useCallback((next: AppearanceSettings) => {
    setAppearance(next);
    saveAppearance(next);
    applyAppearanceToDocument(next);
  }, []);

  const currentThemePreset = useMemo(
    () => THEMES.find((t) => t.id === appearance.theme) ?? THEMES[0],
    [appearance.theme]
  );

  const noteStats = useMemo(
    () => computeNoteStats(editorContent),
    [editorContent]
  );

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
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(noteId)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: contentToSave }),
          }
        );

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

      // Agregamos la pestaña si no está abierta todavía
      setOpenTabs((prev) => {
        if (prev.some((t) => t.id === node.id)) return prev;
        return [
          ...prev,
          { id: node.id, displayName: node.displayName, path: node.path },
        ];
      });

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const cycleViewMode = useCallback(() => {
    setViewMode((prev) =>
      prev === "visual" ? "split" : prev === "split" ? "source" : "visual"
    );
  }, []);

  // Atajos globales: Ctrl/Cmd + S, Ctrl/Cmd + K, Ctrl/Cmd + E, Ctrl/Cmd + P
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
        setIsFocusMode(false);
        setIsSidebarOpen(true);
        window.setTimeout(() => {
          searchInputRef.current?.focus();
        }, 40);
      } else if (key === "p") {
        event.preventDefault();
        setIsQuickSwitcherOpen((prev) => !prev);
      } else if (key === "e") {
        event.preventDefault();
        cycleViewMode();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [cycleViewMode, handleSaveNow]);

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

  const handleRenameActiveTitle = useCallback(
    async (nextTitle: string) => {
      if (!activeNote) return;
      const trimmed = nextTitle.trim();
      if (!trimmed || trimmed === activeNote.displayName) return;

      try {
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(activeNote.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: trimmed }),
          }
        );
        if (!res.ok) await handleApiFailure(res);
        const renamed = (await res.json()) as {
          id: string;
          name: string;
          displayName: string;
          modifiedTime: string;
        };
        setActiveNote((prev) =>
          prev && prev.id === renamed.id
            ? {
                ...prev,
                name: renamed.name,
                displayName: renamed.displayName,
                modifiedTime: renamed.modifiedTime,
              }
            : prev
        );
        setOpenTabs((prev) =>
          prev.map((tab) =>
            tab.id === renamed.id
              ? { ...tab, displayName: renamed.displayName }
              : tab
          )
        );
        await fetchTree(true);
      } catch (error) {
        setVaultError(
          error instanceof Error
            ? error.message
            : "No se pudo renombrar la nota."
        );
      }
    },
    [activeNote, fetchTree, handleApiFailure]
  );

  const handleCloseTab = useCallback(
    async (tabId: string) => {
      const remaining = openTabs.filter((t) => t.id !== tabId);
      setOpenTabs(remaining);

      if (activeNote?.id !== tabId) return;

      await flushPendingSave();

      if (remaining.length === 0) {
        setActiveNote(null);
        setEditorContent("");
        savedContentRef.current = "";
        latestContentRef.current = "";
        setSyncStatus("idle");
        return;
      }

      const fallbackTab = remaining[remaining.length - 1];
      const fallbackNode = flatNotes.find((n) => n.id === fallbackTab.id);
      if (fallbackNode) {
        await openNote(fallbackNode);
      }
    },
    [activeNote?.id, flatNotes, flushPendingSave, openNote, openTabs]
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
        setOpenTabs((prev) =>
          prev.map((tab) =>
            tab.id === renamed.id
              ? { ...tab, displayName: renamed.displayName }
              : tab
          )
        );
        await fetchTree(true);
        setModal(null);
      } else if (modal.type === "delete") {
        const deletedId = modal.node.id;
        const res = await fetch(
          `/api/drive/files/${encodeURIComponent(deletedId)}`,
          { method: "DELETE" }
        );
        if (!res.ok) await handleApiFailure(res);

        setOpenTabs((prev) => prev.filter((t) => t.id !== deletedId));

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
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {!isFocusMode && (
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
          onOpenImportExport={(tab, droppedFiles) =>
            setImportExportState({
              isOpen: true,
              tab,
              droppedFiles: droppedFiles ?? null,
            })
          }
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          user={user}
          isSidebarOpen={isSidebarOpen}
          isRightPanelOpen={isRightPanelOpen}
          isFocusMode={isFocusMode}
          activeNoteTitle={activeNote?.displayName ?? null}
          activeNotePath={activeNoteNode?.path ?? null}
          viewMode={viewMode}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          onToggleSidebar={() => {
            if (isFocusMode) {
              setIsFocusMode(false);
              setIsSidebarOpen(true);
            } else {
              setIsSidebarOpen((prev) => !prev);
            }
          }}
          onToggleRightPanel={() => setIsRightPanelOpen((prev) => !prev)}
          onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
          onChangeViewMode={setViewMode}
          onSaveNow={handleSaveNow}
          onRenameActiveNote={() => {
            if (!activeNoteNode) return;
            setModalError(null);
            setModal({ type: "rename", node: activeNoteNode });
          }}
          onOpenQuickSwitcher={() => setIsQuickSwitcherOpen(true)}
          onOpenImportExport={() =>
            setImportExportState({
              isOpen: true,
              tab: activeNote ? "export" : "import",
              droppedFiles: null,
            })
          }
          onOpenAppearance={() => setIsAppearanceOpen(true)}
        />

        {/* Barra de pestañas abiertas estilo Obsidian */}
        {!isFocusMode && openTabs.length > 0 && (
          <div className="no-print flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2">
            {openTabs.map((tab) => {
              const isActiveTab = activeNote?.id === tab.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => {
                    const node = flatNotes.find((n) => n.id === tab.id);
                    if (node) void openNote(node);
                  }}
                  role="tab"
                  aria-selected={isActiveTab}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      const node = flatNotes.find((n) => n.id === tab.id);
                      if (node) void openNote(node);
                    }
                  }}
                  title={tab.path}
                  className={cn(
                    "group flex max-w-[190px] cursor-pointer items-center gap-1.5 rounded-t-md border-b-2 px-2.5 py-1 text-xs transition",
                    isActiveTab
                      ? "border-[var(--accent)] bg-[var(--bg-primary)] font-medium text-[var(--text-primary)]"
                      : "border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  )}
                >
                  <FileText className="h-3 w-3 shrink-0 text-[var(--accent-soft)]" />
                  <span className="truncate">{tab.displayName}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleCloseTab(tab.id);
                    }}
                    className="ml-0.5 rounded p-0.5 opacity-60 transition hover:bg-[var(--bg-elevated)] hover:opacity-100"
                    aria-label={`Cerrar ${tab.displayName}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Banner de reconexión o error de Drive */}
        {(authRequired || vaultError) && (
          <div className="no-print flex items-center justify-between gap-3 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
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
                  className="rounded-md bg-[var(--accent)] px-3 py-1 font-medium text-white transition hover:bg-[var(--accent-hover)]"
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

        {/* Cuerpo principal: Editor + Inspector derecho */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
            {activeNote || isLoadingNote ? (
              <EditorPane
                noteId={activeNote?.id ?? "loading"}
                noteTitle={activeNote?.displayName ?? ""}
                content={editorContent}
                viewMode={viewMode}
                isLoadingNote={isLoadingNote}
                flatNotes={flatNotes}
                scrollToHeadingRequest={scrollToHeadingRequest}
                onChange={handleEditorChange}
                onSave={handleSaveNow}
                onRenameTitle={handleRenameActiveTitle}
                onOpenWikiLink={handleOpenWikiLink}
              />
            ) : (
              <EmptyState
                onCreateNote={() => {
                  setModalError(null);
                  setModal({ type: "create-note" });
                }}
                onOpenImport={() =>
                  setImportExportState({
                    isOpen: true,
                    tab: "import",
                    droppedFiles: null,
                  })
                }
              />
            )}

            {/* Toast para enlaces [[wikilink]] hacia notas inexistentes */}
            {missingWikiToast && (
              <div className="no-print absolute bottom-5 right-5 z-20 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-3 text-xs shadow-2xl">
                <span className="text-[var(--text-primary)]">
                  La nota{" "}
                  <strong className="font-mono text-[var(--accent-soft)]">
                    [[{missingWikiToast.target}]]
                  </strong>{" "}
                  no existe en el vault.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handleCreateMissingWikiNote(missingWikiToast.target)
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 font-medium text-white transition hover:bg-[var(--accent-hover)]"
                >
                  <FilePlus className="h-3.5 w-3.5" />
                  <span>Crear nota</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMissingWikiToast(null)}
                  className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  aria-label="Cerrar notificación"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </main>

          {!isFocusMode && activeNote && (
            <RightPanel
              isOpen={isRightPanelOpen}
              content={editorContent}
              flatNotes={flatNotes}
              lastSyncedAt={lastSyncedAt}
              onClose={() => setIsRightPanelOpen(false)}
              onSelectHeading={(index) =>
                setScrollToHeadingRequest({ index, nonce: Date.now() })
              }
              onOpenWikiLink={handleOpenWikiLink}
            />
          )}
        </div>

        {/* Barra de estado inferior */}
        {!isFocusMode && (
          <footer className="no-print flex h-7 shrink-0 items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 text-[11px] text-[var(--text-muted)]">
            <div className="flex items-center gap-3">
              {activeNote ? (
                <>
                  <span>{noteStats.words} palabras</span>
                  <span className="hidden sm:inline">
                    {noteStats.chars} caracteres
                  </span>
                  <span className="hidden md:inline">
                    ~{noteStats.readingMinutes} min de lectura
                  </span>
                </>
              ) : (
                <span>Listo</span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden md:inline">
                Escribí <code className="font-mono">/</code> para bloques o{" "}
                <code className="font-mono">[[</code> para enlazar
              </span>
              <button
                type="button"
                onClick={() => setIsAppearanceOpen(true)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                title="Cambiar tema y tipografía"
              >
                <Palette className="h-3 w-3 text-[var(--accent-soft)]" />
                <span>{currentThemePreset.name}</span>
              </button>
            </div>
          </footer>
        )}
      </div>

      {/* Modales */}
      <ActionModal
        modal={modal}
        isSubmitting={isModalSubmitting}
        errorMessage={modalError}
        onClose={() => {
          if (!isModalSubmitting) setModal(null);
        }}
        onConfirm={handleConfirmModal}
      />

      <AppearanceModal
        isOpen={isAppearanceOpen}
        settings={appearance}
        onChange={handleAppearanceChange}
        onClose={() => setIsAppearanceOpen(false)}
      />

      <QuickSwitcherModal
        isOpen={isQuickSwitcherOpen}
        flatNotes={flatNotes}
        onClose={() => setIsQuickSwitcherOpen(false)}
        onSelectNote={(note) => void openNote(note)}
        onCreateNote={(suggestedTitle) => {
          setModalError(null);
          setModal({ type: "create-note", initialValue: suggestedTitle });
        }}
        onOpenImportExport={() =>
          setImportExportState({
            isOpen: true,
            tab: "import",
            droppedFiles: null,
          })
        }
        onOpenAppearance={() => setIsAppearanceOpen(true)}
        onToggleFocusMode={() => setIsFocusMode((prev) => !prev)}
        onCycleViewMode={cycleViewMode}
      />

      <ImportExportModal
        isOpen={importExportState.isOpen}
        initialTab={importExportState.tab}
        initialFiles={importExportState.droppedFiles}
        activeNote={activeNote}
        activeContent={editorContent}
        tree={tree}
        flatNotes={flatNotes}
        isDarkTheme={currentThemePreset.isDark}
        onClose={() =>
          setImportExportState((prev) => ({
            ...prev,
            isOpen: false,
            droppedFiles: null,
          }))
        }
        onImportComplete={async (lastCreated) => {
          const updatedTree = await fetchTree(true);
          if (lastCreated) {
            await openNote(lastCreated, updatedTree?.tree);
          }
        }}
      />
    </div>
  );
}
