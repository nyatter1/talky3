import { dbOnValue, dbRef, dbRunTransaction } from './rtdb';

export interface ProfileViewerEntry {
  viewerId: string;
  viewCount: number;
  lastViewedAt: number;
  firstViewedAt: number;
}

export interface UserProfileViewsRecord {
  userId: string;
  totalCount: number;
  visitors: Record<string, ProfileViewerEntry>;
}

const VIEW_COOLDOWN_MS = 5 * 60 * 1000;
const SESSION_COOLDOWN_STORAGE_KEY = 'talky_profile_view_cooldowns_v1';
const memoryViewCooldowns = new Map<string, number>();

function getCooldownKey(viewerId: string, targetId: string): string {
  return `${viewerId}::${targetId}`;
}

function getLastRecordedClientViewMs(viewerId: string, targetId: string): number {
  const key = getCooldownKey(viewerId, targetId);
  const mem = memoryViewCooldowns.get(key) ?? 0;
  try {
    const raw = sessionStorage.getItem(SESSION_COOLDOWN_STORAGE_KEY);
    if (!raw) return mem;
    const parsed = JSON.parse(raw) as Record<string, number>;
    const stored = typeof parsed[key] === 'number' ? parsed[key] : 0;
    return Math.max(mem, stored);
  } catch {
    return mem;
  }
}

function setLastRecordedClientViewMs(
  viewerId: string,
  targetId: string,
  ts: number,
): void {
  const key = getCooldownKey(viewerId, targetId);
  memoryViewCooldowns.set(key, ts);
  try {
    const raw = sessionStorage.getItem(SESSION_COOLDOWN_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[key] = ts;
    sessionStorage.setItem(SESSION_COOLDOWN_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage restriction
  }
}

export function normalizeUserProfileViewsRecord(
  userId: string,
  raw: unknown,
): UserProfileViewsRecord {
  if (!raw || typeof raw !== 'object') {
    return { userId, totalCount: 0, visitors: {} };
  }
  const obj = raw as {
    totalCount?: unknown;
    visitors?: Record<string, Partial<ProfileViewerEntry> | undefined>;
  };

  const visitors: Record<string, ProfileViewerEntry> = {};
  let computedSum = 0;

  if (obj.visitors && typeof obj.visitors === 'object') {
    for (const [vidKey, entry] of Object.entries(obj.visitors)) {
      if (!entry || typeof entry !== 'object') continue;
      const viewerId =
        typeof entry.viewerId === 'string' && entry.viewerId.trim()
          ? entry.viewerId.trim()
          : vidKey;
      if (!viewerId || viewerId === userId) continue;
      const viewCount =
        typeof entry.viewCount === 'number' && Number.isFinite(entry.viewCount)
          ? Math.max(1, Math.floor(entry.viewCount))
          : 1;
      const lastViewedAt =
        typeof entry.lastViewedAt === 'number' && Number.isFinite(entry.lastViewedAt)
          ? entry.lastViewedAt
          : 0;
      const firstViewedAt =
        typeof entry.firstViewedAt === 'number' && Number.isFinite(entry.firstViewedAt)
          ? entry.firstViewedAt
          : lastViewedAt;
      visitors[viewerId] = {
        viewerId,
        viewCount,
        lastViewedAt,
        firstViewedAt,
      };
      computedSum += viewCount;
    }
  }

  const storedTotal =
    typeof obj.totalCount === 'number' && Number.isFinite(obj.totalCount)
      ? Math.max(0, Math.floor(obj.totalCount))
      : 0;

  return {
    userId,
    totalCount: Math.max(storedTotal, computedSum),
    visitors,
  };
}

export async function recordProfileView(
  viewerUserId: string,
  targetUserId: string,
): Promise<boolean> {
  if (!viewerUserId || !targetUserId || viewerUserId === targetUserId) {
    return false;
  }

  const now = Date.now();
  const lastLocal = getLastRecordedClientViewMs(viewerUserId, targetUserId);
  if (lastLocal > 0 && now - lastLocal < VIEW_COOLDOWN_MS) {
    return false;
  }
  setLastRecordedClientViewMs(viewerUserId, targetUserId, now);

  try {
    let recorded = false;
    await dbRunTransaction(dbRef(`profileViews/${targetUserId}`), (raw) => {
      const normalized = normalizeUserProfileViewsRecord(targetUserId, raw);
      const existingVisitor = normalized.visitors[viewerUserId];
      if (
        existingVisitor &&
        existingVisitor.lastViewedAt > 0 &&
        now - existingVisitor.lastViewedAt < VIEW_COOLDOWN_MS
      ) {
        recorded = false;
        return undefined;
      }

      recorded = true;
      const nextVisitors: Record<string, ProfileViewerEntry> = {
        ...normalized.visitors,
        [viewerUserId]: {
          viewerId: viewerUserId,
          viewCount: (existingVisitor?.viewCount ?? 0) + 1,
          lastViewedAt: now,
          firstViewedAt: existingVisitor?.firstViewedAt || now,
        },
      };

      return {
        totalCount: normalized.totalCount + 1,
        visitors: nextVisitors,
      };
    });
    return recorded;
  } catch {
    return false;
  }
}

export function subscribeToAllProfileViews(
  onChange: (records: Record<string, UserProfileViewsRecord>) => void,
): () => void {
  return dbOnValue(dbRef('profileViews'), (snap) => {
    if (!snap.exists()) {
      onChange({});
      return;
    }
    const rawMap = snap.val() as Record<string, unknown>;
    const out: Record<string, UserProfileViewsRecord> = {};
    for (const [uid, val] of Object.entries(rawMap)) {
      if (!uid) continue;
      out[uid] = normalizeUserProfileViewsRecord(uid, val);
    }
    onChange(out);
  });
}

export function subscribeToUserProfileViews(
  userId: string,
  onChange: (record: UserProfileViewsRecord) => void,
): () => void {
  if (!userId) {
    onChange({ userId: '', totalCount: 0, visitors: {} });
    return () => {};
  }
  return dbOnValue(dbRef(`profileViews/${userId}`), (snap) => {
    onChange(normalizeUserProfileViewsRecord(userId, snap.exists() ? snap.val() : null));
  });
}
