import { dbGet, dbOnValue, dbPush, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { recordAdminLog } from './adminLogs';
import { DEFAULT_CROP, safeMediaUrl, type MediaCrop, type UserProfile } from './storage';

export const SUPER_ADMIN_EMAIL = 'developer@gmail.com';
export const ADMIN_EMAIL = SUPER_ADMIN_EMAIL;
export const MAX_EQUIPPED_BADGES = 7;

export interface GlobalBadge {
  id: string;
  name: string;
  imageUrl: string;
  assignedUserIds: string[];
  allowApplications?: boolean;
  applicationPrompt?: string;
  createdAt: number;
  createdBy: string;
}

export type BadgeApplicationStatus = 'pending' | 'accepted' | 'declined';

export interface BadgeApplication {
  id: string;
  badgeId: string;
  badgeName: string;
  badgeImageUrl: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  reason: string;
  proofUrl: string;
  status: BadgeApplicationStatus;
  adminNote: string;
  submittedAt: number;
  reviewedAt: number | null;
  reviewedBy: string | null;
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
    allowApplications: Boolean(raw.allowApplications),
    applicationPrompt:
      typeof raw.applicationPrompt === 'string'
        ? raw.applicationPrompt.trim().slice(0, 240)
        : '',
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

async function syncBadgeEquipForUsers(
  badgeId: string,
  addedUserIds: string[],
  removedUserIds: string[] = [],
): Promise<void> {
  const targetIds = Array.from(new Set([...addedUserIds, ...removedUserIds])).filter(Boolean);
  if (targetIds.length === 0) return;
  const addedSet = new Set(addedUserIds);
  const removedSet = new Set(removedUserIds);
  const updates: Record<string, unknown> = {};

  await Promise.all(
    targetIds.map(async (uid) => {
      try {
        const snap = await dbGet(dbRef(`users/${uid}/equippedBadgeIds`));
        const raw = snap.exists() ? snap.val() : [];
        const current = cleanUserIdList(raw);
        let next = current;

        if (addedSet.has(uid)) {
          if (!current.includes(badgeId) && current.length < MAX_EQUIPPED_BADGES) {
            next = [...current, badgeId];
          }
        } else if (removedSet.has(uid)) {
          if (current.includes(badgeId)) {
            next = current.filter((id) => id !== badgeId);
          }
        }

        if (next !== current) {
          updates[`users/${uid}/equippedBadgeIds`] = next;
          updates[`users/${uid}/updatedAt`] = Date.now();
        }
      } catch {
        // Non-fatal if user node is missing
      }
    }),
  );

  if (Object.keys(updates).length > 0) {
    await dbUpdate(dbRef(), updates).catch(() => {});
  }
}

export async function grantRewardBadgeToUser(
  badgeId: string | null | undefined,
  targetUserId: string,
): Promise<{ granted: boolean; badge?: GlobalBadge }> {
  if (!badgeId || !targetUserId) {
    return { granted: false };
  }
  try {
    const badgeSnap = await dbGet(dbRef(`badges/${badgeId}`));
    if (!badgeSnap.exists()) {
      return { granted: false };
    }
    const raw = badgeSnap.val() as Partial<GlobalBadge>;
    const normalized = normalizeGlobalBadge({ ...raw, id: badgeId });
    if (!normalized) {
      return { granted: false };
    }

    if (!normalized.assignedUserIds.includes(targetUserId)) {
      const nextAssigned = [...normalized.assignedUserIds, targetUserId];
      await dbUpdate(dbRef(`badges/${badgeId}`), {
        assignedUserIds: nextAssigned,
      });
    }
    await syncBadgeEquipForUsers(badgeId, [targetUserId], []);
    return { granted: true, badge: normalized };
  } catch {
    return { granted: false };
  }
}

export async function createGlobalBadge(
  actingUser: UserProfile,
  params: {
    name: string;
    imageUrl: string;
    assignedUserIds: string[];
    allowApplications?: boolean;
    applicationPrompt?: string;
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
    allowApplications: Boolean(params.allowApplications),
    applicationPrompt: (params.applicationPrompt || '').trim().slice(0, 240),
    createdAt: Date.now(),
    createdBy: actingUser.id,
  };

  try {
    await dbSet(dbRef(`badges/${id}`), payload);
    await syncBadgeEquipForUsers(id, assigned, []);
    await recordAdminLog({
      category: 'badges',
      action: `Created badge "${cleanName}"`,
      actor: actingUser,
      targetId: id,
      targetName: cleanName,
      details: `Assigned to ${assigned.length} user(s)${payload.allowApplications ? ' • Applications Open' : ''}`,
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
  previousAssignedUserIds: string[] = [],
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can update badge assignments.' };
  }
  const cleanAssigned = Array.from(new Set(assignedUserIds)).filter(Boolean);
  const prevSet = new Set(previousAssignedUserIds);
  const nextSet = new Set(cleanAssigned);
  const added = cleanAssigned.filter((id) => !prevSet.has(id));
  const removed = previousAssignedUserIds.filter((id) => !nextSet.has(id));

  try {
    await dbUpdate(dbRef(`badges/${badgeId}`), {
      assignedUserIds: cleanAssigned,
    });
    await syncBadgeEquipForUsers(badgeId, added, removed);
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

export async function updateBadgeDetails(
  actingUser: UserProfile,
  badge: GlobalBadge,
  params: {
    allowApplications?: boolean;
    applicationPrompt?: string;
    name?: string;
  },
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can edit badge settings.' };
  }
  const updates: Record<string, unknown> = {};
  if (typeof params.name === 'string' && params.name.trim()) {
    updates.name = params.name.trim().slice(0, 40);
  }
  if (typeof params.allowApplications === 'boolean') {
    updates.allowApplications = params.allowApplications;
  }
  if (typeof params.applicationPrompt === 'string') {
    updates.applicationPrompt = params.applicationPrompt.trim().slice(0, 240);
  }
  if (Object.keys(updates).length === 0) return { ok: true };

  try {
    await dbUpdate(dbRef(`badges/${badge.id}`), updates);
    await recordAdminLog({
      category: 'badges',
      action: `Updated badge settings for "${(updates.name as string) || badge.name}"`,
      actor: actingUser,
      targetId: badge.id,
      targetName: (updates.name as string) || badge.name,
      details:
        typeof updates.allowApplications === 'boolean'
          ? updates.allowApplications
            ? 'Applications opened'
            : 'Applications closed'
          : null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update badge settings.';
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

export function normalizeBadgeApplication(
  id: string,
  raw: Partial<BadgeApplication>,
): BadgeApplication | null {
  if (!raw || typeof raw !== 'object' || !raw.userId || !raw.badgeId) return null;
  const status: BadgeApplicationStatus =
    raw.status === 'accepted' || raw.status === 'declined' ? raw.status : 'pending';
  return {
    id,
    badgeId: String(raw.badgeId),
    badgeName: String(raw.badgeName || 'Badge'),
    badgeImageUrl: safeMediaUrl(raw.badgeImageUrl) || '',
    userId: String(raw.userId),
    username: String(raw.username || 'user'),
    displayName: String(raw.displayName || raw.username || 'User'),
    email: String(raw.email || ''),
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarColor: String(raw.avatarColor || '#262626'),
    avatarCrop: raw.avatarCrop || { ...DEFAULT_CROP },
    reason: typeof raw.reason === 'string' ? raw.reason : '',
    proofUrl: typeof raw.proofUrl === 'string' ? raw.proofUrl : '',
    status,
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    submittedAt: Number(raw.submittedAt) || Date.now(),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
  };
}

export async function submitBadgeApplication(
  user: UserProfile,
  badge: GlobalBadge,
  params: { reason: string; proofUrl?: string },
): Promise<{ ok: boolean; application?: BadgeApplication; error?: string }> {
  if (!badge.allowApplications) {
    return { ok: false, error: 'Applications are currently closed for this badge.' };
  }
  if (badge.assignedUserIds.includes(user.id)) {
    return { ok: false, error: 'You already have this badge.' };
  }
  const reason = params.reason.trim().slice(0, 500);
  const proofUrl = (params.proofUrl || '').trim().slice(0, 200);
  if (reason.length < 8) {
    return {
      ok: false,
      error: 'Please write at least 8 characters explaining why you are applying for this badge.',
    };
  }

  try {
    const newRef = dbPush(dbRef('badgeApplications'));
    const id = newRef.key || `bapp_${Date.now().toString(36)}`;
    const record: BadgeApplication = {
      id,
      badgeId: badge.id,
      badgeName: badge.name,
      badgeImageUrl: badge.imageUrl,
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      avatarColor: user.avatarColor || '#262626',
      avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
      reason,
      proofUrl,
      status: 'pending',
      adminNote: '',
      submittedAt: Date.now(),
      reviewedAt: null,
      reviewedBy: null,
    };

    await dbSet(newRef, record);
    await recordAdminLog({
      category: 'badges',
      action: `@${user.username} applied for badge "${badge.name}"`,
      actor: user,
      targetId: badge.id,
      targetName: badge.name,
    });
    return { ok: true, application: record };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to submit badge application.',
    };
  }
}

export function subscribeToAllBadgeApplications(
  onChange: (apps: BadgeApplication[]) => void,
): () => void {
  return dbOnValue(dbRef('badgeApplications'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<BadgeApplication>>;
    const list: BadgeApplication[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const normalized = normalizeBadgeApplication(id, entry);
      if (normalized) list.push(normalized);
    }
    list.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(list);
  });
}

export function subscribeToUserBadgeApplications(
  userId: string,
  onChange: (apps: BadgeApplication[]) => void,
): () => void {
  return subscribeToAllBadgeApplications((all) => {
    onChange(all.filter((a) => a.userId === userId));
  });
}

export async function reviewBadgeApplication(
  actingUser: UserProfile,
  badge: GlobalBadge | undefined,
  app: BadgeApplication,
  status: BadgeApplicationStatus,
  adminNote: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can review badge applications.' };
  }
  const now = Date.now();
  try {
    const updates: Record<string, unknown> = {
      [`badgeApplications/${app.id}/status`]: status,
      [`badgeApplications/${app.id}/adminNote`]: adminNote.trim().slice(0, 400),
      [`badgeApplications/${app.id}/reviewedAt`]: now,
      [`badgeApplications/${app.id}/reviewedBy`]: actingUser.email || actingUser.username,
    };

    let granted = false;
    if (status === 'accepted' && badge) {
      const nextAssigned = Array.from(new Set([...badge.assignedUserIds, app.userId]));
      updates[`badges/${badge.id}/assignedUserIds`] = nextAssigned;
      granted = true;
    }

    await dbUpdate(dbRef(), updates);
    if (granted && badge) {
      await syncBadgeEquipForUsers(badge.id, [app.userId], []);
    }

    await recordAdminLog({
      category: 'badges',
      action:
        status === 'accepted'
          ? `Accepted @${app.username}'s application & granted badge "${app.badgeName}"`
          : status === 'declined'
            ? `Declined @${app.username}'s application for badge "${app.badgeName}"`
            : `Updated badge application for @${app.username} to ${status}`,
      actor: actingUser,
      targetId: app.userId,
      targetName: `${app.displayName} (@${app.username})`,
      details: adminNote.trim() || null,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update badge application.',
    };
  }
}

export async function deleteBadgeApplication(
  actingUser: UserProfile,
  appId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete badge applications.' };
  }
  try {
    await dbRemove(dbRef(`badgeApplications/${appId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete badge application.',
    };
  }
}
