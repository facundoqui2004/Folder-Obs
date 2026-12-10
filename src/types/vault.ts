export interface VaultNode {
  id: string;
  name: string;
  displayName: string;
  mimeType: string;
  isFolder: boolean;
  parentId: string;
  path: string;
  modifiedTime: string;
  children?: VaultNode[];
}

export interface NoteDocument {
  id: string;
  name: string;
  displayName: string;
  content: string;
  modifiedTime: string;
  parentId: string;
}

export type SyncStatus = "idle" | "unsaved" | "saving" | "saved" | "error";

export type ViewMode = "visual" | "split" | "source";

export interface VaultInitResponse {
  vaultId: string;
  name: string;
  created: boolean;
}

export interface VaultTreeResponse {
  vaultId: string;
  tree: VaultNode[];
  flatNotes: VaultNode[];
}
