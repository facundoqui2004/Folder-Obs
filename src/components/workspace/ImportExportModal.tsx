"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Download,
  FileCode,
  FileDown,
  FileText,
  FolderOpen,
  Loader2,
  Printer,
  Upload,
  X,
} from "lucide-react";
import type { NoteDocument, VaultNode } from "@/types/vault";
import { cn } from "@/lib/utils";
import {
  exportNoteAsHtml,
  exportNoteAsMarkdown,
  exportNoteAsPdf,
  exportVaultAsZip,
  parseImportFiles,
  type ParsedImportEntry,
} from "@/lib/import-export";

interface ImportExportModalProps {
  isOpen: boolean;
  initialTab: "import" | "export";
  initialFiles: File[] | null;
  activeNote: NoteDocument | null;
  activeContent: string;
  tree: VaultNode[];
  flatNotes: VaultNode[];
  isDarkTheme: boolean;
  onClose: () => void;
  onImportComplete: (lastCreatedNote?: VaultNode) => Promise<void> | void;
}

interface FolderOption {
  id: string;
  path: string;
}

function collectFolders(
  nodes: VaultNode[],
  acc: FolderOption[] = []
): FolderOption[] {
  for (const node of nodes) {
    if (node.isFolder) {
      acc.push({ id: node.id, path: node.path });
      if (node.children) collectFolders(node.children, acc);
    }
  }
  return acc;
}

export function ImportExportModal({
  isOpen,
  initialTab,
  initialFiles,
  activeNote,
  activeContent,
  tree,
  flatNotes,
  isDarkTheme,
  onClose,
  onImportComplete,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<"import" | "export">(initialTab);
  const [pendingEntries, setPendingEntries] = useState<ParsedImportEntry[]>([]);
  const [targetFolderId, setTargetFolderId] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);

  const [isWorking, setIsWorking] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const folderOptions = useMemo(() => collectFolders(tree), [tree]);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setStatusMessage(null);
    setErrorMessage(null);
    setProgress(null);

    if (initialFiles && initialFiles.length > 0) {
      void handleFilesSelected(initialFiles);
    } else {
      setPendingEntries([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, initialFiles]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isWorking) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, isWorking, onClose]);

  if (!isOpen) return null;

  const handleFilesSelected = async (files: FileList | File[]) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const parsed = await parseImportFiles(files);
      if (parsed.length === 0) {
        setErrorMessage(
          "No se encontraron archivos .md, .markdown o .txt válidos."
        );
        return;
      }
      setPendingEntries(parsed);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No se pudieron leer los archivos seleccionados."
      );
    }
  };

  const handleStartImport = async () => {
    if (pendingEntries.length === 0 || isWorking) return;
    setIsWorking(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setProgress({ done: 0, total: pendingEntries.length });

    try {
      // Mapa de ruta relativa -> folderId en Drive para evitar duplicar carpetas
      const folderCache = new Map<string, string>();
      const baseFolder = folderOptions.find((f) => f.id === targetFolderId);
      const basePrefix = baseFolder ? `${baseFolder.path}/` : "";

      for (const f of folderOptions) {
        folderCache.set(f.path, f.id);
      }

      const ensureFolderPath = async (
        dirSegments: string[]
      ): Promise<string | undefined> => {
        let parentId: string | undefined = targetFolderId || undefined;
        let currentRel = basePrefix;

        for (const seg of dirSegments) {
          currentRel = currentRel ? `${currentRel}${seg}` : seg;
          const existingId = folderCache.get(currentRel);
          if (existingId) {
            parentId = existingId;
            currentRel = `${currentRel}/`;
            continue;
          }

          const res = await fetch("/api/drive/folders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: seg,
              parentId,
            }),
          });
          if (!res.ok) {
            throw new Error(`No se pudo crear la carpeta "${seg}".`);
          }
          const createdFolder = (await res.json()) as VaultNode;
          folderCache.set(currentRel, createdFolder.id);
          parentId = createdFolder.id;
          currentRel = `${currentRel}/`;
        }

        return parentId;
      };

      let lastCreated: VaultNode | undefined;

      for (let i = 0; i < pendingEntries.length; i++) {
        const entry = pendingEntries[i];
        const parts = entry.relativePath.split("/").filter(Boolean);
        const fileName = parts.pop() ?? "Nota.md";
        const parentId = await ensureFolderPath(parts);

        const res = await fetch("/api/drive/files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: fileName,
            parentId,
            content: entry.content,
          }),
        });
        if (!res.ok) {
          throw new Error(`Error al importar "${entry.relativePath}".`);
        }
        lastCreated = (await res.json()) as VaultNode;
        setProgress({ done: i + 1, total: pendingEntries.length });
      }

      setStatusMessage(
        `Se importaron ${pendingEntries.length} ${
          pendingEntries.length === 1 ? "nota" : "notas"
        } a Google Drive.`
      );
      setPendingEntries([]);
      await onImportComplete(lastCreated);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Ocurrió un error durante la importación."
      );
    } finally {
      setIsWorking(false);
    }
  };

  const handleExportZip = async () => {
    if (flatNotes.length === 0 || isWorking) return;
    setIsWorking(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await exportVaultAsZip(flatNotes, (done, total) => {
        setProgress({ done, total });
      });
      setStatusMessage(
        `Backup .zip generado con ${flatNotes.length} notas.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No se pudo generar el archivo .zip."
      );
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!isWorking) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Importar y exportar notas"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Tabs */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1">
            <button
              type="button"
              onClick={() => setTab("import")}
              disabled={isWorking}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                tab === "import"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("export")}
              disabled={isWorking}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition",
                tab === "export"
                  ? "bg-[var(--accent)] text-white"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isWorking}
            className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-40"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          {tab === "import" ? (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    void handleFilesSelected(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition",
                  isDragging
                    ? "border-[var(--accent)] bg-[var(--accent-tint)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--accent-soft)]"
                )}
              >
                <Upload className="mb-2.5 h-7 w-7 text-[var(--accent-soft)]" />
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Arrastrá archivos aquí o hacé clic para elegir
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Soporta notas <code className="font-mono">.md</code>,{" "}
                  <code className="font-mono">.txt</code> o un vault completo
                  comprimido en <code className="font-mono">.zip</code>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".md,.markdown,.txt,.zip"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      void handleFilesSelected(e.target.files);
                    }
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-soft)]" />
                  <span>Carpeta de destino en Drive</span>
                </label>
                <select
                  value={targetFolderId}
                  onChange={(e) => setTargetFolderId(e.target.value)}
                  disabled={isWorking}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                >
                  <option value="">MyMarkdownVault (raíz)</option>
                  {folderOptions.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.path}
                    </option>
                  ))}
                </select>
              </div>

              {pendingEntries.length > 0 && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      {pendingEntries.length}{" "}
                      {pendingEntries.length === 1
                        ? "archivo listo"
                        : "archivos listos"}{" "}
                      para importar
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingEntries([])}
                      disabled={isWorking}
                      className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      Limpiar
                    </button>
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {pendingEntries.map((entry, idx) => (
                      <div
                        key={`${entry.relativePath}-${idx}`}
                        className="flex items-center gap-2 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)]"
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" />
                        <span className="truncate">{entry.relativePath}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleStartImport}
                  disabled={pendingEntries.length === 0 || isWorking}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isWorking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {isWorking
                      ? "Importando a Google Drive..."
                      : "Importar notas al Vault"}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Exportar nota activa */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Nota actual
                  {activeNote ? `: ${activeNote.displayName}` : ""}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <ExportCard
                    icon={FileDown}
                    title="Markdown (.md)"
                    description="Archivo puro compatible con Obsidian"
                    disabled={!activeNote || isWorking}
                    onClick={() => {
                      if (activeNote) {
                        exportNoteAsMarkdown(activeNote, activeContent);
                      }
                    }}
                  />
                  <ExportCard
                    icon={FileCode}
                    title="Página (.html)"
                    description="Documento web estilizado autónomo"
                    disabled={!activeNote || isWorking}
                    onClick={() => {
                      if (activeNote) {
                        exportNoteAsHtml(
                          activeNote,
                          activeContent,
                          isDarkTheme
                        );
                      }
                    }}
                  />
                  <ExportCard
                    icon={Printer}
                    title="PDF / Imprimir"
                    description="Vista limpia lista para guardar en PDF"
                    disabled={!activeNote || isWorking}
                    onClick={() => {
                      onClose();
                      window.setTimeout(() => exportNoteAsPdf(), 120);
                    }}
                  />
                </div>
              </div>

              {/* Exportar todo el vault */}
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Backup completo del Vault
                </h3>
                <button
                  type="button"
                  onClick={handleExportZip}
                  disabled={flatNotes.length === 0 || isWorking}
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 text-left transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-tint)] text-[var(--accent-soft)]">
                      <Archive className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-medium text-[var(--text-primary)]">
                        Descargar MyMarkdownVault (.zip)
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        Incluye todas tus {flatNotes.length}{" "}
                        {flatNotes.length === 1 ? "nota" : "notas"} y carpetas
                        de Google Drive
                      </div>
                    </div>
                  </div>
                  {isWorking ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent-soft)]" />
                  ) : (
                    <Download className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  )}
                </button>
              </div>
            </>
          )}

          {/* Barra de progreso */}
          {progress && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                <span>Procesando archivos...</span>
                <span>
                  {progress.done} / {progress.total}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-primary)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-200"
                  style={{
                    width: `${
                      progress.total > 0
                        ? Math.round((progress.done / progress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {statusMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ExportCard({
  icon: Icon,
  title,
  description,
  disabled,
  onClick,
}: {
  icon: typeof FileDown;
  title: string;
  description: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex flex-col items-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 text-left transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-45"
    >
      <Icon className="mb-2 h-4 w-4 text-[var(--accent-soft)]" />
      <div className="text-xs font-semibold text-[var(--text-primary)]">
        {title}
      </div>
      <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
        {description}
      </div>
    </button>
  );
}
