import { dbGet, dbOnValue, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { recordAdminLog } from './adminLogs';
import { isAdminUser } from './badges';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { getUserGlobalRank, type GlobalRank } from './ranks';
import { safeMediaUrl, updateUserProfile, type UserProfile } from './storage';
import {
  getCachedCustomAccessories,
  isVideoAssetUrl,
  registerCustomAccessoriesCache,
  type CustomAccessoryKind,
  type CustomAccessoryRecord,
  type CustomAccessoryStatus,
} from './customAccessoryRegistry';

export {
  getCachedCustomAccessories,
  getCachedCustomAccessoryById,
  isDirectAssetUrl,
  isVideoAssetUrl,
  type CustomAccessoryKind,
  type CustomAccessoryRecord,
  type CustomAccessoryStatus,
} from './customAccessoryRegistry';

export const CUSTOM_ACCESSORY_SLOTS: Array<{
  kind: CustomAccessoryKind;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    kind: 'avatar-decoration',
    label: 'Avatar Decoration',
    shortLabel: 'Decoration',
    description: 'Transparent PNG, WEBP, or GIF ring layered over your avatar.',
  },
  {
    kind: 'profile-effect',
    label: 'Profile Effect',
    shortLabel: 'Effect',
    description: 'Animated GIF, transparent PNG, or WebM overlay across the profile card.',
  },
  {
    kind: 'nameplate',
    label: 'Nameplate',
    shortLabel: 'Nameplate',
    description: 'Animated WebM, GIF, or PNG backdrop rendered behind member list rows.',
  },
  {
    kind: 'profile-frame',
    label: 'Profile Frame',
    shortLabel: 'Frame',
    description: 'Decorative transparent border frame wrapped around the profile card.',
  },
];

export function getAccessorySlotLabel(kind: CustomAccessoryKind): string {
  return CUSTOM_ACCESSORY_SLOTS.find((s) => s.kind === kind)?.label ?? 'Accessory';
}

export function isStaffOrAdminForAccessories(
  user: UserProfile | null | undefined,
  globalRanks?: GlobalRank[],
): boolean {
  if (!user) return false;
  if (isAdminUser(user)) return true;
  if (user.staffRankId && user.staffRankId.trim().length > 0) return true;
  if (globalRanks && getUserGlobalRank(user, globalRanks)) return true;
  return false;
}

function normalizeAccessoryAssetUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return safeMediaUrl(trimmed);
}

export function normalizeCustomAccessory(
  raw: Partial<CustomAccessoryRecord> & { id?: string },
  fallbackId = '',
): CustomAccessoryRecord | null {
  const id = String(raw.id || fallbackId || '').trim();
  const assetUrl = normalizeAccessoryAssetUrl(raw.assetUrl);
  if (!id || !assetUrl) return null;

  const validKind: CustomAccessoryKind =
    raw.kind === 'avatar-decoration' ||
    raw.kind === 'profile-effect' ||
    raw.kind === 'nameplate' ||
    raw.kind === 'profile-frame'
      ? raw.kind
      : 'avatar-decoration';

  const validStatus: CustomAccessoryStatus =
    raw.status === 'approved' || raw.status === 'declined' ? raw.status : 'pending';

  const assetType: 'image' | 'video' =
    raw.assetType === 'video' || isVideoAssetUrl(assetUrl) ? 'video' : 'image';

  return {
    id,
    kind: validKind,
    name: String(raw.name || 'Custom Accessory').trim().slice(0, 48) || 'Custom Accessory',
    description: String(raw.description || '').trim().slice(0, 160),
    category: String(raw.category || 'Community').trim().slice(0, 32) || 'Community',
    assetUrl,
    assetType,
    palette: String(raw.palette || 'white').trim() || 'white',
    creatorId: String(raw.creatorId || ''),
    creatorUsername: String(raw.creatorUsername || 'user'),
    creatorDisplayName: String(raw.creatorDisplayName || raw.creatorUsername || 'User'),
    creatorAvatarUrl: safeMediaUrl(raw.creatorAvatarUrl),
    isPublicInMarketplace: Boolean(raw.isPublicInMarketplace),
    status: validStatus,
    reviewedById: raw.reviewedById ? String(raw.reviewedById) : null,
    reviewedByName: raw.reviewedByName ? String(raw.reviewedByName) : null,
    reviewedAt:
      typeof raw.reviewedAt === 'number' && Number.isFinite(raw.reviewedAt)
        ? raw.reviewedAt
        : null,
    reviewNote: String(raw.reviewNote || '').trim().slice(0, 200),
    salesCount:
      typeof raw.salesCount === 'number' && Number.isFinite(raw.salesCount)
        ? Math.max(0, Math.floor(raw.salesCount))
        : 0,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now(),
    updatedAt:
      typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
        ? raw.updatedAt
        : Date.now(),
  };
}

const LOCAL_CACHE_KEY = 'talky_custom_accessories_v1';

try {
  const raw = localStorage.getItem(LOCAL_CACHE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      const normalized = parsed
        .map((item) =>
          item && typeof item === 'object'
            ? normalizeCustomAccessory(item as Partial<CustomAccessoryRecord>)
            : null,
        )
        .filter((x): x is CustomAccessoryRecord => x !== null);
      registerCustomAccessoriesCache(normalized);
    }
  }
} catch {
  // Ignore local cache errors
}

export function subscribeToCustomAccessories(
  onChange?: (items: CustomAccessoryRecord[]) => void,
): () => void {
  return dbOnValue(dbRef('customAccessories'), (snap) => {
    const rawMap = snap.exists()
      ? (snap.val() as Record<string, Partial<CustomAccessoryRecord> | undefined>)
      : {};
    const list: CustomAccessoryRecord[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      if (!entry) continue;
      const item = normalizeCustomAccessory(entry, id);
      if (item) list.push(item);
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    registerCustomAccessoriesCache(list);
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota issues
    }
    onChange?.(list);
  });
}

export function userOwnsCustomAccessory(
  user: UserProfile | null | undefined,
  accessory: CustomAccessoryRecord | null | undefined,
): boolean {
  if (!user || !accessory) return false;
  if (accessory.status !== 'approved') return false;
  if (accessory.creatorId === user.id) return true;
  return (user.ownedAccessoryIds ?? []).includes(accessory.id);
}

export function getEquippedSlotField(kind: CustomAccessoryKind): keyof Pick<
  UserProfile,
  'avatarDecorationId' | 'profileEffectId' | 'nameplateId' | 'profileFrameId'
> {
  switch (kind) {
    case 'avatar-decoration':
      return 'avatarDecorationId';
    case 'profile-effect':
      return 'profileEffectId';
    case 'nameplate':
      return 'nameplateId';
    case 'profile-frame':
      return 'profileFrameId';
  }
}

export function isCustomAccessoryEquipped(
  user: UserProfile,
  accessory: CustomAccessoryRecord,
): boolean {
  const field = getEquippedSlotField(accessory.kind);
  return (user[field] ?? null) === accessory.id;
}

export async function submitCustomAccessory(
  actingUser: UserProfile,
  params: {
    kind: CustomAccessoryKind;
    name: string;
    description?: string;
    category?: string;
    assetUrl: string;
    assetType?: 'image' | 'video';
    palette?: string;
    isPublicInMarketplace: boolean;
  },
): Promise<{ ok: boolean; accessory?: CustomAccessoryRecord; error?: string }> {
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in to upload accessories.' };
  }
  const cleanName = params.name.trim().slice(0, 48);
  if (!cleanName) {
    return { ok: false, error: 'Please enter a name for your accessory.' };
  }
  const cleanUrl = normalizeAccessoryAssetUrl(params.assetUrl);
  if (!cleanUrl) {
    return { ok: false, error: 'Please upload or provide a valid HTTPS asset URL.' };
  }

  const now = Date.now();
  const id = `custom_${params.kind}_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const assetType: 'image' | 'video' =
    params.assetType === 'video' || isVideoAssetUrl(cleanUrl) ? 'video' : 'image';

  const record: CustomAccessoryRecord = {
    id,
    kind: params.kind,
    name: cleanName,
    description: (params.description || '').trim().slice(0, 160),
    category: (params.category || 'Community').trim().slice(0, 32) || 'Community',
    assetUrl: cleanUrl,
    assetType,
    palette: (params.palette || 'white').trim() || 'white',
    creatorId: actingUser.id,
    creatorUsername: actingUser.username,
    creatorDisplayName: actingUser.displayName || actingUser.username,
    creatorAvatarUrl: actingUser.avatarUrl,
    isPublicInMarketplace: Boolean(params.isPublicInMarketplace),
    status: 'pending',
    reviewedById: null,
    reviewedByName: null,
    reviewedAt: null,
    reviewNote: '',
    salesCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  try {
    await dbSet(dbRef(`customAccessories/${id}`), record);
    return { ok: true, accessory: record };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not submit accessory.';
    return { ok: false, error: msg };
  }
}

export async function reviewCustomAccessorySubmission(params: {
  actingUser: UserProfile;
  globalRanks?: GlobalRank[];
  accessory: CustomAccessoryRecord;
  decision: 'approved' | 'declined';
  note?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { actingUser, globalRanks, accessory, decision, note } = params;
  if (!isStaffOrAdminForAccessories(actingUser, globalRanks)) {
    return { ok: false, error: 'Only admins or staff can review accessories.' };
  }

  const now = Date.now();
  const cleanNote = (note || '').trim().slice(0, 200);
  const updates: Record<string, unknown> = {
    [`customAccessories/${accessory.id}/status`]: decision,
    [`customAccessories/${accessory.id}/reviewedById`]: actingUser.id,
    [`customAccessories/${accessory.id}/reviewedByName`]:
      actingUser.displayName || actingUser.username,
    [`customAccessories/${accessory.id}/reviewedAt`]: now,
    [`customAccessories/${accessory.id}/reviewNote`]: cleanNote,
    [`customAccessories/${accessory.id}/updatedAt`]: now,
  };

  try {
    if (decision === 'approved' && accessory.creatorId) {
      const creatorOwnedSnap = await dbGet(
        dbRef(`users/${accessory.creatorId}/ownedAccessoryIds`),
      );
      const rawOwned = creatorOwnedSnap.exists() ? creatorOwnedSnap.val() : [];
      const existingList = Array.isArray(rawOwned)
        ? rawOwned
        : rawOwned && typeof rawOwned === 'object'
          ? Object.values(rawOwned as Record<string, unknown>)
          : [];
      const mergedOwned = Array.from(
        new Set([
          ...existingList.filter((x): x is string => typeof x === 'string' && x.length > 0),
          accessory.id,
        ]),
      );
      updates[`users/${accessory.creatorId}/ownedAccessoryIds`] = mergedOwned;
    }

    await dbUpdate(dbRef(), updates);

    await recordAdminLog({
      category: 'accessories',
      action: `${decision === 'approved' ? 'Approved' : 'Declined'} custom ${getAccessorySlotLabel(accessory.kind)} "${accessory.name}"`,
      actor: actingUser,
      targetId: accessory.creatorId,
      targetName: `${accessory.creatorDisplayName} (@${accessory.creatorUsername})`,
      details: cleanNote || (accessory.isPublicInMarketplace ? 'Public in Marketplace' : 'Private to Creator'),
    });

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update submission.';
    return { ok: false, error: msg };
  }
}

export async function updateCustomAccessoryVisibility(
  actingUser: UserProfile,
  accessory: CustomAccessoryRecord,
  isPublic: boolean,
  globalRanks?: GlobalRank[],
): Promise<{ ok: boolean; error?: string }> {
  const canEdit =
    accessory.creatorId === actingUser.id ||
    isStaffOrAdminForAccessories(actingUser, globalRanks);
  if (!canEdit) {
    return { ok: false, error: 'You cannot change visibility for this accessory.' };
  }

  try {
    await dbUpdate(dbRef(`customAccessories/${accessory.id}`), {
      isPublicInMarketplace: Boolean(isPublic),
      updatedAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update marketplace visibility.';
    return { ok: false, error: msg };
  }
}

export async function purchaseCustomAccessory(
  actingUser: UserProfile,
  accessory: CustomAccessoryRecord,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in.' };
  }
  if (accessory.status !== 'approved') {
    return { ok: false, error: 'This accessory is not approved yet.' };
  }
  if (!accessory.isPublicInMarketplace && accessory.creatorId !== actingUser.id) {
    return { ok: false, error: 'This accessory is private to its creator.' };
  }

  const currentOwned = actingUser.ownedAccessoryIds ?? [];
  if (currentOwned.includes(accessory.id) || accessory.creatorId === actingUser.id) {
    return { ok: true, user: actingUser };
  }

  const nextOwned = Array.from(new Set([...currentOwned, accessory.id]));
  const res = await updateUserProfile(actingUser, {
    ...actingUser,
    ownedAccessoryIds: nextOwned,
  });

  if (!res.ok || !res.user) {
    return { ok: false, error: res.error || 'Could not complete purchase.' };
  }

  dbUpdate(dbRef(`customAccessories/${accessory.id}`), {
    salesCount: (accessory.salesCount || 0) + 1,
    updatedAt: Date.now(),
  }).catch(() => {});

  return { ok: true, user: res.user };
}

export async function equipCustomAccessoryForUser(
  actingUser: UserProfile,
  accessory: CustomAccessoryRecord,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  if (!userOwnsCustomAccessory(actingUser, accessory)) {
    return { ok: false, error: 'You do not own this accessory yet.' };
  }
  const field = getEquippedSlotField(accessory.kind);
  return updateUserProfile(actingUser, {
    ...actingUser,
    [field]: accessory.id,
  });
}

export async function unequipCustomAccessorySlotForUser(
  actingUser: UserProfile,
  kind: CustomAccessoryKind,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const field = getEquippedSlotField(kind);
  return updateUserProfile(actingUser, {
    ...actingUser,
    [field]: null,
  });
}

export async function deleteCustomAccessory(
  actingUser: UserProfile,
  accessory: CustomAccessoryRecord,
  globalRanks?: GlobalRank[],
): Promise<{ ok: boolean; error?: string }> {
  const canDelete =
    accessory.creatorId === actingUser.id ||
    isStaffOrAdminForAccessories(actingUser, globalRanks);
  if (!canDelete) {
    return { ok: false, error: 'You do not have permission to delete this accessory.' };
  }

  try {
    await dbRemove(dbRef(`customAccessories/${accessory.id}`));
    removeMediaFromRegistryAndCloudinary(accessory.assetUrl).catch(() => {});
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not delete accessory.';
    return { ok: false, error: msg };
  }
}

export function getCustomAccessoriesCountPending(): number {
  return getCachedCustomAccessories().filter((item) => item.status === 'pending').length;
}
