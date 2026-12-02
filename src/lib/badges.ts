import { dbOnValue, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { recordAdminLog } from './adminLogs';
import { safeMediaUrl, type UserProfile } from './storage';

export const SUPER_ADMIN_EMAIL = 'developer@gmail.com';
export const ADMIN_EMAIL = SUPER_ADMIN_EMAIL;
export const MAX_EQUIPPED_BADGES = 7;

export interface GlobalBadge {
  id: string;
  name: string;
  imageUrl: string;
  assignedUserIds: string[];
  createdAt: number;
  createdBy: string;
}

const PLATFORM_ADMINS_CACHE_KEY = 'talky_platform_admin_ids_v1';
let cachedPlatformAdminIds: Set<string> = new Set();

try {
  const raw = localStorage.getItem(PLATFORM_ADMINS_CACHE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedPlatformAdminIds = new Set(
        parsed.filter((id): id is string => typeof id === 'string' && id.length > 0),
      );
    }
  }
} catch {
  // Ignore invalid local cache
}

export function getCachedPlatformAdminIds(): string[] {
  return Array.from(cachedPlatformAdminIds);
}

export function subscribeToPlatformAdminIds(
  onChange: (adminIds: string[]) => void,
): () => void {
  return dbOnValue(dbRef('platformAdmins'), (snap) => {
    if (!snap.exists()) {
      cachedPlatformAdminIds = new Set();
      try {
        localStorage.removeItem(PLATFORM_ADMINS_CACHE_KEY);
      } catch {
        // Ignore
      }
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, unknown>;
    const ids = Object.entries(raw)
      .filter(([, enabled]) => Boolean(enabled))
      .map(([uid]) => uid);
    cachedPlatformAdminIds = new Set(ids);
    try {
      localStorage.setItem(PLATFORM_ADMINS_CACHE_KEY, JSON.stringify(ids));
    } catch {
      // Ignore
    }
    onChange(ids);
  });
}

export function isSuperAdmin(
  user: Pick<UserProfile, 'email'> | null | undefined,
): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function isAdminUser(
  user:
    | Partial<Pick<UserProfile, 'id' | 'email' | 'isPlatformAdmin'>>
    | null
    | undefined,
): boolean {
  if (!user) return false;
  if (user.email && user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
    return true;
  }
  if (user.isPlatformAdmin) return true;
  if (user.id && cachedPlatformAdminIds.has(user.id)) return true;
  return false;
}

export async function setUserPlatformAdmin(
  actingUser: UserProfile,
  targetUser: Pick<UserProfile, 'id' | 'email' | 'username' | 'displayName'>,
  makeAdmin: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can update Full Admin access.' };
  }
  if (isSuperAdmin(targetUser) && !makeAdmin) {
    return { ok: false, error: 'The primary Super Admin cannot be removed.' };
  }
  const now = Date.now();
  try {
    await dbUpdate(dbRef(), {
      [`platformAdmins/${targetUser.id}`]: makeAdmin ? true : null,
      [`users/${targetUser.id}/isPlatformAdmin`]: makeAdmin,
      [`users/${targetUser.id}/updatedAt`]: now,
    });
    await recordAdminLog({
      category: 'admin',
      action: makeAdmin
        ? `Granted Full Admin access to @${targetUser.username}`
        : `Revoked Full Admin access from @${targetUser.username}`,
      actor: actingUser,
      targetId: targetUser.id,
      targetName: `${targetUser.displayName || targetUser.username} (@${targetUser.username})`,
      details: targetUser.email || null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update Full Admin status.';
    return { ok: false, error: msg };
  }
}

function cleanUserIdList(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return Array.from(
    new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
  );
}

export function normalizeGlobalBadge(
  raw: Partial<GlobalBadge> & { id: string },
): GlobalBadge | null {
  const imageUrl = safeMediaUrl(raw.imageUrl);
  if (!imageUrl) return null;
  return {
    id: raw.id,
    name: raw.name?.trim() ? raw.name.trim().slice(0, 40) : 'Badge',
    imageUrl,
    assignedUserIds: cleanUserIdList(raw.assignedUserIds),
    createdAt: Number(raw.createdAt) || 0,
    createdBy: raw.createdBy || '',
  };
}

export function subscribeToGlobalBadges(
  onChange: (badges: GlobalBadge[]) => void,
): () => void {
  return dbOnValue(dbRef('badges'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<GlobalBadge>>;
    const list: GlobalBadge[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      if (!entry || typeof entry !== 'object') continue;
      const normalized = normalizeGlobalBadge({ ...entry, id });
      if (normalized) list.push(normalized);
    }
    list.sort((a, b) => a.createdAt - b.createdAt);
    onChange(list);
  });
}

export function getUserAssignedBadges(
  badges: GlobalBadge[],
  userId: string | null | undefined,
): GlobalBadge[] {
  if (!userId || !badges.length) return [];
  return badges.filter((b) => b.assignedUserIds.includes(userId));
}

export function getUserEquippedBadges(
  badges: GlobalBadge[],
  user: Pick<UserProfile, 'id' | 'equippedBadgeIds'> | null | undefined,
): GlobalBadge[] {
  if (!user?.id || !user.equippedBadgeIds?.length || !badges.length) return [];
  const byId = new Map<string, GlobalBadge>();
  for (const b of badges) {
    if (b.assignedUserIds.includes(user.id)) {
      byId.set(b.id, b);
    }
  }
  const equipped: GlobalBadge[] = [];
  for (const id of user.equippedBadgeIds) {
    const found = byId.get(id);
    if (found && !equipped.some((e) => e.id === found.id)) {
      equipped.push(found);
      if (equipped.length >= MAX_EQUIPPED_BADGES) break;
    }
  }
  return equipped;
}

export async function createGlobalBadge(
  actingUser: UserProfile,
  params: {
    name: string;
    imageUrl: string;
    assignedUserIds: string[];
  },
): Promise<{ ok: boolean; badge?: GlobalBadge; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can create badges.' };
  }
  const cleanName = params.name.trim().slice(0, 40);
  const cleanImage = safeMediaUrl(params.imageUrl);
  if (!cleanName) {
    return { ok: false, error: 'Badge name is required.' };
  }
  if (!cleanImage) {
    return { ok: false, error: 'Badge image is required.' };
  }

  const assigned = Array.from(new Set(params.assignedUserIds)).filter(Boolean);
  const id = `badge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const payload: GlobalBadge = {
    id,
    name: cleanName,
    imageUrl: cleanImage,
    assignedUserIds: assigned,
    createdAt: Date.now(),
    createdBy: actingUser.id,
  };

  try {
    await dbSet(dbRef(`badges/${id}`), payload);
    await recordAdminLog({
      category: 'badges',
      action: `Created badge "${cleanName}"`,
      actor: actingUser,
      targetId: id,
      targetName: cleanName,
      details: `Assigned to ${assigned.length} user(s)`,
    });
    return { ok: true, badge: payload };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not create badge.';
    return { ok: false, error: msg };
  }
}

export async function updateBadgeAssignments(
  actingUser: UserProfile,
  badgeId: string,
  assignedUserIds: string[],
  badgeName?: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can update badge assignments.' };
  }
  const cleanAssigned = Array.from(new Set(assignedUserIds)).filter(Boolean);
  try {
    await dbUpdate(dbRef(`badges/${badgeId}`), {
      assignedUserIds: cleanAssigned,
    });
    await recordAdminLog({
      category: 'badges',
      action: `Updated recipients for badge "${badgeName || badgeId}"`,
      actor: actingUser,
      targetId: badgeId,
      targetName: badgeName || badgeId,
      details: `${cleanAssigned.length} recipient(s)`,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update badge recipients.';
    return { ok: false, error: msg };
  }
}

export async function deleteGlobalBadge(
  actingUser: UserProfile,
  badge: GlobalBadge,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete badges.' };
  }
  try {
    await dbRemove(dbRef(`badges/${badge.id}`));
    removeMediaFromRegistryAndCloudinary(badge.imageUrl).catch(() => {});
    await recordAdminLog({
      category: 'badges',
      action: `Deleted badge "${badge.name}"`,
      actor: actingUser,
      targetId: badge.id,
      targetName: badge.name,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not delete badge.';
    return { ok: false, error: msg };
  }
}
