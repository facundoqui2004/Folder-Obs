import { marked } from "marked";
import TurndownService from "turndown";

export interface OutlineHeading {
  level: number;
  text: string;
  index: number;
}

export interface NoteStats {
  words: number;
  chars: number;
  readingMinutes: number;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function transformInlineExtensions(segment: string): string {
  // ==resaltado== -> <mark>resaltado</mark>
  const withMarks = segment.replace(/==([^=\n]+?)==/g, "<mark>$1</mark>");

  // [[Nota]] o [[Nota|Alias]] -> <a href="#wikilink:..." data-wikilink="..." class="obsidian-wikilink">...</a>
  return withMarks.replace(/\[\[([^[\]]+?)\]\]/g, (full, inner: string) => {
    const [rawTarget, rawAlias] = inner.split("|");
    const target = (rawTarget ?? "").trim();
    if (!target) return full;
    const label = (rawAlias ?? rawTarget ?? "").trim();
    return `<a href="#wikilink:${encodeURIComponent(target)}" data-wikilink="${escapeHtmlAttr(target)}" class="obsidian-wikilink">${escapeHtmlText(label)}</a>`;
  });
}

function preprocessMarkdownExtensions(markdown: string): string {
  const lines = markdown.split("\n");
  let activeFence: string | null = null;

  return lines
    .map((line) => {
      const fenceMatch = line.match(/^\s*(```+|~~~+)/);
      if (fenceMatch) {
        const marker = fenceMatch[1].slice(0, 3);
        if (!activeFence) activeFence = marker;
        else if (activeFence === marker) activeFence = null;
        return line;
      }
      if (activeFence) return line;

      const parts = line.split(/(`+[^`]*`+)/g);
      return parts
        .map((part, idx) =>
          idx % 2 === 1 ? part : transformInlineExtensions(part)
        )
        .join("");
    })
    .join("\n");
}

function convertMarkedTaskListsForTipTap(html: string): string {
  if (typeof DOMParser === "undefined") {
    return html;
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const lists = Array.from(doc.body.querySelectorAll("ul"));

  for (const ul of lists) {
    const directItems = Array.from(ul.children).filter(
      (child): child is HTMLLIElement => child.tagName === "LI"
    );
    const hasTaskCheckbox = directItems.some((li) =>
      Boolean(li.querySelector(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'))
    );

    if (!hasTaskCheckbox) continue;

    ul.setAttribute("data-type", "taskList");

    for (const li of directItems) {
      const checkbox = li.querySelector<HTMLInputElement>(
        ':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'
      );
      if (!checkbox) continue;

      const isChecked = checkbox.checked || checkbox.hasAttribute("checked");
      checkbox.remove();

      li.setAttribute("data-type", "taskItem");
      li.setAttribute("data-checked", isChecked ? "true" : "false");

      const contentDiv = doc.createElement("div");
      const existingNodes = Array.from(li.childNodes);

      // Limpiamos espacio inicial heredado después del checkbox
      for (const node of existingNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          node.textContent = (node.textContent ?? "").replace(/^\s+/, "");
        } else if (
          node instanceof HTMLElement &&
          node.tagName === "P" &&
          node.firstChild?.nodeType === Node.TEXT_NODE
        ) {
          node.firstChild.textContent = (
            node.firstChild.textContent ?? ""
          ).replace(/^\s+/, "");
        }
        contentDiv.appendChild(node);
      }

      // Si el contenido suelto no está dentro de un <p>, lo envolvemos para TipTap
      const firstEl = contentDiv.firstElementChild;
      if (!firstEl || firstEl.tagName !== "P") {
        const p = doc.createElement("p");
        while (
          contentDiv.firstChild &&
          !(
            contentDiv.firstChild instanceof HTMLElement &&
            (contentDiv.firstChild.tagName === "UL" ||
              contentDiv.firstChild.tagName === "OL")
          )
        ) {
          p.appendChild(contentDiv.firstChild);
        }
        contentDiv.prepend(p);
      }

      const label = doc.createElement("label");
      const newInput = doc.createElement("input");
      newInput.type = "checkbox";
      if (isChecked) newInput.setAttribute("checked", "checked");
      const span = doc.createElement("span");
      label.appendChild(newInput);
      label.appendChild(span);

      li.appendChild(label);
      li.appendChild(contentDiv);
    }
  }

  return doc.body.innerHTML;
}

/**
 * Convierte Markdown GFM (+ [[wikilinks]] y ==highlight==) a HTML compatible con TipTap.
 */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "<p></p>";
  const preprocessed = preprocessMarkdownExtensions(markdown);
  const rawHtml = marked.parse(preprocessed, {
    gfm: true,
    breaks: false,
    async: false,
  }) as string;

  return convertMarkedTaskListsForTipTap(rawHtml);
}

function createTurndownService(): TurndownService {
  const service = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
    strongDelimiter: "**",
    hr: "---",
  });

  service.addRule("wikilink", {
    filter(node) {
      if (node.nodeName !== "A") return false;
      const el = node as HTMLElement;
      const href = el.getAttribute("href") ?? "";
      return (
        el.hasAttribute("data-wikilink") || href.startsWith("#wikilink:")
      );
    },
    replacement(content, node) {
      const el = node as HTMLElement;
      const attrTarget = el.getAttribute("data-wikilink");
      const href = el.getAttribute("href") ?? "";
      const target =
        attrTarget ||
        (href.startsWith("#wikilink:")
          ? decodeURIComponent(href.slice("#wikilink:".length))
          : content);

      const cleanTarget = target.trim();
      const cleanLabel = content.trim();
      if (!cleanTarget) return cleanLabel;
      if (!cleanLabel || cleanLabel === cleanTarget) {
        return `[[${cleanTarget}]]`;
      }
      return `[[${cleanTarget}|${cleanLabel}]]`;
    },
  });

  service.addRule("strikethrough", {
    filter: (node) =>
      node.nodeName === "S" ||
      node.nodeName === "DEL" ||
      node.nodeName === "STRIKE",
    replacement(content) {
      return `~~${content}~~`;
    },
  });

  service.addRule("highlight", {
    filter: "mark",
    replacement(content) {
      return `==${content}==`;
    },
  });

  service.addRule("taskList", {
    filter(node) {
      return (
        node.nodeName === "UL" &&
        (node as HTMLElement).getAttribute("data-type") === "taskList"
      );
    },
    replacement(content) {
      return `\n${content.replace(/^\n+|\n+$/g, "")}\n\n`;
    },
  });

  service.addRule("taskItem", {
    filter(node) {
      return (
        node.nodeName === "LI" &&
        (node as HTMLElement).getAttribute("data-type") === "taskItem"
      );
    },
    replacement(content, node) {
      const el = node as HTMLElement;
      const checked = el.getAttribute("data-checked") === "true";
      const cleanLines = content
        .replace(/^\n+|\n+$/g, "")
        .split("\n")
        .map((line, index) => (index === 0 ? line.trim() : `  ${line}`))
        .join("\n");

      return `- [${checked ? "x" : " "}] ${cleanLines}\n`;
    },
  });

  service.addRule("gfmTable", {
    filter: "table",
    replacement(_content, node) {
      const table = node as HTMLTableElement;
      const rows = Array.from(table.querySelectorAll("tr"));
      if (rows.length === 0) return "";

      const parsedRows = rows.map((row) =>
        Array.from(row.children)
          .filter((cell) => cell.tagName === "TH" || cell.tagName === "TD")
          .map((cell) => {
            const cellMarkdown = service
              .turndown(cell.innerHTML)
              .replace(/\n+/g, " ")
              .replace(/\|/g, "\\|")
              .trim();
            return cellMarkdown || " ";
          })
      );

      const columnCount = Math.max(...parsedRows.map((r) => r.length), 1);
      const padRow = (row: string[]) => {
        const copy = [...row];
        while (copy.length < columnCount) copy.push(" ");
        return `| ${copy.join(" | ")} |`;
      };

      const header = padRow(parsedRows[0]);
      const separator = `| ${Array(columnCount).fill("---").join(" | ")} |`;
      const body = parsedRows.slice(1).map(padRow);

      return `\n\n${[header, separator, ...body].join("\n")}\n\n`;
    },
  });

  return service;
}

const turndownInstance = createTurndownService();

/**
 * Serializa el HTML del editor visual TipTap a Markdown GFM limpio.
 */
export function htmlToMarkdown(html: string): string {
  const markdown = turndownInstance.turndown(html);
  return markdown.replace(/\n{3,}/g, "\n\n").trimEnd();
}

/**
 * Extrae los encabezados H1-H4 de la nota para el panel de esquema (Outline).
 */
export function extractOutline(markdown: string): OutlineHeading[] {
  const lines = markdown.split("\n");
  const headings: OutlineHeading[] = [];
  let activeFence: string | null = null;
  let index = 0;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1].slice(0, 3);
      if (!activeFence) activeFence = marker;
      else if (activeFence === marker) activeFence = null;
      continue;
    }
    if (activeFence) continue;

    const match = line.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].trim(),
        index: index++,
      });
    }
  }

  return headings;
}

/**
 * Extrae los nombres únicos de [[wikilinks]] salientes de la nota.
 */
export function extractOutgoingWikiLinks(markdown: string): string[] {
  const lines = markdown.split("\n");
  const links = new Set<string>();
  let activeFence: string | null = null;

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1].slice(0, 3);
      if (!activeFence) activeFence = marker;
      else if (activeFence === marker) activeFence = null;
      continue;
    }
    if (activeFence) continue;

    const withoutCode = line.replace(/`+[^`]*`+/g, "");
    const regex = /\[\[([^[\]]+?)\]\]/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(withoutCode)) !== null) {
      const target = match[1].split("|")[0]?.trim();
      if (target) links.add(target);
    }
  }

  return Array.from(links);
}

/**
 * Calcula palabras, caracteres y tiempo estimado de lectura.
 */
export function computeNoteStats(markdown: string): NoteStats {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/[#>*_\-~`[\]|]/g, " ")
    .trim();

  const words = plain ? plain.split(/\s+/).filter(Boolean).length : 0;
  const chars = markdown.length;
  const readingMinutes = Math.max(1, Math.ceil(words / 200));

  return { words, chars, readingMinutes };
}
