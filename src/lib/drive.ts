import type { NoteDocument, VaultNode } from "@/types/vault";
import { ensureMdExtension, stripMdExtension } from "@/lib/utils";

export const VAULT_FOLDER_NAME = "MyMarkdownVault";
export const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";
export const MARKDOWN_MIME_TYPE = "text/markdown";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

const WELCOME_NOTE_CONTENT = `# Bienvenido a MyMarkdownVault

Tu bóveda personal de notas en **Markdown**, sincronizada directamente con tu **Google Drive**.

## Atajos y funciones principales

- **Guardado automático:** cada cambio se guarda automáticamente tras 1.5 segundos sin escribir.
- **Guardado manual:** presioná \`Ctrl/Cmd + S\` en cualquier momento.
- **Buscador rápido:** presioná \`Ctrl/Cmd + K\` para filtrar notas en el explorador izquierdo.
- **Cambiar vista:** alterná entre **Edición**, **Vista Dividida** y **Vista Previa** con \`Ctrl/Cmd + E\` o desde la barra superior.
- **Enlaces internos:** conectá notas usando la sintaxis \`[[Nombre de Nota]]\`.

## Soporte GitHub Flavored Markdown (GFM)

- [x] Conexión segura con Google Drive (\`drive.file\`)
- [x] Explorador jerárquico estilo Obsidian
- [ ] Creá tu primera nota desde la barra lateral

| Característica | Estado | Atajo |
| :--- | :--- | :--- |
| Autoguardado | Activo (1.5s) | \`Ctrl/Cmd + S\` |
| Búsqueda rápida | Activo | \`Ctrl/Cmd + K\` |
| Cambio de modo | Activo | \`Ctrl/Cmd + E\` |

> Tip: Hacé clic en un enlace interno como [[Ideas]] para navegar o crear la nota al instante.
`;

interface DriveFileRecord {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  modifiedTime?: string;
  trashed?: boolean;
}

interface DriveListResponse {
  nextPageToken?: string;
  files?: DriveFileRecord[];
}

export class DriveApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status = 500, details?: unknown) {
    super(message);
    this.name = "DriveApiError";
    this.status = status;
    this.details = details;
  }
}

function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function sanitizeItemName(rawName: string): string {
  const cleaned = rawName.trim().replace(/[\\/]+/g, "-");
  if (!cleaned) {
    throw new DriveApiError("El nombre no puede estar vacío.", 400);
  }
  return cleaned;
}

async function driveFetch<T>(
  accessToken: string,
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const apiMessage =
      typeof parsed === "object" &&
      parsed !== null &&
      "error" in parsed &&
      typeof (parsed as { error?: { message?: unknown } }).error?.message ===
        "string"
        ? (parsed as { error: { message: string } }).error.message
        : `Error de Google Drive (${response.status})`;

    throw new DriveApiError(apiMessage, response.status, parsed);
  }

  return parsed as T;
}

async function uploadMarkdownMultipart(
  accessToken: string,
  metadata: { name: string; mimeType: string; parents: string[] },
  content: string
): Promise<DriveFileRecord> {
  const boundary = `vault_boundary_${crypto.randomUUID()}`;
  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: text/markdown; charset=UTF-8",
    "",
    content,
    `--${boundary}--`,
  ].join("\r\n");

  const url = `${DRIVE_UPLOAD_URL}?uploadType=multipart&fields=id,name,mimeType,parents,modifiedTime`;

  return driveFetch<DriveFileRecord>(accessToken, url, {
    method: "POST",
    headers: {
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });
}

/**
 * Busca la carpeta raíz MyMarkdownVault en Drive; si no existe, la crea junto a Bienvenido.md.
 */
export async function ensureVaultRoot(accessToken: string): Promise<{
  vaultId: string;
  name: string;
  created: boolean;
}> {
  const query = [
    `name = '${escapeDriveQuery(VAULT_FOLDER_NAME)}'`,
    `mimeType = '${FOLDER_MIME_TYPE}'`,
    "'root' in parents",
    "trashed = false",
  ].join(" and ");

  const params = new URLSearchParams({
    q: query,
    fields: "files(id,name)",
    orderBy: "createdTime asc",
    pageSize: "1",
    spaces: "drive",
  });

  const listResult = await driveFetch<DriveListResponse>(
    accessToken,
    `${DRIVE_FILES_URL}?${params.toString()}`
  );

  const existing = listResult.files?.[0];
  if (existing) {
    return {
      vaultId: existing.id,
      name: existing.name,
      created: false,
    };
  }

  const createdFolder = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}?fields=id,name`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        name: VAULT_FOLDER_NAME,
        mimeType: FOLDER_MIME_TYPE,
        parents: ["root"],
      }),
    }
  );

  await uploadMarkdownMultipart(
    accessToken,
    {
      name: "Bienvenido.md",
      mimeType: MARKDOWN_MIME_TYPE,
      parents: [createdFolder.id],
    },
    WELCOME_NOTE_CONTENT
  );

  return {
    vaultId: createdFolder.id,
    name: createdFolder.name,
    created: true,
  };
}

/**
 * Verifica que un archivo o carpeta pertenezca al árbol descendiente de MyMarkdownVault.
 */
export async function isItemInsideVault(
  accessToken: string,
  itemId: string,
  vaultRootId: string
): Promise<boolean> {
  if (!itemId || !vaultRootId) return false;
  if (itemId === vaultRootId) return true;

  let currentId = itemId;
  const visited = new Set<string>();

  for (let depth = 0; depth < 20; depth++) {
    if (visited.has(currentId)) return false;
    visited.add(currentId);

    const record = await driveFetch<DriveFileRecord>(
      accessToken,
      `${DRIVE_FILES_URL}/${encodeURIComponent(currentId)}?fields=id,parents,trashed`
    );

    if (record.trashed) return false;
    if (!record.parents || record.parents.length === 0) return false;
    if (record.parents.includes(vaultRootId)) return true;

    currentId = record.parents[0];
  }

  return false;
}

async function assertInsideVault(
  accessToken: string,
  itemId: string,
  vaultRootId: string
): Promise<void> {
  const inside = await isItemInsideVault(accessToken, itemId, vaultRootId);
  if (!inside) {
    throw new DriveApiError(
      "Acceso denegado: el recurso está fuera de MyMarkdownVault.",
      403
    );
  }
}

/**
 * Obtiene el árbol completo de carpetas y notas .md exclusivamente dentro de MyMarkdownVault.
 */
export async function getVaultTree(
  accessToken: string,
  vaultRootId: string
): Promise<{ tree: VaultNode[]; flatNotes: VaultNode[] }> {
  const allRecords: DriveFileRecord[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `trashed = false and (mimeType = '${FOLDER_MIME_TYPE}' or name contains '.md')`,
      fields: "nextPageToken,files(id,name,mimeType,parents,modifiedTime)",
      pageSize: "1000",
      spaces: "drive",
    });

    if (pageToken) {
      params.set("pageToken", pageToken);
    }

    const page = await driveFetch<DriveListResponse>(
      accessToken,
      `${DRIVE_FILES_URL}?${params.toString()}`
    );

    if (page.files?.length) {
      for (const file of page.files) {
        if (
          file.mimeType === FOLDER_MIME_TYPE ||
          file.name.toLowerCase().endsWith(".md")
        ) {
          allRecords.push(file);
        }
      }
    }

    pageToken = page.nextPageToken;
  } while (pageToken);

  const byParent = new Map<string, DriveFileRecord[]>();
  for (const record of allRecords) {
    for (const parentId of record.parents ?? []) {
      const list = byParent.get(parentId) ?? [];
      list.push(record);
      byParent.set(parentId, list);
    }
  }

  const flatNotes: VaultNode[] = [];

  function buildChildren(
    parentId: string,
    parentPath: string,
    visited: Set<string>
  ): VaultNode[] {
    const records = byParent.get(parentId) ?? [];
    const nodes: VaultNode[] = [];

    for (const record of records) {
      if (visited.has(record.id)) continue;

      const isFolder = record.mimeType === FOLDER_MIME_TYPE;
      const path = parentPath ? `${parentPath}/${record.name}` : record.name;
      const displayName = isFolder ? record.name : stripMdExtension(record.name);

      const node: VaultNode = {
        id: record.id,
        name: record.name,
        displayName,
        mimeType: record.mimeType,
        isFolder,
        parentId,
        path,
        modifiedTime: record.modifiedTime ?? new Date().toISOString(),
      };

      if (isFolder) {
        const nextVisited = new Set(visited);
        nextVisited.add(record.id);
        node.children = buildChildren(record.id, path, nextVisited);
      } else {
        flatNotes.push(node);
      }

      nodes.push(node);
    }

    nodes.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, "es", {
        sensitivity: "base",
      });
    });

    return nodes;
  }

  const tree = buildChildren(vaultRootId, "", new Set([vaultRootId]));
  return { tree, flatNotes };
}

export async function readNoteContent(
  accessToken: string,
  fileId: string,
  vaultRootId: string
): Promise<NoteDocument> {
  await assertInsideVault(accessToken, fileId, vaultRootId);

  const metadata = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=id,name,mimeType,parents,modifiedTime`
  );

  if (metadata.mimeType === FOLDER_MIME_TYPE) {
    throw new DriveApiError("No se puede abrir una carpeta como nota.", 400);
  }

  const contentResponse = await fetch(
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    }
  );

  if (!contentResponse.ok) {
    throw new DriveApiError(
      `No se pudo leer el contenido de la nota (${contentResponse.status}).`,
      contentResponse.status
    );
  }

  const content = await contentResponse.text();

  return {
    id: metadata.id,
    name: metadata.name,
    displayName: stripMdExtension(metadata.name),
    content,
    modifiedTime: metadata.modifiedTime ?? new Date().toISOString(),
    parentId: metadata.parents?.[0] ?? vaultRootId,
  };
}

export async function createNote(
  accessToken: string,
  vaultRootId: string,
  params: { name: string; parentId?: string; content?: string }
): Promise<VaultNode> {
  const targetParentId = params.parentId || vaultRootId;
  await assertInsideVault(accessToken, targetParentId, vaultRootId);

  if (targetParentId !== vaultRootId) {
    const parentMeta = await driveFetch<DriveFileRecord>(
      accessToken,
      `${DRIVE_FILES_URL}/${encodeURIComponent(targetParentId)}?fields=id,mimeType`
    );
    if (parentMeta.mimeType !== FOLDER_MIME_TYPE) {
      throw new DriveApiError(
        "El destino seleccionado no es una carpeta válida.",
        400
      );
    }
  }

  const cleanName = ensureMdExtension(sanitizeItemName(params.name));
  const initialContent =
    params.content ?? `# ${stripMdExtension(cleanName)}\n\n`;

  const created = await uploadMarkdownMultipart(
    accessToken,
    {
      name: cleanName,
      mimeType: MARKDOWN_MIME_TYPE,
      parents: [targetParentId],
    },
    initialContent
  );

  return {
    id: created.id,
    name: created.name,
    displayName: stripMdExtension(created.name),
    mimeType: created.mimeType,
    isFolder: false,
    parentId: created.parents?.[0] ?? targetParentId,
    path: created.name,
    modifiedTime: created.modifiedTime ?? new Date().toISOString(),
  };
}

export async function updateNoteContent(
  accessToken: string,
  fileId: string,
  vaultRootId: string,
  content: string
): Promise<{ id: string; name: string; modifiedTime: string }> {
  await assertInsideVault(accessToken, fileId, vaultRootId);

  const updated = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_UPLOAD_URL}/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,modifiedTime`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
      },
      body: content,
    }
  );

  return {
    id: updated.id,
    name: updated.name,
    modifiedTime: updated.modifiedTime ?? new Date().toISOString(),
  };
}

export async function createFolder(
  accessToken: string,
  vaultRootId: string,
  params: { name: string; parentId?: string }
): Promise<VaultNode> {
  const targetParentId = params.parentId || vaultRootId;
  await assertInsideVault(accessToken, targetParentId, vaultRootId);

  const folderName = sanitizeItemName(params.name);

  const created = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}?fields=id,name,mimeType,parents,modifiedTime`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: FOLDER_MIME_TYPE,
        parents: [targetParentId],
      }),
    }
  );

  return {
    id: created.id,
    name: created.name,
    displayName: created.name,
    mimeType: created.mimeType,
    isFolder: true,
    parentId: created.parents?.[0] ?? targetParentId,
    path: created.name,
    modifiedTime: created.modifiedTime ?? new Date().toISOString(),
    children: [],
  };
}

export async function renameItem(
  accessToken: string,
  fileId: string,
  vaultRootId: string,
  newName: string
): Promise<{
  id: string;
  name: string;
  displayName: string;
  mimeType: string;
  modifiedTime: string;
}> {
  if (fileId === vaultRootId) {
    throw new DriveApiError(
      "No se puede renombrar la carpeta raíz del vault.",
      400
    );
  }

  await assertInsideVault(accessToken, fileId, vaultRootId);

  const current = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=id,mimeType`
  );

  const clean = sanitizeItemName(newName);
  const targetName =
    current.mimeType === FOLDER_MIME_TYPE ? clean : ensureMdExtension(clean);

  const updated = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=id,name,mimeType,modifiedTime`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ name: targetName }),
    }
  );

  const isFolder = updated.mimeType === FOLDER_MIME_TYPE;

  return {
    id: updated.id,
    name: updated.name,
    displayName: isFolder ? updated.name : stripMdExtension(updated.name),
    mimeType: updated.mimeType,
    modifiedTime: updated.modifiedTime ?? new Date().toISOString(),
  };
}

export async function trashItem(
  accessToken: string,
  fileId: string,
  vaultRootId: string
): Promise<{ id: string; trashed: true }> {
  if (fileId === vaultRootId) {
    throw new DriveApiError(
      "No se puede eliminar la carpeta raíz del vault.",
      400
    );
  }

  await assertInsideVault(accessToken, fileId, vaultRootId);

  const updated = await driveFetch<DriveFileRecord>(
    accessToken,
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?fields=id,trashed`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ trashed: true }),
    }
  );

  return {
    id: updated.id,
    trashed: true,
  };
}
