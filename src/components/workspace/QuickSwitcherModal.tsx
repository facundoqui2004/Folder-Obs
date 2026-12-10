"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  Eye,
  FilePlus,
  FileText,
  Maximize2,
  Palette,
  Search,
} from "lucide-react";
import type { VaultNode } from "@/types/vault";
import { cn } from "@/lib/utils";

interface QuickSwitcherModalProps {
  isOpen: boolean;
  flatNotes: VaultNode[];
  onClose: () => void;
  onSelectNote: (note: VaultNode) => void;
  onCreateNote: (suggestedTitle?: string) => void;
  onOpenImportExport: () => void;
  onOpenAppearance: () => void;
  onToggleFocusMode: () => void;
  onCycleViewMode: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  icon: typeof FileText;
  action: () => void;
}

export function QuickSwitcherModal({
  isOpen,
  flatNotes,
  onClose,
  onSelectNote,
  onCreateNote,
  onOpenImportExport,
  onOpenAppearance,
  onToggleFocusMode,
  onCycleViewMode,
}: QuickSwitcherModalProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const noteItems: PaletteItem[] = flatNotes
      .filter(
        (note) =>
          !q ||
          note.displayName.toLowerCase().includes(q) ||
          note.path.toLowerCase().includes(q)
      )
      .slice(0, 12)
      .map((note) => ({
        id: `note-${note.id}`,
        label: note.displayName,
        subtitle: note.path,
        icon: FileText,
        action: () => {
          onSelectNote(note);
          onClose();
        },
      }));

    const commandItems: PaletteItem[] = [
      {
        id: "cmd-new",
        label: q ? `Crear nota "${query.trim()}"` : "Crear nueva nota",
        subtitle: "Acción rápida",
        icon: FilePlus,
        action: () => {
          onClose();
          onCreateNote(query.trim() || undefined);
        },
      },
      {
        id: "cmd-import-export",
        label: "Importar o exportar notas / backup .zip",
        subtitle: "Gestión de archivos",
        icon: ArrowUpDown,
        action: () => {
          onClose();
          onOpenImportExport();
        },
      },
      {
        id: "cmd-appearance",
        label: "Cambiar tema y apariencia",
        subtitle: "Temas, color de acento y tipografía",
        icon: Palette,
        action: () => {
          onClose();
          onOpenAppearance();
        },
      },
      {
        id: "cmd-view",
        label: "Alternar modo de editor (Visual / Dividida / Código)",
        subtitle: "Atajo: Ctrl/Cmd + E",
        icon: Eye,
        action: () => {
          onCycleViewMode();
          onClose();
        },
      },
      {
        id: "cmd-focus",
        label: "Alternar modo Enfoque (Zen)",
        subtitle: "Ocultar paneles para escribir sin distracciones",
        icon: Maximize2,
        action: () => {
          onToggleFocusMode();
          onClose();
        },
      },
    ].filter(
      (cmd) =>
        !q ||
        cmd.id === "cmd-new" ||
        cmd.label.toLowerCase().includes(q) ||
        cmd.subtitle.toLowerCase().includes(q)
    );

    return [...noteItems, ...commandItems];
  }, [
    flatNotes,
    onClose,
    onCreateNote,
    onCycleViewMode,
    onOpenAppearance,
    onOpenImportExport,
    onSelectNote,
    onToggleFocusMode,
    query,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (items.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      items[activeIndex]?.action();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buscador rápido de notas y comandos"
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent-soft)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ir a una nota o ejecutar un comando..."
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 space-y-0.5 overflow-y-auto p-2">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const selected = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                onMouseEnter={() => setActiveIndex(idx)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition",
                  selected
                    ? "bg-[var(--accent-tint)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0 text-[var(--accent-soft)]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {item.label}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-muted)]">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
