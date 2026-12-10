import JSZip from "jszip";
import type { NoteDocument, VaultNode } from "@/types/vault";
import { markdownToHtml } from "@/lib/markdown-codec";

export interface ParsedImportEntry {
  relativePath: string;
  content: string;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportNoteAsMarkdown(
  note: NoteDocument,
  content: string
): void {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const filename = note.name.toLowerCase().endsWith(".md")
    ? note.name
    : `${note.displayName}.md`;
  downloadBlob(blob, filename);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function exportNoteAsHtml(
  note: NoteDocument,
  content: string,
  isDark: boolean
): void {
  const bodyHtml = markdownToHtml(content);
  const bg = isDark ? "#1e1e1e" : "#ffffff";
  const fg = isDark ? "#dcddde" : "#1f2328";
  const border = isDark ? "#333333" : "#dfe3e8";
  const codeBg = isDark ? "#161618" : "#f3f4f6";

  const fullHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(note.displayName)}</title>
  <style>
    body {
      margin: 0;
      padding: 3rem 1.5rem;
      background: ${bg};
      color: ${fg};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.75;
    }
    main {
      max-width: 780px;
      margin: 0 auto;
    }
    h1, h2, h3, h4 {
      line-height: 1.3;
      margin-top: 1.6em;
    }
    h1 {
      border-bottom: 1px solid ${border};
      padding-bottom: 0.35em;
    }
    blockquote {
      border-left: 3px solid #7c3aed;
      margin: 1rem 0;
      padding: 0.5rem 1rem;
      background: rgba(124, 58, 237, 0.1);
    }
    pre, code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: ${codeBg};
      border-radius: 6px;
    }
    pre {
      padding: 1rem;
      overflow-x: auto;
      border: 1px solid ${border};
    }
    code:not(pre code) {
      padding: 0.15rem 0.35rem;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 1rem 0;
    }
    th, td {
      border: 1px solid ${border};
      padding: 0.5rem 0.75rem;
      text-align: left;
    }
    ul[data-type="taskList"] {
      list-style: none;
      padding-left: 0.25rem;
    }
    ul[data-type="taskList"] li {
      display: flex;
      gap: 0.5rem;
      align-items: flex-start;
    }
    a { color: #8b5cf6; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(note.displayName)}</h1>
    ${bodyHtml}
  </main>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
  downloadBlob(blob, `${note.displayName}.html`);
}

export function exportNoteAsPdf(): void {
  window.print();
}

export async function exportVaultAsZip(
  flatNotes: VaultNode[],
  onProgress: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const total = flatNotes.length;
  let completed = 0;

  onProgress(0, total);

  const concurrency = 3;
  let cursor = 0;

  async function worker() {
    while (cursor < flatNotes.length) {
      const idx = cursor++;
      const note = flatNotes[idx];
      const res = await fetch(
        `/api/drive/files/${encodeURIComponent(note.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        throw new Error(`No se pudo descargar "${note.path}".`);
      }
      const doc = (await res.json()) as NoteDocument;
      zip.file(note.path, doc.content);
      completed++;
      onProgress(completed, total);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, total)) }, worker)
  );

  const blob = await zip.generateAsync({ type: "blob" });
  const dateStamp = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `MyMarkdownVault-${dateStamp}.zip`);
}

function isIgnoredEntry(path: string): boolean {
  const segments = path.split("/");
  return segments.some(
    (seg) =>
      !seg ||
      seg === "__MACOSX" ||
      seg === ".obsidian" ||
      seg === ".git" ||
      seg === ".DS_Store" ||
      seg === "Thumbs.db" ||
      seg.startsWith("._")
  );
}

function normalizeToMdPath(rawPath: string): string | null {
  const cleaned = rawPath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || isIgnoredEntry(cleaned)) return null;

  if (/\.md$/i.test(cleaned)) return cleaned;
  if (/\.(markdown|txt)$/i.test(cleaned)) {
    return cleaned.replace(/\.(markdown|txt)$/i, ".md");
  }
  return null;
}

/**
 * Lee archivos .md/.markdown/.txt o paquetes .zip (incluyendo bóvedas de Obsidian).
 */
export async function parseImportFiles(
  files: FileList | File[]
): Promise<ParsedImportEntry[]> {
  const entries: ParsedImportEntry[] = [];
  const fileArray = Array.from(files);

  for (const file of fileArray) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      const zip = await JSZip.loadAsync(file);
      const zipEntries = Object.values(zip.files);

      for (const item of zipEntries) {
        if (item.dir) continue;
        const normalized = normalizeToMdPath(item.name);
        if (!normalized) continue;
        const content = await item.async("string");
        entries.push({ relativePath: normalized, content });
      }
      continue;
    }

    const normalized = normalizeToMdPath(file.name);
    if (!normalized) continue;
    const content = await file.text();
    entries.push({ relativePath: normalized, content });
  }

  return entries;
}
