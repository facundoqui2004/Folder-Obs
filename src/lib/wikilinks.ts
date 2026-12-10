import type { VaultNode } from "@/types/vault";
import { stripMdExtension } from "@/lib/utils";

export function normalizeWikiKey(value: string): string {
  const withoutHeading = value.split("#")[0] ?? value;
  return stripMdExtension(withoutHeading.trim()).toLowerCase();
}

/**
 * Resuelve un enlace interno [[Nombre de Nota]] o [[Carpeta/Nota]] contra las notas del vault.
 */
export function resolveWikiLink(
  target: string,
  flatNotes: VaultNode[]
): VaultNode | undefined {
  const normalized = normalizeWikiKey(target);
  if (!normalized) return undefined;

  const byRelativePath = flatNotes.find(
    (note) => stripMdExtension(note.path).toLowerCase() === normalized
  );
  if (byRelativePath) return byRelativePath;

  return flatNotes.find(
    (note) => note.displayName.trim().toLowerCase() === normalized
  );
}

function replaceWikiLinksInPlainSegment(segment: string): string {
  return segment.replace(/\[\[([^[\]]+?)\]\]/g, (fullMatch, inner: string) => {
    const [rawTarget, rawAlias] = inner.split("|");
    const target = (rawTarget ?? "").trim();
    if (!target) return fullMatch;

    const label = (rawAlias ?? rawTarget ?? "").trim().replace(/\]/g, "\\]");
    return `[${label}](#wikilink:${encodeURIComponent(target)})`;
  });
}

function replaceOutsideInlineCode(line: string): string {
  // Dividimos por tramos de código inline (`...`) para no alterar ejemplos de sintaxis.
  const parts = line.split(/(`+[^`]*`+)/g);
  return parts
    .map((part, index) =>
      index % 2 === 1 ? part : replaceWikiLinksInPlainSegment(part)
    )
    .join("");
}

/**
 * Convierte enlaces [[Nota]] o [[Nota|Alias]] a enlaces Markdown seguros (#wikilink:...)
 * respetando bloques de código cercados y spans inline.
 */
export function preprocessWikiLinks(markdown: string): string {
  const lines = markdown.split("\n");
  let activeFence: string | null = null;

  return lines
    .map((line) => {
      const fenceMatch = line.match(/^\s*(```+|~~~+)/);
      if (fenceMatch) {
        const marker = fenceMatch[1].slice(0, 3);
        if (!activeFence) {
          activeFence = marker;
        } else if (activeFence === marker) {
          activeFence = null;
        }
        return line;
      }

      if (activeFence) {
        return line;
      }

      return replaceOutsideInlineCode(line);
    })
    .join("\n");
}
