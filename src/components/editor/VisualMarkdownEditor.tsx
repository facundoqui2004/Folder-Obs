"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import {
  Bold,
  CheckSquare,
  Code,
  FileCode2,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Plus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Trash2,
  Undo2,
} from "lucide-react";
import type { VaultNode } from "@/types/vault";
import { cn } from "@/lib/utils";
import { htmlToMarkdown, markdownToHtml } from "@/lib/markdown-codec";

interface VisualMarkdownEditorProps {
  noteId: string;
  noteTitle: string;
  value: string;
  flatNotes: VaultNode[];
  scrollToHeadingRequest?: { index: number; nonce: number } | null;
  onChange: (nextMarkdown: string) => void;
  onSave: () => void;
  onRenameTitle: (nextTitle: string) => Promise<void> | void;
  onOpenWikiLink: (target: string) => void;
}

interface FloatingMenuState {
  query: string;
  from: number;
  to: number;
  top: number;
  left: number;
}

interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string;
  icon: typeof Heading1;
  run: () => void;
}

export function VisualMarkdownEditor({
  noteId,
  noteTitle,
  value,
  flatNotes,
  scrollToHeadingRequest,
  onChange,
  onSave,
  onRenameTitle,
  onOpenWikiLink,
}: VisualMarkdownEditorProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastEmittedMarkdownRef = useRef(value);
  const lastNoteIdRef = useRef(noteId);
  const isApplyingExternalRef = useRef(false);

  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const onOpenWikiLinkRef = useRef(onOpenWikiLink);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    onOpenWikiLinkRef.current = onOpenWikiLink;
  }, [onOpenWikiLink]);

  const [titleDraft, setTitleDraft] = useState(noteTitle);
  useEffect(() => {
    setTitleDraft(noteTitle);
  }, [noteId, noteTitle]);

  const [slashMenu, setSlashMenu] = useState<FloatingMenuState | null>(null);
  const [wikiMenu, setWikiMenu] = useState<FloatingMenuState | null>(null);
  const [activeMenuIndex, setActiveMenuIndex] = useState(0);

  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrlDraft, setLinkUrlDraft] = useState("https://");
  const [showToolbarWikiPicker, setShowToolbarWikiPicker] = useState(false);
  const [toolbarWikiQuery, setToolbarWikiQuery] = useState("");

  const slashMenuRef = useRef<FloatingMenuState | null>(null);
  const wikiMenuRef = useRef<FloatingMenuState | null>(null);
  const activeMenuIndexRef = useRef(0);
  slashMenuRef.current = slashMenu;
  wikiMenuRef.current = wikiMenu;
  activeMenuIndexRef.current = activeMenuIndex;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: "noopener noreferrer",
        },
      }),
      Highlight,
      Typography,
      Placeholder.configure({
        placeholder:
          "Empezá a escribir o presioná '/' para insertar bloques, '[[' para enlazar notas...",
      }),
    ],
    content: markdownToHtml(value),
    editorProps: {
      attributes: {
        class: "tiptap-editor",
      },
      handleKeyDown: (_view, event) => {
        if (
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === "s"
        ) {
          event.preventDefault();
          onSaveRef.current();
          return true;
        }

        const hasSlash = Boolean(slashMenuRef.current);
        const hasWiki = Boolean(wikiMenuRef.current);
        if (!hasSlash && !hasWiki) return false;

        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveMenuIndex((prev) => prev + 1);
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveMenuIndex((prev) => Math.max(0, prev - 1));
          return true;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setSlashMenu(null);
          setWikiMenu(null);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          event.preventDefault();
          window.dispatchEvent(new CustomEvent("vault-editor-menu-select"));
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      if (isApplyingExternalRef.current) return;
      const md = htmlToMarkdown(currentEditor.getHTML());
      lastEmittedMarkdownRef.current = md;
      onChangeRef.current(md);
    },
  });

  // Sincronización externa al cambiar de nota o editar en modo Fuente/Dividida
  useEffect(() => {
    if (!editor) return;

    if (noteId !== lastNoteIdRef.current) {
      lastNoteIdRef.current = noteId;
      lastEmittedMarkdownRef.current = value;
      isApplyingExternalRef.current = true;
      editor.commands.setContent(markdownToHtml(value), false);
      isApplyingExternalRef.current = false;
      setSlashMenu(null);
      setWikiMenu(null);
      return;
    }

    if (value !== lastEmittedMarkdownRef.current) {
      lastEmittedMarkdownRef.current = value;
      isApplyingExternalRef.current = true;
      editor.commands.setContent(markdownToHtml(value), false);
      isApplyingExternalRef.current = false;
    }
  }, [editor, noteId, value]);

  // Detección de '/' (Slash Commands) y '[[' (WikiLink autocomplete)
  const updateFloatingMenus = useCallback(() => {
    if (!editor || !scrollContainerRef.current) return;
    const { selection } = editor.state;
    if (!selection.empty) {
      setSlashMenu(null);
      setWikiMenu(null);
      return;
    }

    const { $from } = selection;
    const textBefore = $from.parent.textBetween(
      0,
      $from.parentOffset,
      undefined,
      "\ufffc"
    );

    const coords = editor.view.coordsAtPos(selection.from);
    const containerRect = scrollContainerRef.current.getBoundingClientRect();
    const top = Math.min(
      coords.bottom - containerRect.top + 8,
      containerRect.height - 220
    );
    const left = Math.max(
      16,
      Math.min(coords.left - containerRect.left, containerRect.width - 290)
    );

    const wikiMatch = textBefore.match(/\[\[([^[\]]*)$/);
    if (wikiMatch) {
      setWikiMenu({
        query: wikiMatch[1],
        from: selection.from - wikiMatch[0].length,
        to: selection.from,
        top: Math.max(16, top),
        left,
      });
      setSlashMenu(null);
      setActiveMenuIndex(0);
      return;
    }

    const slashMatch = textBefore.match(/(?:^|\s)\/([^\s/]*)$/);
    if (slashMatch) {
      setSlashMenu({
        query: slashMatch[1],
        from: selection.from - slashMatch[1].length - 1,
        to: selection.from,
        top: Math.max(16, top),
        left,
      });
      setWikiMenu(null);
      setActiveMenuIndex(0);
      return;
    }

    setSlashMenu(null);
    setWikiMenu(null);
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    editor.on("selectionUpdate", updateFloatingMenus);
    editor.on("update", updateFloatingMenus);
    return () => {
      editor.off("selectionUpdate", updateFloatingMenus);
      editor.off("update", updateFloatingMenus);
    };
  }, [editor, updateFloatingMenus]);

  // Scroll suave hacia un encabezado al hacer clic en el panel Esquema
  useEffect(() => {
    if (!scrollToHeadingRequest || !scrollContainerRef.current) return;
    const headings = scrollContainerRef.current.querySelectorAll(
      ".tiptap-editor h1, .tiptap-editor h2, .tiptap-editor h3, .tiptap-editor h4"
    );
    const targetHeading = headings[scrollToHeadingRequest.index];
    if (targetHeading instanceof HTMLElement) {
      targetHeading.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [scrollToHeadingRequest]);

  const insertWikiLinkAtRange = useCallback(
    (targetName: string, range?: { from: number; to: number }) => {
      if (!editor) return;
      const href = `#wikilink:${encodeURIComponent(targetName)}`;
      const chain = editor.chain().focus();
      if (range) {
        chain.deleteRange(range);
      }
      chain
        .insertContent([
          {
            type: "text",
            text: targetName,
            marks: [{ type: "link", attrs: { href } }],
          },
          { type: "text", text: " " },
        ])
        .run();

      setWikiMenu(null);
      setShowToolbarWikiPicker(false);
      setToolbarWikiQuery("");
    },
    [editor]
  );

  const slashCommands = useMemo<SlashCommandItem[]>(() => {
    if (!editor) return [];
    const runWithCleanSlash = (action: () => void) => {
      if (slashMenuRef.current) {
        editor
          .chain()
          .focus()
          .deleteRange({
            from: slashMenuRef.current.from,
            to: slashMenuRef.current.to,
          })
          .run();
      }
      action();
      setSlashMenu(null);
    };

    return [
      {
        id: "h1",
        label: "Título 1",
        description: "Encabezado principal de sección",
        keywords: "h1 titulo encabezado heading",
        icon: Heading1,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          ),
      },
      {
        id: "h2",
        label: "Título 2",
        description: "Subtítulo grande",
        keywords: "h2 subtitulo heading",
        icon: Heading2,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          ),
      },
      {
        id: "h3",
        label: "Título 3",
        description: "Subtítulo mediano",
        keywords: "h3 subtitulo heading",
        icon: Heading3,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          ),
      },
      {
        id: "task",
        label: "Lista de tareas",
        description: "Casillas interactivas de verificación",
        keywords: "todo checklist tareas checkbox",
        icon: CheckSquare,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleTaskList().run()
          ),
      },
      {
        id: "bullet",
        label: "Lista con viñetas",
        description: "Lista simple de elementos",
        keywords: "lista bullet puntos ul",
        icon: List,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleBulletList().run()
          ),
      },
      {
        id: "ordered",
        label: "Lista numerada",
        description: "Lista ordenada paso a paso",
        keywords: "lista numerada ol pasos",
        icon: ListOrdered,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleOrderedList().run()
          ),
      },
      {
        id: "quote",
        label: "Cita / Callout",
        description: "Bloque destacado lateral",
        keywords: "cita quote blockquote callout",
        icon: Quote,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleBlockquote().run()
          ),
      },
      {
        id: "code",
        label: "Bloque de código",
        description: "Código multilínea con fuente mono",
        keywords: "codigo code block snippet",
        icon: FileCode2,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().toggleCodeBlock().run()
          ),
      },
      {
        id: "table",
        label: "Tabla 3×3",
        description: "Tabla editable con encabezados",
        keywords: "tabla table grid columnas",
        icon: Table2,
        run: () =>
          runWithCleanSlash(() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          ),
      },
      {
        id: "hr",
        label: "Separador horizontal",
        description: "Línea divisoria sutil",
        keywords: "separador linea hr divider",
        icon: Minus,
        run: () =>
          runWithCleanSlash(() =>
            editor.chain().focus().setHorizontalRule().run()
          ),
      },
      {
        id: "wikilink",
        label: "Enlace interno [[Nota]]",
        description: "Conectar con otra nota del vault",
        keywords: "enlace wikilink nota link",
        icon: Link2,
        run: () => {
          if (slashMenuRef.current) {
            editor
              .chain()
              .focus()
              .deleteRange({
                from: slashMenuRef.current.from,
                to: slashMenuRef.current.to,
              })
              .insertContent("[[")
              .run();
          }
          setSlashMenu(null);
        },
      },
    ];
  }, [editor]);

  const filteredSlashCommands = useMemo(() => {
    if (!slashMenu) return [];
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return slashCommands;
    return slashCommands.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [slashCommands, slashMenu]);

  const filteredWikiNotes = useMemo(() => {
    const q = (wikiMenu?.query ?? toolbarWikiQuery).trim().toLowerCase();
    if (!q) return flatNotes.slice(0, 10);
    return flatNotes
      .filter(
        (n) =>
          n.displayName.toLowerCase().includes(q) ||
          n.path.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [flatNotes, wikiMenu, toolbarWikiQuery]);

  // Selección con Enter / Tab desde el menú flotante activo
  useEffect(() => {
    const handleMenuSelect = () => {
      if (slashMenuRef.current && filteredSlashCommands.length > 0) {
        const idx =
          activeMenuIndexRef.current % filteredSlashCommands.length;
        filteredSlashCommands[idx]?.run();
        return;
      }

      if (wikiMenuRef.current) {
        const options = filteredWikiNotes;
        if (options.length > 0) {
          const idx = activeMenuIndexRef.current % options.length;
          const chosen = options[idx];
          if (chosen) {
            insertWikiLinkAtRange(chosen.displayName, {
              from: wikiMenuRef.current.from,
              to: wikiMenuRef.current.to,
            });
          }
        } else if (wikiMenuRef.current.query.trim()) {
          insertWikiLinkAtRange(wikiMenuRef.current.query.trim(), {
            from: wikiMenuRef.current.from,
            to: wikiMenuRef.current.to,
          });
        }
      }
    };

    window.addEventListener("vault-editor-menu-select", handleMenuSelect);
    return () =>
      window.removeEventListener("vault-editor-menu-select", handleMenuSelect);
  }, [filteredSlashCommands, filteredWikiNotes, insertWikiLinkAtRange]);

  const handleTitleCommit = async () => {
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setTitleDraft(noteTitle);
      return;
    }
    if (trimmed !== noteTitle) {
      await onRenameTitle(trimmed);
    }
  };

  const handleEditorClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest("a");
    if (!anchor) return;

    const href = anchor.getAttribute("href") ?? "";
    const wikiAttr = anchor.getAttribute("data-wikilink");

    if (wikiAttr || href.startsWith("#wikilink:")) {
      event.preventDefault();
      const noteTarget =
        wikiAttr || decodeURIComponent(href.slice("#wikilink:".length));
      if (noteTarget) {
        onOpenWikiLinkRef.current(noteTarget);
      }
      return;
    }

    if (
      (event.ctrlKey || event.metaKey) &&
      (href.startsWith("http://") || href.startsWith("https://"))
    ) {
      event.preventDefault();
      window.open(href, "_blank", "noopener,noreferrer");
    }
  };

  const applyExternalLink = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const trimmed = linkUrlDraft.trim();
    if (!trimmed || trimmed === "https://") {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: trimmed }).run();
    }
    setShowLinkInput(false);
    setLinkUrlDraft("https://");
  };

  const isInTable = editor?.isActive("table") ?? false;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[var(--bg-primary)]">
      {/* Barra de herramientas visual estilo Obsidian */}
      <div className="no-print relative flex shrink-0 flex-wrap items-center gap-0.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5">
        <ToolbarBtn
          onClick={() => editor?.chain().focus().undo().run()}
          disabled={!editor?.can().undo()}
          title="Deshacer (Ctrl+Z)"
          icon={Undo2}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().redo().run()}
          disabled={!editor?.can().redo()}
          title="Rehacer (Ctrl+Y)"
          icon={Redo2}
        />

        <Divider />

        <ToolbarBtn
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 1 }).run()
          }
          active={editor?.isActive("heading", { level: 1 })}
          title="Título 1"
          icon={Heading1}
        />
        <ToolbarBtn
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 2 }).run()
          }
          active={editor?.isActive("heading", { level: 2 })}
          title="Título 2"
          icon={Heading2}
        />
        <ToolbarBtn
          onClick={() =>
            editor?.chain().focus().toggleHeading({ level: 3 }).run()
          }
          active={editor?.isActive("heading", { level: 3 })}
          title="Título 3"
          icon={Heading3}
        />

        <Divider />

        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleBold().run()}
          active={editor?.isActive("bold")}
          title="Negrita (Ctrl+B)"
          icon={Bold}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          active={editor?.isActive("italic")}
          title="Cursiva (Ctrl+I)"
          icon={Italic}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleStrike().run()}
          active={editor?.isActive("strike")}
          title="Tachado"
          icon={Strikethrough}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleHighlight().run()}
          active={editor?.isActive("highlight")}
          title="Resaltar texto"
          icon={Highlighter}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleCode().run()}
          active={editor?.isActive("code")}
          title="Código inline"
          icon={Code}
        />

        <Divider />

        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          active={editor?.isActive("bulletList")}
          title="Lista con viñetas"
          icon={List}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          active={editor?.isActive("orderedList")}
          title="Lista numerada"
          icon={ListOrdered}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleTaskList().run()}
          active={editor?.isActive("taskList")}
          title="Lista de tareas (checkbox)"
          icon={CheckSquare}
        />

        <Divider />

        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          active={editor?.isActive("blockquote")}
          title="Cita"
          icon={Quote}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          active={editor?.isActive("codeBlock")}
          title="Bloque de código"
          icon={FileCode2}
        />
        <ToolbarBtn
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          title="Línea divisoria"
          icon={Minus}
        />
        <ToolbarBtn
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          active={isInTable}
          title="Insertar tabla 3×3"
          icon={Table2}
        />

        <Divider />

        <ToolbarBtn
          onClick={() => {
            setShowToolbarWikiPicker(false);
            setLinkUrlDraft(editor?.getAttributes("link").href ?? "https://");
            setShowLinkInput((prev) => !prev);
          }}
          active={editor?.isActive("link") || showLinkInput}
          title="Insertar enlace web"
          icon={LinkIcon}
        />
        <button
          type="button"
          onClick={() => {
            setShowLinkInput(false);
            setShowToolbarWikiPicker((prev) => !prev);
          }}
          className={cn(
            "flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition",
            showToolbarWikiPicker
              ? "bg-[var(--accent-tint)] text-[var(--accent-soft)]"
              : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          )}
          title="Insertar enlace interno [[Nota]]"
        >
          <Link2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">[[Nota]]</span>
        </button>

        {/* Controles contextuales cuando el cursor está dentro de una tabla */}
        {isInTable && (
          <div className="ml-auto flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => editor?.chain().focus().addRowAfter().run()}
              className="rounded px-1.5 py-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              title="Agregar fila debajo"
            >
              +Fila
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().addColumnAfter().run()}
              className="rounded px-1.5 py-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              title="Agregar columna a la derecha"
            >
              +Col
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().deleteRow().run()}
              className="rounded px-1.5 py-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              title="Eliminar fila actual"
            >
              -Fila
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().deleteColumn().run()}
              className="rounded px-1.5 py-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
              title="Eliminar columna actual"
            >
              -Col
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().deleteTable().run()}
              className="rounded p-0.5 text-red-400 hover:bg-red-500/15"
              title="Eliminar tabla"
              aria-label="Eliminar tabla"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Popover de enlace web */}
        {showLinkInput && (
          <form
            onSubmit={applyExternalLink}
            className="absolute left-4 top-11 z-30 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2 shadow-2xl"
          >
            <input
              type="url"
              value={linkUrlDraft}
              onChange={(e) => setLinkUrlDraft(e.target.value)}
              placeholder="https://..."
              autoFocus
              className="w-60 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
            >
              Aplicar
            </button>
          </form>
        )}

        {/* Popover de enlace interno [[Nota]] desde toolbar */}
        {showToolbarWikiPicker && (
          <div className="absolute right-4 top-11 z-30 w-72 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2 shadow-2xl">
            <input
              type="text"
              value={toolbarWikiQuery}
              onChange={(e) => setToolbarWikiQuery(e.target.value)}
              placeholder="Elegir nota a enlazar..."
              autoFocus
              className="mb-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <div className="max-h-48 space-y-0.5 overflow-y-auto">
              {filteredWikiNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => insertWikiLinkAtRange(note.displayName)}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" />
                  <span className="truncate">{note.displayName}</span>
                </button>
              ))}
              {toolbarWikiQuery.trim() &&
                !filteredWikiNotes.some(
                  (n) =>
                    n.displayName.toLowerCase() ===
                    toolbarWikiQuery.trim().toLowerCase()
                ) && (
                  <button
                    type="button"
                    onClick={() =>
                      insertWikiLinkAtRange(toolbarWikiQuery.trim())
                    }
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-[var(--accent-soft)] hover:bg-[var(--accent-tint)]"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span>Enlazar nueva: [[{toolbarWikiQuery.trim()}]]</span>
                  </button>
                )}
            </div>
          </div>
        )}
      </div>

      {/* Lienzo principal centrado estilo Obsidian */}
      <div
        ref={scrollContainerRef}
        onClick={handleEditorClick}
        className="print-area relative flex-1 overflow-y-auto px-6 py-7 sm:px-10"
      >
        <div
          className="mx-auto w-full"
          style={{ maxWidth: "var(--editor-max-width)" }}
        >
          {/* Título editable en línea */}
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => void handleTitleCommit()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleTitleCommit();
                editor?.commands.focus("start");
              }
            }}
            aria-label="Título de la nota"
            className="mb-4 w-full border-b border-transparent bg-transparent pb-1 text-3xl font-bold tracking-tight text-[var(--heading-color)] outline-none transition focus:border-[var(--border-subtle)]"
          />

          <div className="tiptap-editor-wrap">
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Menú flotante de comandos '/' */}
        {slashMenu && filteredSlashCommands.length > 0 && (
          <div
            style={{ top: slashMenu.top, left: slashMenu.left }}
            className="no-print absolute z-40 w-72 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1.5 shadow-2xl"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Insertar bloque
            </div>
            <div className="max-h-64 overflow-y-auto">
              {filteredSlashCommands.map((item, idx) => {
                const Icon = item.icon;
                const isSelected =
                  activeMenuIndex % filteredSlashCommands.length === idx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      item.run();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition",
                      isSelected
                        ? "bg-[var(--accent-tint)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--accent-soft)]">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                        {item.label}
                      </div>
                      <div className="truncate text-[11px] text-[var(--text-muted)]">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Menú flotante de autocompletado '[[' */}
        {wikiMenu && (
          <div
            style={{ top: wikiMenu.top, left: wikiMenu.left }}
            className="no-print absolute z-40 w-72 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1.5 shadow-2xl"
          >
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Enlazar nota [[...]]
            </div>
            <div className="max-h-56 overflow-y-auto">
              {filteredWikiNotes.map((note, idx) => {
                const isSelected =
                  filteredWikiNotes.length > 0 &&
                  activeMenuIndex % filteredWikiNotes.length === idx;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertWikiLinkAtRange(note.displayName, {
                        from: wikiMenu.from,
                        to: wikiMenu.to,
                      });
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                      isSelected
                        ? "bg-[var(--accent-tint)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    )}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-soft)]" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">
                        {note.displayName}
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {note.path}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filteredWikiNotes.length === 0 && wikiMenu.query.trim() && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertWikiLinkAtRange(wikiMenu.query.trim(), {
                      from: wikiMenu.from,
                      to: wikiMenu.to,
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--accent-soft)] hover:bg-[var(--accent-tint)]"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span>Crear enlace [[{wikiMenu.query.trim()}]]</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ToolbarBtn({
  icon: Icon,
  title,
  active = false,
  disabled = false,
  onClick,
}: {
  icon: typeof Bold;
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={cn(
        "rounded-md p-1.5 transition disabled:cursor-not-allowed disabled:opacity-35",
        active
          ? "bg-[var(--accent-tint)] text-[var(--accent-soft)]"
          : "text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function Divider() {
  return (
    <span
      aria-hidden="true"
      className="mx-1 h-4 w-px shrink-0 bg-[var(--border-subtle)]"
    />
  );
}
