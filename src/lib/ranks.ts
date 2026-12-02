import { dbOnValue, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { recordAdminLog } from './adminLogs';
import { isAdminUser } from './badges';
import type { RoleIconId } from './roles';
import type { UserProfile } from './storage';

export interface GlobalRankPermissions {
  muteAnyServer: boolean;
  deleteAnyMessage: boolean;
  pinAnyMessage: boolean;
  kickAnyServer: boolean;
  manageChannelsAnyServer: boolean;
  manageServerAnyServer: boolean;
  manageRolesAnyServer: boolean;
  manageAutoModAnyServer: boolean;
  speakInLockedAnyServer: boolean;
  bypassSlowmodeAnyServer: boolean;
  bypassAutoModAnyServer: boolean;
  viewPrivateChannelsAnyServer: boolean;
  fullAccessAnyServer: boolean;
}

export interface GlobalRank {
  id: string;
  name: string;
  icon: RoleIconId;
  color: string;
  colorEnd?: string;
  glowEnabled?: boolean;
  hierarchyLevel: number; // Higher number = higher authority
  permissions: GlobalRankPermissions;
  createdAt: number;
  createdBy: string;
}

export const GLOBAL_RANK_PERMISSION_ITEMS: Array<{
  key: keyof GlobalRankPermissions;
  label: string;
  description: string;
  category: 'moderation' | 'management' | 'power';
}> = [
  {
    key: 'muteAnyServer',
    label: 'Mute / Timeout in Any Server',
    description: 'Mute or clear timeouts on members across all servers.',
    category: 'moderation',
  },
  {
    key: 'deleteAnyMessage',
    label: 'Delete Messages in Any Server',
    description: 'Delete messages posted by members in any server channel.',
    category: 'moderation',
  },
  {
    key: 'pinAnyMessage',
    label: 'Pin / Unpin in Any Server',
    description: 'Pin or unpin messages and polls in any server.',
    category: 'moderation',
  },
  {
    key: 'kickAnyServer',
    label: 'Kick in Any Server',
    description: 'Remove disruptive members from any community server.',
    category: 'moderation',
  },
  {
    key: 'bypassAutoModAnyServer',
    label: 'Bypass AutoMod Everywhere',
    description: 'Exempt from banned-word and anti-spam rules in all servers.',
    category: 'moderation',
  },
  {
    key: 'bypassSlowmodeAnyServer',
    label: 'Bypass Cooldown Everywhere',
    description: 'Send messages without slowmode waits across all servers.',
    category: 'moderation',
  },
  {
    key: 'speakInLockedAnyServer',
    label: 'Speak in Read-Only Channels',
    description: 'Send messages even when channels are locked.',
    category: 'moderation',
  },
  {
    key: 'manageChannelsAnyServer',
    label: 'Manage Channels in Any Server',
    description: 'Create, edit, reorder, and delete channels across servers.',
    category: 'management',
  },
  {
    key: 'manageRolesAnyServer',
    label: 'Manage & Assign Roles Anywhere',
    description: 'Edit and assign server roles on any server.',
    category: 'management',
  },
  {
    key: 'manageAutoModAnyServer',
    label: 'Manage AutoMod Anywhere',
    description: 'Update AutoMod filters across any server.',
    category: 'management',
  },
  {
    key: 'manageServerAnyServer',
    label: 'Manage Any Server Settings',
    description: 'Open and update server settings on any server.',
    category: 'management',
  },
  {
    key: 'viewPrivateChannelsAnyServer',
    label: 'View Private Channels Anywhere',
    description: 'Access private and hidden channels in any server.',
    category: 'power',
  },
  {
    key: 'fullAccessAnyServer',
    label: 'Do Anything (Full Global Power)',
    description: 'Grants complete moderator and administrator capabilities on every server.',
    category: 'power',
  },
];

export const DEFAULT_GLOBAL_RANK_PERMISSIONS: GlobalRankPermissions = {
  muteAnyServer: false,
  deleteAnyMessage: false,
  pinAnyMessage: false,
  kickAnyServer: false,
  manageChannelsAnyServer: false,
  manageServerAnyServer: false,
  manageRolesAnyServer: false,
  manageAutoModAnyServer: false,
  speakInLockedAnyServer: false,
  bypassSlowmodeAnyServer: false,
  bypassAutoModAnyServer: false,
  viewPrivateChannelsAnyServer: false,
  fullAccessAnyServer: false,
};

export const ALL_FALSE_RANK_PERMISSIONS: GlobalRankPermissions = {
  ...DEFAULT_GLOBAL_RANK_PERMISSIONS,
};

const VALID_ICONS: RoleIconId[] = [
  'none',
  'crown',
  'shield',
  'sparkles',
  'star',
  'bolt',
  'flame',
  'terminal',
  'heart',
  'gem',
];

let cachedRanks: GlobalRank[] = [];
const LOCAL_RANKS_CACHE_KEY = 'talky_global_ranks_cache_v1';

try {
  const raw = localStorage.getItem(LOCAL_RANKS_CACHE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedRanks = parsed;
    }
  }
} catch {
  // Ignore invalid cache
}

export function getCachedGlobalRanks(): GlobalRank[] {
  return cachedRanks;
}

export function normalizeGlobalRank(
  id: string,
  raw: Partial<GlobalRank>,
): GlobalRank | null {
  if (!raw || typeof raw !== 'object') return null;
  const name = typeof raw.name === 'string' && raw.name.trim()
    ? raw.name.trim().slice(0, 32)
    : 'Staff';
  const rawPerms = (raw.permissions || {}) as Partial<GlobalRankPermissions>;
  const permissions: GlobalRankPermissions = {
    muteAnyServer: Boolean(rawPerms.muteAnyServer),
    deleteAnyMessage: Boolean(rawPerms.deleteAnyMessage),
    pinAnyMessage: Boolean(rawPerms.pinAnyMessage),
    kickAnyServer: Boolean(rawPerms.kickAnyServer),
    manageChannelsAnyServer: Boolean(rawPerms.manageChannelsAnyServer),
    manageServerAnyServer: Boolean(rawPerms.manageServerAnyServer),
    manageRolesAnyServer: Boolean(rawPerms.manageRolesAnyServer),
    manageAutoModAnyServer: Boolean(rawPerms.manageAutoModAnyServer),
    speakInLockedAnyServer: Boolean(rawPerms.speakInLockedAnyServer),
    bypassSlowmodeAnyServer: Boolean(rawPerms.bypassSlowmodeAnyServer),
    bypassAutoModAnyServer: Boolean(rawPerms.bypassAutoModAnyServer),
    viewPrivateChannelsAnyServer: Boolean(rawPerms.viewPrivateChannelsAnyServer),
    fullAccessAnyServer: Boolean(rawPerms.fullAccessAnyServer),
  };

  return {
    id,
    name,
    icon: VALID_ICONS.includes(raw.icon as RoleIconId)
      ? (raw.icon as RoleIconId)
      : 'shield',
    color:
      typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color.trim())
        ? raw.color.trim().toLowerCase()
        : '#38bdf8',
    colorEnd:
      typeof raw.colorEnd === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.colorEnd.trim())
        ? raw.colorEnd.trim().toLowerCase()
        : undefined,
    glowEnabled: Boolean(raw.glowEnabled),
    hierarchyLevel:
      typeof raw.hierarchyLevel === 'number' && Number.isFinite(raw.hierarchyLevel)
        ? Math.max(1, Math.min(999, Math.round(raw.hierarchyLevel)))
        : 10,
    permissions,
    createdAt: Number(raw.createdAt) || Date.now(),
    createdBy: String(raw.createdBy || ''),
  };
}

export function subscribeToGlobalRanks(
  onChange: (ranks: GlobalRank[]) => void,
): () => void {
  return dbOnValue(dbRef('globalRanks'), (snap) => {
    if (!snap.exists()) {
      cachedRanks = [];
      try {
        localStorage.removeItem(LOCAL_RANKS_CACHE_KEY);
      } catch {
        // Ignore
      }
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<GlobalRank>>;
    const list: GlobalRank[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const normalized = normalizeGlobalRank(id, entry);
      if (normalized) list.push(normalized);
    }
    list.sort((a, b) => b.hierarchyLevel - a.hierarchyLevel || a.createdAt - b.createdAt);
    cachedRanks = list;
    try {
      localStorage.setItem(LOCAL_RANKS_CACHE_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
    onChange(list);
  });
}

export function getUserGlobalRank(
  user: Pick<UserProfile, 'staffRankId'> | null | undefined,
  ranksList: GlobalRank[] = cachedRanks,
): GlobalRank | null {
  if (!user?.staffRankId || !ranksList.length) return null;
  return ranksList.find((r) => r.id === user.staffRankId) ?? null;
}

export function getUserGlobalRankPermissions(
  user: Pick<UserProfile, 'staffRankId'> | null | undefined,
  ranksList: GlobalRank[] = cachedRanks,
): GlobalRankPermissions {
  const rank = getUserGlobalRank(user, ranksList);
  if (!rank) return ALL_FALSE_RANK_PERMISSIONS;
  return rank.permissions;
}

export function getUserGlobalHierarchyLevel(
  user: Pick<UserProfile, 'staffRankId' | 'email' | 'isPlatformAdmin' | 'id'> | null | undefined,
  ranksList: GlobalRank[] = cachedRanks,
): number {
  if (!user) return 0;
  if (isAdminUser(user as UserProfile)) return 10_000;
  const rank = getUserGlobalRank(user, ranksList);
  return rank ? rank.hierarchyLevel : 0;
}

export async function createGlobalRank(
  actingUser: UserProfile,
  params: {
    name: string;
    icon: RoleIconId;
    color: string;
    colorEnd?: string;
    glowEnabled?: boolean;
    hierarchyLevel: number;
    permissions: GlobalRankPermissions;
  },
): Promise<{ ok: boolean; rank?: GlobalRank; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can create global staff ranks.' };
  }
  const cleanName = params.name.trim().slice(0, 32);
  if (!cleanName) {
    return { ok: false, error: 'Rank name is required.' };
  }

  const id = `rank_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const normalized = normalizeGlobalRank(id, {
    ...params,
    name: cleanName,
    createdAt: Date.now(),
    createdBy: actingUser.id,
  });
  if (!normalized) {
    return { ok: false, error: 'Invalid rank configuration.' };
  }

  try {
    await dbSet(dbRef(`globalRanks/${id}`), normalized);
    await recordAdminLog({
      category: 'ranks',
      action: `Created global rank "${normalized.name}"`,
      actor: actingUser,
      targetId: normalized.id,
      targetName: normalized.name,
      details: `Power level ${normalized.hierarchyLevel}`,
    });
    return { ok: true, rank: normalized };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not create rank.',
    };
  }
}

export async function updateGlobalRank(
  actingUser: UserProfile,
  rankId: string,
  params: {
    name: string;
    icon: RoleIconId;
    color: string;
    colorEnd?: string;
    glowEnabled?: boolean;
    hierarchyLevel: number;
    permissions: GlobalRankPermissions;
  },
): Promise<{ ok: boolean; rank?: GlobalRank; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can edit global staff ranks.' };
  }
  const existing = cachedRanks.find((r) => r.id === rankId);
  const normalized = normalizeGlobalRank(rankId, {
    ...existing,
    ...params,
    createdAt: existing?.createdAt ?? Date.now(),
    createdBy: existing?.createdBy ?? actingUser.id,
  });
  if (!normalized) {
    return { ok: false, error: 'Invalid rank data.' };
  }

  try {
    await dbSet(dbRef(`globalRanks/${rankId}`), normalized);
    await recordAdminLog({
      category: 'ranks',
      action: `Updated global rank "${normalized.name}"`,
      actor: actingUser,
      targetId: normalized.id,
      targetName: normalized.name,
      details: `Power level ${normalized.hierarchyLevel}`,
    });
    return { ok: true, rank: normalized };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update rank.',
    };
  }
}

export async function deleteGlobalRank(
  actingUser: UserProfile,
  rank: GlobalRank,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete global staff ranks.' };
  }
  try {
    await dbRemove(dbRef(`globalRanks/${rank.id}`));
    await recordAdminLog({
      category: 'ranks',
      action: `Deleted global rank "${rank.name}"`,
      actor: actingUser,
      targetId: rank.id,
      targetName: rank.name,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete rank.',
    };
  }
}

export async function assignUserGlobalRank(
  actingUser: UserProfile,
  targetUser: Pick<UserProfile, 'id' | 'username' | 'displayName'>,
  rank: GlobalRank | null,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can assign global staff ranks.' };
  }
  try {
    await dbUpdate(dbRef(`users/${targetUser.id}`), {
      staffRankId: rank ? rank.id : null,
      updatedAt: Date.now(),
    });
    await recordAdminLog({
      category: 'ranks',
      action: rank
        ? `Assigned rank "${rank.name}" to @${targetUser.username}`
        : `Removed staff rank from @${targetUser.username}`,
      actor: actingUser,
      targetId: targetUser.id,
      targetName: `${targetUser.displayName || targetUser.username} (@${targetUser.username})`,
      details: rank ? `Rank ID: ${rank.id}` : null,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not assign global rank.',
    };
  }
}
