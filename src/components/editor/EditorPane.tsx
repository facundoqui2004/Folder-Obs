"use client";

import type { VaultNode, ViewMode } from "@/types/vault";
import { VisualMarkdownEditor } from "@/components/editor/VisualMarkdownEditor";
import { CodeMirrorEditor } from "@/components/editor/CodeMirrorEditor";
import { MarkdownPreview } from "@/components/editor/MarkdownPreview";

interface EditorPaneProps {
  noteId: string;
  noteTitle: string;
  content: string;
  viewMode: ViewMode;
  isLoadingNote: boolean;
  flatNotes: VaultNode[];
  scrollToHeadingRequest?: { index: number; nonce: number } | null;
  onChange: (nextContent: string) => void;
  onSave: () => void;
  onRenameTitle: (nextTitle: string) => Promise<void> | void;
  onOpenWikiLink: (target: string) => void;
}

export function EditorPane({
  noteId,
  noteTitle,
  content,
  viewMode,
  isLoadingNote,
  flatNotes,
  scrollToHeadingRequest,
  onChange,
  onSave,
  onRenameTitle,
  onOpenWikiLink,
}: EditorPaneProps) {
  if (isLoadingNote) {
    return (
      <div className="h-full overflow-hidden bg-[var(--bg-primary)] px-8 py-7">
        <div
          className="mx-auto space-y-4"
          style={{ maxWidth: "var(--editor-max-width)" }}
        >
          <div className="h-9 w-2/5 animate-pulse rounded-md bg-[var(--bg-elevated)]" />
          <div className="h-4 w-full animate-pulse rounded bg-[var(--bg-secondary)]" />
          <div className="h-4 w-11/12 animate-pulse rounded bg-[var(--bg-secondary)]" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--bg-secondary)]" />
          <div className="mt-6 h-24 w-full animate-pulse rounded-lg bg-[var(--bg-secondary)]" />
        </div>
      </div>
    );
  }

  if (viewMode === "visual") {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
        <VisualMarkdownEditor
          noteId={noteId}
          noteTitle={noteTitle}
          value={content}
          flatNotes={flatNotes}
          scrollToHeadingRequest={scrollToHeadingRequest}
          onChange={onChange}
          onSave={onSave}
          onRenameTitle={onRenameTitle}
          onOpenWikiLink={onOpenWikiLink}
        />
      </div>
    );
  }

  if (viewMode === "source") {
    return (
      <div className="h-full min-h-0 flex-1 overflow-hidden">
        <CodeMirrorEditor
          noteId={noteId}
          value={content}
          onChange={onChange}
          onSave={onSave}
          onOpenWikiLink={onOpenWikiLink}
        />
      </div>
    );
  }

  return (
    <div className="grid h-full min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border-subtle)] overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
      <div className="no-print min-h-0 overflow-hidden">
        <CodeMirrorEditor
          noteId={noteId}
          value={content}
          onChange={onChange}
          onSave={onSave}
          onOpenWikiLink={onOpenWikiLink}
        />
      </div>
      <div className="min-h-0 overflow-hidden">
        <MarkdownPreview
          content={content}
          flatNotes={flatNotes}
          onOpenWikiLink={onOpenWikiLink}
        />
      </div>
    </div>
  );
}
