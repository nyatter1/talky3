import { dbOnValue, dbRef, dbSet } from './rtdb';
import type { MessageAttachment } from './messages';

export interface FavoriteGifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
  addedAt: number;
}

export interface FavoriteGifInput {
  id?: string;
  title?: string;
  url: string;
  previewUrl?: string;
  width?: number;
  height?: number;
}

export const MAX_FAVORITE_GIFS = 120;
const STORAGE_KEY_PREFIX = 'talky_favorite_gifs_v1_';

const localListeners = new Map<string, Set<(items: FavoriteGifItem[]) => void>>();

function getStorageKey(userId?: string | null): string {
  const clean = typeof userId === 'string' && userId.trim() ? userId.trim() : 'guest';
  return `${STORAGE_KEY_PREFIX}${clean}`;
}

function isSafeHttpUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    (trimmed.startsWith('https://') || trimmed.startsWith('http://')) &&
    trimmed.length <= 2000
  );
}

function stableGifIdFromUrl(url: string): string {
  let hash = 2166136261;
  for (let i = 0; i < url.length; i += 1) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `gif_${(hash >>> 0).toString(36)}`;
}

export function normalizeFavoriteGifs(raw: unknown): FavoriteGifItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const deduped = new Map<string, FavoriteGifItem>();

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<FavoriteGifItem>;
    if (!isSafeHttpUrl(obj.url)) continue;

    const url = obj.url.trim();
    if (deduped.has(url)) continue;

    const previewUrl = isSafeHttpUrl(obj.previewUrl) ? obj.previewUrl.trim() : url;
    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 120)
        : stableGifIdFromUrl(url);
    const title =
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 120)
        : 'GIF';
    const addedAt =
      typeof obj.addedAt === 'number' && Number.isFinite(obj.addedAt)
        ? Math.max(0, Math.floor(obj.addedAt))
        : 0;

    const item: FavoriteGifItem = {
      id,
      title,
      url,
      previewUrl,
      addedAt,
      ...(typeof obj.width === 'number' && Number.isFinite(obj.width) && obj.width > 0
        ? { width: Math.round(obj.width) }
        : {}),
      ...(typeof obj.height === 'number' && Number.isFinite(obj.height) && obj.height > 0
        ? { height: Math.round(obj.height) }
        : {}),
    };
    deduped.set(url, item);
  }

  return Array.from(deduped.values())
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, MAX_FAVORITE_GIFS);
}

export function loadLocalFavoriteGifs(userId?: string | null): FavoriteGifItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    return normalizeFavoriteGifs(JSON.parse(raw));
  } catch {
    return [];
  }
}

function notifyLocalListeners(key: string, items: FavoriteGifItem[]): void {
  const set = localListeners.get(key);
  if (!set) return;
  for (const cb of set) {
    cb(items);
  }
}

export function saveLocalFavoriteGifs(
  userId: string | null | undefined,
  items: FavoriteGifItem[],
): FavoriteGifItem[] {
  const clean = normalizeFavoriteGifs(items);
  const key = getStorageKey(userId);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota errors
  }
  notifyLocalListeners(key, clean);
  return clean;
}

export function subscribeToFavoriteGifs(
  userId: string | null | undefined,
  onChange: (items: FavoriteGifItem[]) => void,
): () => void {
  const key = getStorageKey(userId);
  let set = localListeners.get(key);
  if (!set) {
    set = new Set();
    localListeners.set(key, set);
  }
  set.add(onChange);

  onChange(loadLocalFavoriteGifs(userId));

  let unsubDb: (() => void) | null = null;
  if (typeof userId === 'string' && userId.trim()) {
    const cleanUid = userId.trim();
    unsubDb = dbOnValue(dbRef(`users/${cleanUid}/favoriteGifs`), (snap) => {
      const next = snap.exists() ? normalizeFavoriteGifs(snap.val()) : [];
      saveLocalFavoriteGifs(cleanUid, next);
    });
  }

  return () => {
    const currSet = localListeners.get(key);
    if (currSet) {
      currSet.delete(onChange);
      if (currSet.size === 0) {
        localListeners.delete(key);
      }
    }
    unsubDb?.();
  };
}

export function isGifFavorited(
  favorites: FavoriteGifItem[],
  url: string | null | undefined,
): boolean {
  if (!url) return false;
  const clean = url.trim();
  return favorites.some((f) => f.url === clean);
}

export function isGifAttachment(att: Pick<MessageAttachment, 'kind' | 'mimeType' | 'url' | 'fileName'>): boolean {
  if (att.kind !== 'image') return false;
  if (att.mimeType?.toLowerCase() === 'image/gif') return true;
  if (/\.gif($|\?)/i.test(att.url)) return true;
  if (att.fileName.toLowerCase().endsWith('.gif')) return true;
  return false;
}

export function gifAttachmentToFavoriteInput(att: MessageAttachment): FavoriteGifInput {
  const baseTitle = att.fileName
    .replace(/\.gif$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return {
    id: att.id,
    title: baseTitle || 'GIF',
    url: att.url,
    previewUrl: att.url,
    ...(typeof att.width === 'number' && att.width > 0 ? { width: att.width } : {}),
    ...(typeof att.height === 'number' && att.height > 0 ? { height: att.height } : {}),
  };
}

export async function toggleFavoriteGif(
  userId: string | null | undefined,
  gif: FavoriteGifInput,
): Promise<{ favorited: boolean; items: FavoriteGifItem[] }> {
  if (!isSafeHttpUrl(gif.url)) {
    const current = loadLocalFavoriteGifs(userId);
    return { favorited: false, items: current };
  }

  const cleanUrl = gif.url.trim();
  const current = loadLocalFavoriteGifs(userId);
  const exists = current.some((item) => item.url === cleanUrl);

  let next: FavoriteGifItem[];
  let favorited: boolean;

  if (exists) {
    next = current.filter((item) => item.url !== cleanUrl);
    favorited = false;
  } else {
    const newItem: FavoriteGifItem = {
      id:
        typeof gif.id === 'string' && gif.id.trim()
          ? gif.id.trim().slice(0, 120)
          : stableGifIdFromUrl(cleanUrl),
      title:
        typeof gif.title === 'string' && gif.title.trim()
          ? gif.title.trim().slice(0, 120)
          : 'GIF',
      url: cleanUrl,
      previewUrl: isSafeHttpUrl(gif.previewUrl) ? gif.previewUrl.trim() : cleanUrl,
      addedAt: Date.now(),
      ...(typeof gif.width === 'number' && Number.isFinite(gif.width) && gif.width > 0
        ? { width: Math.round(gif.width) }
        : {}),
      ...(typeof gif.height === 'number' && Number.isFinite(gif.height) && gif.height > 0
        ? { height: Math.round(gif.height) }
        : {}),
    };
    next = normalizeFavoriteGifs([newItem, ...current]);
    favorited = true;
  }

  const saved = saveLocalFavoriteGifs(userId, next);

  if (typeof userId === 'string' && userId.trim()) {
    try {
      await dbSet(
        dbRef(`users/${userId.trim()}/favoriteGifs`),
        saved.length > 0 ? saved : null,
      );
    } catch {
      // Local cache already updated; RTDB sync will retry on next mutation
    }
  }

  return { favorited, items: saved };
}
