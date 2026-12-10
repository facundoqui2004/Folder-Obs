"use client";

import { useMemo } from "react";
import {
  Clock,
  Hash,
  Link2,
  PanelRightClose,
  Plus,
} from "lucide-react";
import type { VaultNode } from "@/types/vault";
import {
  computeNoteStats,
  extractOutgoingWikiLinks,
  extractOutline,
} from "@/lib/markdown-codec";
import { resolveWikiLink } from "@/lib/wikilinks";
import { cn, formatRelativeTime } from "@/lib/utils";

interface RightPanelProps {
  isOpen: boolean;
  content: string;
  flatNotes: VaultNode[];
  lastSyncedAt?: string;
  onClose: () => void;
  onSelectHeading: (headingIndex: number) => void;
  onOpenWikiLink: (target: string) => void;
}

export function RightPanel({
  isOpen,
  content,
  flatNotes,
  lastSyncedAt,
  onClose,
  onSelectHeading,
  onOpenWikiLink,
}: RightPanelProps) {
  const outline = useMemo(() => extractOutline(content), [content]);
  const outgoingLinks = useMemo(
    () => extractOutgoingWikiLinks(content),
    [content]
  );
  const stats = useMemo(() => computeNoteStats(content), [content]);

  if (!isOpen) return null;

  return (
    <aside
      className="no-print hidden h-full w-64 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-secondary)] lg:flex"
      aria-label="Inspector de nota"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-3.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Inspector
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Ocultar inspector"
          aria-label="Ocultar inspector"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3.5 text-xs">
        {/* Esquema de encabezados */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Hash className="h-3.5 w-3.5 text-[var(--accent-soft)]" />
            <span>Esquema</span>
          </div>
          {outline.length === 0 ? (
            <p className="text-[11px] italic text-[var(--text-muted)]">
              Agregá encabezados H1–H4 para ver el índice aquí.
            </p>
          ) : (
            <div className="space-y-0.5">
              {outline.map((heading) => (
                <button
                  key={`${heading.index}-${heading.text}`}
                  type="button"
                  onClick={() => onSelectHeading(heading.index)}
                  style={{ paddingLeft: `${8 + (heading.level - 1) * 10}px` }}
                  className="block w-full truncate rounded-md py-1 pr-2 text-left text-[12px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  title={heading.text}
                >
                  {heading.text}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Enlaces internos salientes */}
        <section className="border-t border-[var(--border-subtle)] pt-4">
          <div className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Link2 className="h-3.5 w-3.5 text-[var(--accent-soft)]" />
            <span>Enlaces [[...]] ({outgoingLinks.length})</span>
          </div>
          {outgoingLinks.length === 0 ? (
            <p className="text-[11px] italic text-[var(--text-muted)]">
              Sin enlaces internos todavía. Escribí{" "}
              <code className="font-mono">[[</code> para enlazar una nota.
            </p>
          ) : (
            <div className="space-y-1">
              {outgoingLinks.map((target) => {
                const exists = Boolean(resolveWikiLink(target, flatNotes));
                return (
                  <button
                    key={target}
                    type="button"
                    onClick={() => onOpenWikiLink(target)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-[var(--bg-hover)]",
                      exists
                        ? "text-[var(--accent-soft)]"
                        : "text-[var(--text-muted)]"
                    )}
                    title={
                      exists
                        ? `Abrir "${target}"`
                        : `Nota no creada. Clic para crear "${target}"`
                    }
                  >
                    <span className="truncate">{target}</span>
                    {!exists && <Plus className="h-3 w-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Estadísticas */}
        <section className="border-t border-[var(--border-subtle)] pt-4">
          <div className="mb-2 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5 text-[var(--accent-soft)]" />
            <span>Estadísticas</span>
          </div>
          <dl className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2.5 text-[11px]">
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Palabras</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {stats.words}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Caracteres</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {stats.chars}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Lectura aprox.</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                ~{stats.readingMinutes} min
              </dd>
            </div>
            {lastSyncedAt && (
              <div className="flex justify-between border-t border-[var(--border-subtle)] pt-1.5">
                <dt className="text-[var(--text-muted)]">Sincronizado</dt>
                <dd className="font-medium text-[var(--text-secondary)]">
                  {formatRelativeTime(lastSyncedAt)}
                </dd>
              </div>
            )}
          </dl>
        </section>
      </div>
    </aside>
  );
}
