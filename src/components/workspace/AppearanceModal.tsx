"use client";

import { useEffect } from "react";
import { Check, Palette, RotateCcw, X } from "lucide-react";
import {
  ACCENTS,
  DEFAULT_APPEARANCE,
  THEMES,
  type AppearanceSettings,
  type EditorWidthId,
  type FontFamilyId,
  type FontSizeId,
} from "@/lib/themes";
import { cn } from "@/lib/utils";

interface AppearanceModalProps {
  isOpen: boolean;
  settings: AppearanceSettings;
  onChange: (next: AppearanceSettings) => void;
  onClose: () => void;
}

export function AppearanceModal({
  isOpen,
  settings,
  onChange,
  onClose,
}: AppearanceModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const fontOptions: Array<{ id: FontFamilyId; label: string; sample: string }> =
    [
      { id: "sans", label: "Sans (Inter)", sample: "Aa" },
      { id: "serif", label: "Serif (Editorial)", sample: "Aa" },
      { id: "mono", label: "Mono (Código)", sample: "Aa" },
    ];

  const sizeOptions: Array<{ id: FontSizeId; label: string }> = [
    { id: "sm", label: "Compacto" },
    { id: "md", label: "Normal" },
    { id: "lg", label: "Grande" },
  ];

  const widthOptions: Array<{ id: EditorWidthId; label: string }> = [
    { id: "centered", label: "Centrado (Obsidian)" },
    { id: "full", label: "Ancho completo" },
  ];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Apariencia y temas"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[var(--accent-soft)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Apariencia y Temas
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange(DEFAULT_APPEARANCE)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Restablecer valores por defecto"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restablecer</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Cerrar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
          {/* Selector de temas */}
          <div>
            <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Tema de color
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {THEMES.map((theme) => {
                const selected = settings.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onChange({ ...settings, theme: theme.id })}
                    className={cn(
                      "flex flex-col overflow-hidden rounded-xl border text-left transition",
                      selected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                        : "border-[var(--border-subtle)] hover:border-[var(--text-muted)]"
                    )}
                  >
                    {/* Mini preview del layout */}
                    <div
                      className="flex h-12 w-full border-b"
                      style={{
                        backgroundColor: theme.swatches.bg,
                        borderColor: theme.swatches.border,
                      }}
                    >
                      <div
                        className="h-full w-6 border-r"
                        style={{
                          backgroundColor: theme.swatches.sidebar,
                          borderColor: theme.swatches.border,
                        }}
                      />
                      <div className="flex flex-1 flex-col justify-center gap-1 px-2.5">
                        <span
                          className="h-1.5 w-10 rounded-full"
                          style={{ backgroundColor: theme.swatches.text }}
                        />
                        <span
                          className="h-1.5 w-14 rounded-full opacity-45"
                          style={{ backgroundColor: theme.swatches.text }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-[var(--bg-primary)] px-2.5 py-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {theme.name}
                        </div>
                        <div className="truncate text-[10px] text-[var(--text-muted)]">
                          {theme.description}
                        </div>
                      </div>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color de acento */}
          <div>
            <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Color de acento
            </div>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((accent) => {
                const selected = settings.accent === accent.id;
                return (
                  <button
                    key={accent.id}
                    type="button"
                    onClick={() => onChange({ ...settings, accent: accent.id })}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--text-muted)]"
                    )}
                  >
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: accent.hex }}
                    />
                    <span>{accent.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tipografía, tamaño y ancho */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tipografía de lectura
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {fontOptions.map((font) => (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() =>
                      onChange({ ...settings, fontFamily: font.id })
                    }
                    className={cn(
                      "rounded-lg border px-2 py-2 text-center transition",
                      settings.fontFamily === font.id
                        ? "border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <div
                      className={cn(
                        "text-sm font-semibold",
                        font.id === "serif"
                          ? "font-serif"
                          : font.id === "mono"
                            ? "font-mono"
                            : "font-sans"
                      )}
                    >
                      {font.sample}
                    </div>
                    <div className="mt-0.5 text-[10px]">
                      {font.label.split(" ")[0]}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Tamaño del texto
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {sizeOptions.map((size) => (
                  <button
                    key={size.id}
                    type="button"
                    onClick={() => onChange({ ...settings, fontSize: size.id })}
                    className={cn(
                      "rounded-lg border px-2 py-2.5 text-xs font-medium transition",
                      settings.fontSize === size.id
                        ? "border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {size.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Ancho del documento
            </div>
            <div className="grid grid-cols-2 gap-2">
              {widthOptions.map((width) => (
                <button
                  key={width.id}
                  type="button"
                  onClick={() =>
                    onChange({ ...settings, editorWidth: width.id })
                  }
                  className={cn(
                    "rounded-lg border px-3 py-2 text-xs font-medium transition",
                    settings.editorWidth === width.id
                      ? "border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-primary)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {width.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
