"use client";

import Image from "next/image";
import {
  AlertCircle,
  ArrowUpDown,
  CheckCircle2,
  Code2,
  Columns2,
  Command,
  Loader2,
  LogOut,
  Maximize2,
  Minimize2,
  Palette,
  PanelLeft,
  PanelRight,
  Save,
  Sparkles,
} from "lucide-react";
import type { SyncStatus, ViewMode } from "@/types/vault";
import { cn, formatRelativeTime } from "@/lib/utils";

interface TopBarProps {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  isSidebarOpen: boolean;
  isRightPanelOpen: boolean;
  isFocusMode: boolean;
  activeNoteTitle: string | null;
  activeNotePath: string | null;
  viewMode: ViewMode;
  syncStatus: SyncStatus;
  lastSyncedAt?: string;
  onToggleSidebar: () => void;
  onToggleRightPanel: () => void;
  onToggleFocusMode: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onSaveNow: () => void;
  onRenameActiveNote: () => void;
  onOpenQuickSwitcher: () => void;
  onOpenImportExport: () => void;
  onOpenAppearance: () => void;
}

const VIEW_MODE_OPTIONS: Array<{
  mode: ViewMode;
  label: string;
  icon: typeof Sparkles;
}> = [
  { mode: "visual", label: "Visual", icon: Sparkles },
  { mode: "split", label: "Dividida", icon: Columns2 },
  { mode: "source", label: "Código", icon: Code2 },
];

export function TopBar({
  user,
  isSidebarOpen,
  isRightPanelOpen,
  isFocusMode,
  activeNoteTitle,
  activeNotePath,
  viewMode,
  syncStatus,
  lastSyncedAt,
  onToggleSidebar,
  onToggleRightPanel,
  onToggleFocusMode,
  onChangeViewMode,
  onSaveNow,
  onRenameActiveNote,
  onOpenQuickSwitcher,
  onOpenImportExport,
  onOpenAppearance,
}: TopBarProps) {
  const userInitial = (user?.name || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <header className="no-print flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3">
      {/* Izquierda: toggle sidebar + título de nota */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className={cn(
            "rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]",
            isSidebarOpen && !isFocusMode && "md:hidden"
          )}
          title="Mostrar barra lateral"
          aria-label="Mostrar barra lateral"
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        {activeNoteTitle ? (
          <button
            type="button"
            onClick={onRenameActiveNote}
            title={
              activeNotePath
                ? `${activeNotePath} (clic para renombrar)`
                : "Clic para renombrar"
            }
            className="flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-left transition hover:bg-[var(--bg-hover)]"
          >
            <span className="truncate text-sm font-medium text-[var(--text-primary)]">
              {activeNoteTitle}
            </span>
            <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
              .md
            </span>
          </button>
        ) : (
          <span className="px-1 text-xs text-[var(--text-muted)]">
            Espacio de trabajo
          </span>
        )}
      </div>

      {/* Derecha: sync + modo editor + acciones rápidas + usuario */}
      <div className="flex shrink-0 items-center gap-1.5">
        {activeNoteTitle && (
          <>
            <SyncBadge
              status={syncStatus}
              lastSyncedAt={lastSyncedAt}
              onRetry={onSaveNow}
            />

            {/* Selector de vista */}
            <div
              className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5 sm:flex"
              role="group"
              aria-label="Modo de edición"
            >
              {VIEW_MODE_OPTIONS.map(({ mode, label, icon: Icon }) => {
                const selected = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeViewMode(mode)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition",
                      selected
                        ? "bg-[var(--accent)] text-white"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    )}
                    title={`${label} (Ctrl/Cmd + E)`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Selector compacto en móviles */}
            <button
              type="button"
              onClick={() => {
                const next: Record<ViewMode, ViewMode> = {
                  visual: "split",
                  split: "source",
                  source: "visual",
                };
                onChangeViewMode(next[viewMode]);
              }}
              className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs text-[var(--text-primary)] sm:hidden"
              title="Cambiar modo de edición"
            >
              {viewMode === "visual" && <Sparkles className="h-3.5 w-3.5" />}
              {viewMode === "split" && <Columns2 className="h-3.5 w-3.5" />}
              {viewMode === "source" && <Code2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={onSaveNow}
              disabled={syncStatus === "saving"}
              title="Guardar ahora (Ctrl/Cmd + S)"
              aria-label="Guardar nota en Google Drive"
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition",
                syncStatus === "unsaved"
                  ? "border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Guardar</span>
            </button>
          </>
        )}

        {/* Herramientas rápidas UX/UI */}
        <div className="flex items-center gap-0.5 border-l border-[var(--border-subtle)] pl-1.5">
          <button
            type="button"
            onClick={onOpenQuickSwitcher}
            title="Paleta rápida (Ctrl/Cmd + P)"
            aria-label="Paleta rápida"
            className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Command className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenImportExport}
            title="Importar / Exportar (.md, .html, PDF, .zip)"
            aria-label="Importar o exportar"
            className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenAppearance}
            title="Apariencia y temas"
            aria-label="Apariencia y temas"
            className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Palette className="h-4 w-4" />
          </button>

          {activeNoteTitle && (
            <>
              <button
                type="button"
                onClick={onToggleRightPanel}
                title="Panel de esquema y enlaces"
                aria-label="Panel de esquema y enlaces"
                className={cn(
                  "hidden rounded-md p-1.5 transition lg:inline-flex",
                  isRightPanelOpen
                    ? "bg-[var(--accent-tint)] text-[var(--accent-soft)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                )}
              >
                <PanelRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onToggleFocusMode}
                title={
                  isFocusMode
                    ? "Salir de modo enfoque"
                    : "Modo enfoque (sin distracciones)"
                }
                aria-label="Modo enfoque"
                className={cn(
                  "rounded-md p-1.5 transition",
                  isFocusMode
                    ? "bg-[var(--accent-tint)] text-[var(--accent-soft)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                )}
              >
                {isFocusMode ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </>
          )}
        </div>

        {/* Usuario y cierre de sesión */}
        <div className="flex items-center gap-1.5 border-l border-[var(--border-subtle)] pl-2">
          {user?.image ? (
            <Image
              src={user.image}
              alt={user.name || "Usuario"}
              width={26}
              height={26}
              className="h-6 w-6 rounded-full border border-[var(--border-subtle)] object-cover"
            />
          ) : (
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--accent-tint)] text-[11px] font-semibold text-[var(--accent-soft)]"
              title={user?.email || undefined}
            >
              {userInitial}
            </div>
          )}

          <button
            type="button"
            onClick={async () => {
              const { signOut } = await import("next-auth/react");
              await signOut({ callbackUrl: "/" });
            }}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

function SyncBadge({
  status,
  lastSyncedAt,
  onRetry,
}: {
  status: SyncStatus;
  lastSyncedAt?: string;
  onRetry: () => void;
}) {
  if (status === "saving") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] text-[var(--accent-soft)]">
        <Loader2 className="h-3 w-3 animate-spin" />
        <span className="hidden sm:inline">Guardando...</span>
      </span>
    );
  }

  if (status === "error") {
    return (
      <button
        type="button"
        onClick={onRetry}
        className="flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] text-red-400 transition hover:bg-red-500/25"
        title="Error de conexión. Hacé clic para reintentar."
      >
        <AlertCircle className="h-3 w-3" />
        <span className="hidden sm:inline">Error</span>
      </button>
    );
  }

  if (status === "unsaved") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-400">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span className="hidden sm:inline">Sin guardar</span>
      </span>
    );
  }

  const timeLabel = formatRelativeTime(lastSyncedAt);

  return (
    <span
      className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-[11px] text-[var(--text-muted)]"
      title={timeLabel ? `Sincronizado ${timeLabel}` : "Sincronizado con Drive"}
    >
      <CheckCircle2 className="h-3 w-3 text-emerald-500" />
      <span className="hidden lg:inline">Sincronizado</span>
    </span>
  );
}
