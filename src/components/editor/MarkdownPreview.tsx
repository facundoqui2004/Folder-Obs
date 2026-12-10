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
    <div className="h-full overflow-y-auto bg-[#1e1e1e] px-7 py-6">
      <article className="obsidian-prose mx-auto max-w-[780px] pb-20">
        {processedMarkdown.trim().length === 0 ? (
          <p className="italic text-[#6c6e75]">
            Esta nota todavía no tiene contenido. Empezá a escribir en el modo
            Edición.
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
                        "inline font-medium underline underline-offset-4 transition",
                        matchedNote
                          ? "text-[#a78bfa] decoration-[#7c3aed]/60 hover:text-[#c4b5fd]"
                          : "text-[#a78bfa]/75 decoration-dashed decoration-[#a78bfa]/40 hover:text-[#c4b5fd]"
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
                    className="text-[#a78bfa] underline decoration-[#a78bfa]/45 underline-offset-4 hover:text-[#c4b5fd]"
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
