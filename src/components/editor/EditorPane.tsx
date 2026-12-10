"use client";

import type { VaultNode, ViewMode } from "@/types/vault";
import { CodeMirrorEditor } from "@/components/editor/CodeMirrorEditor";
import { MarkdownPreview } from "@/components/editor/MarkdownPreview";

interface EditorPaneProps {
  noteId: string;
  content: string;
  viewMode: ViewMode;
  isLoadingNote: boolean;
  flatNotes: VaultNode[];
  onChange: (nextContent: string) => void;
  onSave: () => void;
  onOpenWikiLink: (target: string) => void;
}

export function EditorPane({
  noteId,
  content,
  viewMode,
  isLoadingNote,
  flatNotes,
  onChange,
  onSave,
  onOpenWikiLink,
}: EditorPaneProps) {
  if (isLoadingNote) {
    return (
      <div className="h-full overflow-hidden bg-[#1e1e1e] px-8 py-7">
        <div className="mx-auto max-w-[780px] space-y-4">
          <div className="h-8 w-2/5 animate-pulse rounded-md bg-[#2a2a2d]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#262629]" />
          <div className="h-4 w-11/12 animate-pulse rounded bg-[#262629]" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-[#262629]" />
          <div className="mt-6 h-24 w-full animate-pulse rounded-lg bg-[#252528]" />
        </div>
      </div>
    );
  }

  if (viewMode === "edit") {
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

  if (viewMode === "preview") {
    return (
      <div className="h-full min-h-0 flex-1 overflow-hidden">
        <MarkdownPreview
          content={content}
          flatNotes={flatNotes}
          onOpenWikiLink={onOpenWikiLink}
        />
      </div>
    );
  }

  return (
    <div className="grid h-full min-h-0 flex-1 grid-cols-1 divide-y divide-[#333333] overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
      <div className="min-h-0 overflow-hidden">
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
