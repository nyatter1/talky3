import { dbOnValue, dbRef, dbSet } from './rtdb';
import type { ServerProfile } from './servers';

export interface ServerFolder {
  id: string;
  name: string;
  color: string;
  serverIds: string[];
  collapsed: boolean;
  pinned: boolean;
  createdAt: number;
}

export interface UserServerOrganization {
  folders: ServerFolder[];
  pinnedServerIds: string[];
  entryOrder: string[]; // Tokens: 'srv:<serverId>' | 'fld:<folderId>'
  updatedAt: number;
}

export type RailEntry =
  | {
      kind: 'server';
      token: string;
      server: ServerProfile;
      pinned: boolean;
    }
  | {
      kind: 'folder';
      token: string;
      folder: ServerFolder;
      servers: ServerProfile[];
      pinned: boolean;
    };

export const FOLDER_COLOR_PRESETS = [
  '#a1a1aa',
  '#38bdf8',
  '#818cf8',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#fb7185',
] as const;

export const DEFAULT_FOLDER_COLOR = FOLDER_COLOR_PRESETS[0];

export const EMPTY_SERVER_ORG: UserServerOrganization = {
  folders: [],
  pinnedServerIds: [],
  entryOrder: [],
  updatedAt: 0,
};

function getStorageKey(userId: string): string {
  return `talky_server_org_v1_${userId}`;
}

export function serverToken(serverId: string): string {
  return `srv:${serverId}`;
}

export function folderToken(folderId: string): string {
  return `fld:${folderId}`;
}

function sanitizeColor(color: unknown): string {
  if (typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim())) {
    return color.trim().toLowerCase();
  }
  return DEFAULT_FOLDER_COLOR;
}

export function normalizeServerOrg(raw: unknown): UserServerOrganization {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_SERVER_ORG };
  }
  const obj = raw as Partial<UserServerOrganization>;

  const claimedServerIds = new Set<string>();
  const folders: ServerFolder[] = [];
  const folderIdSet = new Set<string>();

  if (Array.isArray(obj.folders)) {
    for (const entry of obj.folders) {
      if (!entry || typeof entry !== 'object') continue;
      const id =
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id.trim()
          : '';
      if (!id || folderIdSet.has(id)) continue;
      folderIdSet.add(id);

      const serverIds: string[] = [];
      if (Array.isArray(entry.serverIds)) {
        for (const sid of entry.serverIds) {
          if (typeof sid !== 'string' || !sid.trim()) continue;
          if (claimedServerIds.has(sid)) continue;
          claimedServerIds.add(sid);
          serverIds.push(sid);
        }
      }

      const name =
        typeof entry.name === 'string' && entry.name.trim()
          ? entry.name.trim().slice(0, 32)
          : 'Folder';

      folders.push({
        id,
        name,
        color: sanitizeColor(entry.color),
        serverIds,
        collapsed: Boolean(entry.collapsed),
        pinned: Boolean(entry.pinned),
        createdAt:
          typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
            ? entry.createdAt
            : Date.now(),
      });
    }
  }

  const pinnedServerIds: string[] = [];
  const pinnedSeen = new Set<string>();
  if (Array.isArray(obj.pinnedServerIds)) {
    for (const sid of obj.pinnedServerIds) {
      if (typeof sid !== 'string' || !sid.trim()) continue;
      if (claimedServerIds.has(sid) || pinnedSeen.has(sid)) continue;
      pinnedSeen.add(sid);
      pinnedServerIds.push(sid);
    }
  }

  const entryOrder: string[] = [];
  const orderSeen = new Set<string>();
  if (Array.isArray(obj.entryOrder)) {
    for (const tok of obj.entryOrder) {
      if (typeof tok !== 'string') continue;
      if (orderSeen.has(tok)) continue;
      if (tok.startsWith('fld:')) {
        const fid = tok.slice(4);
        if (!folderIdSet.has(fid)) continue;
      } else if (tok.startsWith('srv:')) {
        const sid = tok.slice(4);
        if (!sid || claimedServerIds.has(sid)) continue;
      } else {
        continue;
      }
      orderSeen.add(tok);
      entryOrder.push(tok);
    }
  }

  return {
    folders,
    pinnedServerIds,
    entryOrder,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : 0,
  };
}

export function loadLocalServerOrg(userId: string): UserServerOrganization {
  if (!userId) return { ...EMPTY_SERVER_ORG };
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return { ...EMPTY_SERVER_ORG };
    return normalizeServerOrg(JSON.parse(raw));
  } catch {
    return { ...EMPTY_SERVER_ORG };
  }
}

export function saveLocalServerOrg(
  userId: string,
  org: UserServerOrganization,
): void {
  if (!userId) return;
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(org));
  } catch {
    // Ignore storage quota issues
  }
}

export function subscribeToUserServerOrg(
  userId: string,
  onChange: (org: UserServerOrganization) => void,
): () => void {
  if (!userId) {
    onChange({ ...EMPTY_SERVER_ORG });
    return () => {};
  }

  return dbOnValue(dbRef(`users/${userId}/serverOrg`), (snap) => {
    const next = snap.exists()
      ? normalizeServerOrg(snap.val())
      : { ...EMPTY_SERVER_ORG };
    saveLocalServerOrg(userId, next);
    onChange(next);
  });
}

export async function saveUserServerOrg(
  userId: string,
  org: UserServerOrganization,
): Promise<void> {
  if (!userId) return;
  const normalized: UserServerOrganization = {
    ...normalizeServerOrg(org),
    updatedAt: Date.now(),
  };
  saveLocalServerOrg(userId, normalized);
  try {
    await dbSet(dbRef(`users/${userId}/serverOrg`), normalized);
  } catch {
    // Keep optimistic local copy if offline
  }
}

function createFolderId(): string {
  return `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function toggleServerPinned(
  org: UserServerOrganization,
  serverId: string,
): UserServerOrganization {
  const isPinned = org.pinnedServerIds.includes(serverId);
  const folders = org.folders.map((f) => ({
    ...f,
    serverIds: f.serverIds.filter((id) => id !== serverId),
  })).filter((f) => f.serverIds.length > 0);

  const pinnedServerIds = isPinned
    ? org.pinnedServerIds.filter((id) => id !== serverId)
    : [...org.pinnedServerIds, serverId];

  const tok = serverToken(serverId);
  const entryOrder = org.entryOrder.includes(tok)
    ? org.entryOrder
    : isPinned
      ? [tok, ...org.entryOrder]
      : [...org.entryOrder, tok];

  return normalizeServerOrg({
    ...org,
    folders,
    pinnedServerIds,
    entryOrder,
    updatedAt: Date.now(),
  });
}

export function toggleFolderPinned(
  org: UserServerOrganization,
  folderId: string,
): UserServerOrganization {
  const folders = org.folders.map((f) =>
    f.id === folderId ? { ...f, pinned: !f.pinned } : f,
  );
  return normalizeServerOrg({
    ...org,
    folders,
    updatedAt: Date.now(),
  });
}

export function toggleFolderCollapsed(
  org: UserServerOrganization,
  folderId: string,
): UserServerOrganization {
  const folders = org.folders.map((f) =>
    f.id === folderId ? { ...f, collapsed: !f.collapsed } : f,
  );
  return normalizeServerOrg({
    ...org,
    folders,
    updatedAt: Date.now(),
  });
}

export function createServerFolder(
  org: UserServerOrganization,
  params: {
    name: string;
    color?: string;
    serverIds: string[];
    pinned?: boolean;
  },
): { nextOrg: UserServerOrganization; folderId: string } {
  const folderId = createFolderId();
  const cleanServerIds = Array.from(new Set(params.serverIds.filter(Boolean)));
  const cleanSet = new Set(cleanServerIds);

  const cleanedFolders = org.folders
    .map((f) => ({
      ...f,
      serverIds: f.serverIds.filter((sid) => !cleanSet.has(sid)),
    }))
    .filter((f) => f.serverIds.length > 0);

  const newFolder: ServerFolder = {
    id: folderId,
    name: params.name.trim().slice(0, 32) || 'New Folder',
    color: sanitizeColor(params.color),
    serverIds: cleanServerIds,
    collapsed: false,
    pinned: Boolean(params.pinned),
    createdAt: Date.now(),
  };

  // Insert folder token at first removed server's position if present
  const firstServerToken = cleanServerIds[0] ? serverToken(cleanServerIds[0]) : null;
  const fToken = folderToken(folderId);
  const nextOrder: string[] = [];
  let inserted = false;
  for (const tok of org.entryOrder) {
    if (tok.startsWith('srv:') && cleanSet.has(tok.slice(4))) {
      if (!inserted && tok === firstServerToken) {
        nextOrder.push(fToken);
        inserted = true;
      }
      continue;
    }
    nextOrder.push(tok);
  }
  if (!inserted) {
    nextOrder.push(fToken);
  }

  const nextOrg = normalizeServerOrg({
    ...org,
    folders: [...cleanedFolders, newFolder],
    pinnedServerIds: org.pinnedServerIds.filter((sid) => !cleanSet.has(sid)),
    entryOrder: nextOrder,
    updatedAt: Date.now(),
  });
  return { nextOrg, folderId };
}

export function updateServerFolder(
  org: UserServerOrganization,
  folderId: string,
  params: {
    name: string;
    color?: string;
    serverIds?: string[];
    pinned?: boolean;
  },
): UserServerOrganization {
  const existing = org.folders.find((f) => f.id === folderId);
  if (!existing) return org;

  const nextServerIds = params.serverIds
    ? Array.from(new Set(params.serverIds.filter(Boolean)))
    : existing.serverIds;
  const nextSet = new Set(nextServerIds);
  const releasedServers = existing.serverIds.filter((sid) => !nextSet.has(sid));

  const folders = org.folders
    .map((f) => {
      if (f.id === folderId) {
        return {
          ...f,
          name: params.name.trim().slice(0, 32) || f.name,
          color: params.color ? sanitizeColor(params.color) : f.color,
          serverIds: nextServerIds,
          pinned: params.pinned !== undefined ? params.pinned : f.pinned,
        };
      }
      return {
        ...f,
        serverIds: f.serverIds.filter((sid) => !nextSet.has(sid)),
      };
    })
    .filter((f) => f.serverIds.length > 0 || f.id === folderId);

  // Restore any servers removed from the folder back into entryOrder near folder token
  const fTok = folderToken(folderId);
  const nextOrder: string[] = [];
  for (const tok of org.entryOrder) {
    if (tok.startsWith('srv:') && nextSet.has(tok.slice(4))) {
      continue;
    }
    nextOrder.push(tok);
    if (tok === fTok && releasedServers.length > 0) {
      for (const sid of releasedServers) {
        const sTok = serverToken(sid);
        if (!nextOrder.includes(sTok)) nextOrder.push(sTok);
      }
    }
  }
  for (const sid of releasedServers) {
    const sTok = serverToken(sid);
    if (!nextOrder.includes(sTok)) nextOrder.push(sTok);
  }

  return normalizeServerOrg({
    ...org,
    folders,
    pinnedServerIds: org.pinnedServerIds.filter((sid) => !nextSet.has(sid)),
    entryOrder: nextOrder,
    updatedAt: Date.now(),
  });
}

export function addServerToFolder(
  org: UserServerOrganization,
  serverId: string,
  folderId: string,
): UserServerOrganization {
  const folders = org.folders
    .map((f) => {
      if (f.id === folderId) {
        if (f.serverIds.includes(serverId)) return f;
        return { ...f, serverIds: [...f.serverIds, serverId], collapsed: false };
      }
      return { ...f, serverIds: f.serverIds.filter((id) => id !== serverId) };
    })
    .filter((f) => f.serverIds.length > 0);

  return normalizeServerOrg({
    ...org,
    folders,
    pinnedServerIds: org.pinnedServerIds.filter((id) => id !== serverId),
    entryOrder: org.entryOrder.filter((tok) => tok !== serverToken(serverId)),
    updatedAt: Date.now(),
  });
}

export function removeServerFromFolder(
  org: UserServerOrganization,
  serverId: string,
): UserServerOrganization {
  const sourceFolder = org.folders.find((f) => f.serverIds.includes(serverId));
  if (!sourceFolder) return org;

  const folders = org.folders
    .map((f) =>
      f.id === sourceFolder.id
        ? { ...f, serverIds: f.serverIds.filter((id) => id !== serverId) }
        : f,
    )
    .filter((f) => f.serverIds.length > 0);

  const fTok = folderToken(sourceFolder.id);
  const sTok = serverToken(serverId);
  const nextOrder: string[] = [];
  let inserted = false;
  for (const tok of org.entryOrder) {
    if (tok === fTok) {
      if (folders.some((f) => f.id === sourceFolder.id)) {
        nextOrder.push(tok);
      }
      nextOrder.push(sTok);
      inserted = true;
    } else if (tok !== sTok) {
      nextOrder.push(tok);
    }
  }
  if (!inserted) nextOrder.push(sTok);

  return normalizeServerOrg({
    ...org,
    folders,
    entryOrder: nextOrder,
    updatedAt: Date.now(),
  });
}

export function dissolveServerFolder(
  org: UserServerOrganization,
  folderId: string,
): UserServerOrganization {
  const target = org.folders.find((f) => f.id === folderId);
  if (!target) return org;

  const fTok = folderToken(folderId);
  const releasedTokens = target.serverIds.map(serverToken);
  const nextOrder: string[] = [];
  let inserted = false;
  for (const tok of org.entryOrder) {
    if (tok === fTok) {
      nextOrder.push(...releasedTokens);
      inserted = true;
    } else {
      nextOrder.push(tok);
    }
  }
  if (!inserted) {
    nextOrder.push(...releasedTokens);
  }

  return normalizeServerOrg({
    ...org,
    folders: org.folders.filter((f) => f.id !== folderId),
    entryOrder: nextOrder,
    updatedAt: Date.now(),
  });
}

export function reorderRailEntries(
  org: UserServerOrganization,
  allVisibleTokens: string[],
  sourceToken: string,
  targetToken: string,
  position: 'before' | 'after',
): UserServerOrganization {
  if (!sourceToken || !targetToken || sourceToken === targetToken) return org;
  const baseOrder = Array.from(new Set([...org.entryOrder, ...allVisibleTokens]));
  const filtered = baseOrder.filter((t) => t !== sourceToken);
  const targetIdx = filtered.indexOf(targetToken);
  if (targetIdx === -1) return org;
  const insertAt = position === 'before' ? targetIdx : targetIdx + 1;
  filtered.splice(insertAt, 0, sourceToken);

  return normalizeServerOrg({
    ...org,
    entryOrder: filtered,
    updatedAt: Date.now(),
  });
}

export function buildRailSections(
  servers: ServerProfile[],
  org: UserServerOrganization,
): {
  pinnedEntries: RailEntry[];
  unpinnedEntries: RailEntry[];
  pinnedServerSet: Set<string>;
  serverFolderMap: Map<string, ServerFolder>;
  allTopTokens: string[];
} {
  const serverById = new Map<string, ServerProfile>();
  for (const srv of servers) {
    serverById.set(srv.id, srv);
  }

  const pinnedServerSet = new Set(org.pinnedServerIds);
  const serverFolderMap = new Map<string, ServerFolder>();
  const entryByToken = new Map<string, RailEntry>();

  for (const folder of org.folders) {
    const memberServers: ServerProfile[] = [];
    for (const sid of folder.serverIds) {
      const srv = serverById.get(sid);
      if (srv) {
        memberServers.push(srv);
        serverFolderMap.set(sid, folder);
      }
    }
    if (memberServers.length > 0) {
      const tok = folderToken(folder.id);
      entryByToken.set(tok, {
        kind: 'folder',
        token: tok,
        folder,
        servers: memberServers,
        pinned: folder.pinned,
      });
    }
  }

  for (const srv of servers) {
    if (serverFolderMap.has(srv.id)) continue;
    const tok = serverToken(srv.id);
    entryByToken.set(tok, {
      kind: 'server',
      token: tok,
      server: srv,
      pinned: pinnedServerSet.has(srv.id),
    });
  }

  const orderedEntries: RailEntry[] = [];
  const usedTokens = new Set<string>();

  for (const tok of org.entryOrder) {
    const entry = entryByToken.get(tok);
    if (entry && !usedTokens.has(tok)) {
      usedTokens.add(tok);
      orderedEntries.push(entry);
    }
  }

  // Append any unpositioned servers or folders preserving native server sort
  for (const srv of servers) {
    const folder = serverFolderMap.get(srv.id);
    const tok = folder ? folderToken(folder.id) : serverToken(srv.id);
    if (usedTokens.has(tok)) continue;
    const entry = entryByToken.get(tok);
    if (entry) {
      usedTokens.add(tok);
      orderedEntries.push(entry);
    }
  }

  const pinnedEntries: RailEntry[] = [];
  const unpinnedEntries: RailEntry[] = [];
  for (const entry of orderedEntries) {
    if (entry.pinned) {
      pinnedEntries.push(entry);
    } else {
      unpinnedEntries.push(entry);
    }
  }

  return {
    pinnedEntries,
    unpinnedEntries,
    pinnedServerSet,
    serverFolderMap,
    allTopTokens: orderedEntries.map((e) => e.token),
  };
}
