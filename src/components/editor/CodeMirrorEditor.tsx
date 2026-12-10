"use client";

import { useEffect, useRef } from "react";
import { EditorState, Prec } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { tags } from "@lezer/highlight";

interface CodeMirrorEditorProps {
  noteId: string;
  value: string;
  onChange: (nextValue: string) => void;
  onSave: () => void;
  onOpenWikiLink: (target: string) => void;
}

const obsidianTheme = EditorView.theme({
  "&": {
    backgroundColor: "var(--bg-primary)",
    color: "var(--text-primary)",
    fontSize: "15px",
    height: "100%",
  },
  ".cm-content": {
    caretColor: "var(--accent-soft)",
    padding: "24px 28px 80px 28px",
    lineHeight: "1.7",
    maxWidth: "820px",
  },
  ".cm-cursor, .cm-dropCursor": {
    borderLeftColor: "var(--accent-soft)",
    borderLeftWidth: "2px",
  },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection":
    {
      backgroundColor: "var(--accent-tint)",
    },
  ".cm-activeLine": {
    backgroundColor: "rgba(128, 128, 140, 0.06)",
  },
  ".cm-gutters": {
    display: "none",
  },
});

const obsidianHighlightStyle = HighlightStyle.define([
  {
    tag: tags.heading1,
    color: "var(--heading-color)",
    fontWeight: "700",
    fontSize: "1.55em",
  },
  {
    tag: tags.heading2,
    color: "var(--heading-color)",
    fontWeight: "700",
    fontSize: "1.32em",
  },
  {
    tag: tags.heading3,
    color: "var(--heading-color)",
    fontWeight: "600",
    fontSize: "1.14em",
  },
  {
    tag: [tags.heading4, tags.heading5, tags.heading6],
    color: "var(--heading-color)",
    fontWeight: "600",
  },
  { tag: tags.strong, color: "var(--heading-color)", fontWeight: "700" },
  { tag: tags.emphasis, color: "var(--accent-soft)", fontStyle: "italic" },
  {
    tag: tags.strikethrough,
    color: "var(--text-muted)",
    textDecoration: "line-through",
  },
  { tag: tags.link, color: "var(--accent-soft)", textDecoration: "underline" },
  { tag: tags.url, color: "var(--text-muted)" },
  { tag: tags.quote, color: "var(--text-secondary)", fontStyle: "italic" },
  { tag: tags.monospace, color: "var(--accent-soft)" },
  { tag: tags.meta, color: "var(--accent)" },
  { tag: tags.processingInstruction, color: "var(--accent)" },
  { tag: tags.keyword, color: "#c084fc" },
  { tag: tags.string, color: "#10b981" },
  { tag: tags.comment, color: "var(--text-muted)", fontStyle: "italic" },
  { tag: tags.number, color: "#f59e0b" },
]);

const wikiLinkMatcher = new MatchDecorator({
  regexp: /\[\[([^[\]]+?)\]\]/g,
  decoration: () => Decoration.mark({ class: "cm-wikilink" }),
});

const wikiLinkPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = wikiLinkMatcher.createDeco(view);
    }
    update(update: ViewUpdate) {
      this.decorations = wikiLinkMatcher.updateDeco(update, this.decorations);
    }
  },
  {
    decorations: (plugin) => plugin.decorations,
  }
);

export function CodeMirrorEditor({
  noteId,
  value,
  onChange,
  onSave,
  onOpenWikiLink,
}: CodeMirrorEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const lastNoteIdRef = useRef<string>(noteId);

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

  const buildState = (initialDoc: string) =>
    EditorState.create({
      doc: initialDoc,
      extensions: [
        history(),
        EditorView.lineWrapping,
        markdown({ base: markdownLanguage, codeLanguages: languages }),
        syntaxHighlighting(obsidianHighlightStyle),
        obsidianTheme,
        wikiLinkPlugin,
        Prec.high(
          keymap.of([
            {
              key: "Mod-s",
              run: () => {
                onSaveRef.current();
                return true;
              },
            },
          ])
        ),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.domEventHandlers({
          mousedown: (event, view) => {
            if (!event.ctrlKey && !event.metaKey) return false;
            const pos = view.posAtCoords({
              x: event.clientX,
              y: event.clientY,
            });
            if (pos === null) return false;

            const line = view.state.doc.lineAt(pos);
            const offset = pos - line.from;
            const regex = /\[\[([^[\]]+?)\]\]/g;
            let match: RegExpExecArray | null;
            while ((match = regex.exec(line.text)) !== null) {
              const start = match.index;
              const end = start + match[0].length;
              if (offset >= start && offset <= end) {
                const target = match[1].split("|")[0]?.trim();
                if (target) {
                  event.preventDefault();
                  onOpenWikiLinkRef.current(target);
                  return true;
                }
              }
            }
            return false;
          },
        }),
      ],
    });

  useEffect(() => {
    if (!containerRef.current) return;

    const view = new EditorView({
      state: buildState(value),
      parent: containerRef.current,
    });
    viewRef.current = view;
    lastNoteIdRef.current = noteId;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    if (noteId !== lastNoteIdRef.current) {
      lastNoteIdRef.current = noteId;
      view.setState(buildState(value));
      return;
    }

    const currentDoc = view.state.doc.toString();
    if (currentDoc !== value) {
      view.dispatch({
        changes: { from: 0, to: currentDoc.length, insert: value },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, value]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full overflow-hidden bg-[var(--bg-primary)]"
      aria-label="Editor Markdown fuente"
    />
  );
}
