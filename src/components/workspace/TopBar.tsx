"use client";

import Image from "next/image";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  Columns2,
  Eye,
  Loader2,
  LogOut,
  PanelLeft,
  Save,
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
  activeNoteTitle: string | null;
  activeNotePath: string | null;
  viewMode: ViewMode;
  syncStatus: SyncStatus;
  lastSyncedAt?: string;
  onToggleSidebar: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onSaveNow: () => void;
  onRenameActiveNote: () => void;
}

const VIEW_MODE_OPTIONS: Array<{
  mode: ViewMode;
  label: string;
  icon: typeof Code2;
}> = [
  { mode: "edit", label: "Edición", icon: Code2 },
  { mode: "split", label: "Dividida", icon: Columns2 },
  { mode: "preview", label: "Vista Previa", icon: Eye },
];

export function TopBar({
  user,
  isSidebarOpen,
  activeNoteTitle,
  activeNotePath,
  viewMode,
  syncStatus,
  lastSyncedAt,
  onToggleSidebar,
  onChangeViewMode,
  onSaveNow,
  onRenameActiveNote,
}: TopBarProps) {
  const userInitial = (user?.name || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#333333] bg-[#252525] px-3">
      {/* Izquierda: toggle sidebar + título de nota */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleSidebar}
          className={cn(
            "rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white",
            isSidebarOpen && "md:hidden"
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
            className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1 text-left transition hover:bg-[#2f2f32]"
          >
            <span className="truncate text-sm font-medium text-[#dcddde]">
              {activeNoteTitle}
            </span>
            <span className="hidden text-xs text-[#6c6e75] sm:inline">.md</span>
          </button>
        ) : (
          <span className="px-1 text-xs text-[#8b8d94]">
            Espacio de trabajo
          </span>
        )}
      </div>

      {/* Centro/Derecha: modos de vista + estado de sync + guardar + usuario */}
      <div className="flex shrink-0 items-center gap-2">
        {activeNoteTitle && (
          <>
            {/* Indicador discreto de sincronización */}
            <SyncBadge
              status={syncStatus}
              lastSyncedAt={lastSyncedAt}
              onRetry={onSaveNow}
            />

            {/* Selector de vista */}
            <div
              className="hidden items-center rounded-lg border border-[#333333] bg-[#1e1e1e] p-0.5 sm:flex"
              role="group"
              aria-label="Modo de visualización"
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
                        ? "bg-[#7c3aed] text-white"
                        : "text-[#8b8d94] hover:text-[#dcddde]"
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
                  edit: "split",
                  split: "preview",
                  preview: "edit",
                };
                onChangeViewMode(next[viewMode]);
              }}
              className="flex items-center gap-1 rounded-md border border-[#333333] bg-[#1e1e1e] px-2 py-1 text-xs text-[#dcddde] sm:hidden"
              title="Cambiar vista"
            >
              {viewMode === "edit" && <Code2 className="h-3.5 w-3.5" />}
              {viewMode === "split" && <Columns2 className="h-3.5 w-3.5" />}
              {viewMode === "preview" && <Eye className="h-3.5 w-3.5" />}
            </button>

            {/* Botón de guardado manual */}
            <button
              type="button"
              onClick={onSaveNow}
              disabled={syncStatus === "saving"}
              title="Guardar ahora (Ctrl/Cmd + S)"
              aria-label="Guardar nota en Google Drive"
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
                syncStatus === "unsaved"
                  ? "border-[#7c3aed]/60 bg-[#7c3aed]/20 text-[#c4b5fd] hover:bg-[#7c3aed]/30"
                  : "border-[#333333] bg-[#1e1e1e] text-[#8b8d94] hover:text-[#dcddde]"
              )}
            >
              <Save className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Guardar</span>
            </button>
          </>
        )}

        {/* Usuario y cierre de sesión */}
        <div className="ml-1 flex items-center gap-2 border-l border-[#333333] pl-2.5">
          {user?.image ? (
            <Image
              src={user.image}
              alt={user.name || "Usuario"}
              width={26}
              height={26}
              className="h-6 w-6 rounded-full border border-[#333333] object-cover"
            />
          ) : (
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7c3aed]/25 text-[11px] font-semibold text-[#c4b5fd]"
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
            className="rounded-md p-1.5 text-[#8b8d94] transition hover:bg-[#333333] hover:text-white"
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
      <span className="flex items-center gap-1.5 rounded-full border border-[#333333] bg-[#1e1e1e] px-2.5 py-1 text-[11px] text-[#c4b5fd]">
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
        className="flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-[11px] text-red-300 transition hover:bg-red-500/25"
        title="Error de conexión. Hacé clic para reintentar."
      >
        <AlertCircle className="h-3 w-3" />
        <span className="hidden sm:inline">Error de conexión</span>
      </button>
    );
  }

  if (status === "unsaved") {
    return (
      <span className="flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        <span className="hidden sm:inline">Sin guardar</span>
      </span>
    );
  }

  const timeLabel = formatRelativeTime(lastSyncedAt);

  return (
    <span
      className="flex items-center gap-1.5 rounded-full border border-[#333333] bg-[#1e1e1e] px-2.5 py-1 text-[11px] text-[#8b8d94]"
      title={timeLabel ? `Sincronizado ${timeLabel}` : "Sincronizado con Drive"}
    >
      <CheckCircle2 className="h-3 w-3 text-emerald-400" />
      <span className="hidden md:inline">Sincronizado con Drive</span>
    </span>
  );
}
