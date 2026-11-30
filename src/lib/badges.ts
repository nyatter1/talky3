import { dbOnValue, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { safeMediaUrl, type UserProfile } from './storage';

export const ADMIN_EMAIL = 'developer@gmail.com';
export const MAX_EQUIPPED_BADGES = 7;

export interface GlobalBadge {
  id: string;
  name: string;
  imageUrl: string;
  assignedUserIds: string[];
  createdAt: number;
  createdBy: string;
}

export function isAdminUser(user: UserProfile | null | undefined): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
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
    return { ok: false, error: 'Only developer@gmail.com can create badges.' };
  }
  const cleanName = params.name.trim().slice(0, 40);
  const cleanImage = safeMediaUrl(params.imageUrl);
  if (!cleanName) {
    return { ok: false, error: 'Badge name is required.' };
  }
  if (!cleanImage) {
    return { ok: false, error: 'Badge image is required.' };
  }

  const assigned = Array.from(new Set([actingUser.id, ...params.assignedUserIds])).filter(
    Boolean,
  );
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
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only developer@gmail.com can update badge assignments.' };
  }
  const cleanAssigned = Array.from(new Set([actingUser.id, ...assignedUserIds])).filter(
    Boolean,
  );
  try {
    await dbUpdate(dbRef(`badges/${badgeId}`), {
      assignedUserIds: cleanAssigned,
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
    return { ok: false, error: 'Only developer@gmail.com can delete badges.' };
  }
  try {
    await dbRemove(dbRef(`badges/${badge.id}`));
    removeMediaFromRegistryAndCloudinary(badge.imageUrl).catch(() => {});
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not delete badge.';
    return { ok: false, error: msg };
  }
}
