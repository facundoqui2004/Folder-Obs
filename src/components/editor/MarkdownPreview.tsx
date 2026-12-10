"use client";

import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { VaultNode } from "@/types/vault";
import { preprocessWikiLinks, resolveWikiLink } from "@/lib/wikilinks";
import { cn } from "@/lib/utils";

interface MarkdownPreviewProps {
  content: string;
  flatNotes: VaultNode[];
  onOpenWikiLink: (target: string) => void;
}

export function MarkdownPreview({
  content,
  flatNotes,
  onOpenWikiLink,
}: MarkdownPreviewProps) {
  const processedMarkdown = useMemo(
    () => preprocessWikiLinks(content),
    [content]
  );

  return (
    <div className="print-area h-full overflow-y-auto bg-[var(--bg-primary)] px-7 py-6">
      <article
        className="obsidian-prose mx-auto pb-20"
        style={{ maxWidth: "var(--editor-max-width)" }}
      >
        {processedMarkdown.trim().length === 0 ? (
          <p className="italic text-[var(--text-muted)]">
            Esta nota todavía no tiene contenido.
          </p>
        ) : (
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a({ href = "", children }) {
                if (href.startsWith("#wikilink:")) {
                  const target = decodeURIComponent(
                    href.slice("#wikilink:".length)
                  );
                  const matchedNote = resolveWikiLink(target, flatNotes);
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenWikiLink(target)}
                      title={
                        matchedNote
                          ? `Abrir nota: ${matchedNote.path}`
                          : `Nota no encontrada (${target}). Hacé clic para crearla.`
                      }
                      className={cn(
                        "inline rounded bg-[var(--accent-tint)] px-1.5 py-0.5 font-medium text-[var(--accent-soft)] underline decoration-[var(--accent)] underline-offset-4 transition hover:brightness-110",
                        !matchedNote && "decoration-dashed opacity-85"
                      )}
                    >
                      {children}
                    </button>
                  );
                }

                return (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--accent-soft)] underline decoration-[var(--accent)] underline-offset-4 hover:brightness-110"
                  >
                    {children}
                  </a>
                );
              },
              ul({ children, className }) {
                return (
                  <ul
                    className={cn(
                      "my-3 space-y-1 pl-6",
                      className?.includes("contains-task-list")
                        ? "contains-task-list list-none pl-1"
                        : "list-disc"
                    )}
                  >
                    {children}
                  </ul>
                );
              },
              ol({ children }) {
                return (
                  <ol className="my-3 list-decimal space-y-1 pl-6">
                    {children}
                  </ol>
                );
              },
            }}
          >
            {processedMarkdown}
          </ReactMarkdown>
        )}
      </article>
    </div>
  );
}
