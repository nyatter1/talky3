import {
  get,
  onDisconnect,
  onValue,
  ref,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { rtdb } from './firebase';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import {
  DEFAULT_CROP,
  normalizeUserProfile,
  safeMediaUrl,
  type MediaCrop,
  type UserProfile,
} from './storage';
import {
  DEFAULT_SERVER_TEXT_STYLE,
  normalizeServerTextStyle,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
  type ServerTextStyle,
} from './serverStyles';

export const DEFAULT_SERVER_ID = 'talky_hq';
export const DEFAULT_SERVER_OWNER_EMAIL = 'developer@gmail.com';

export interface ServerProfile {
  id: string;
  name: string;
  description: string;
  ownerEmail: string;
  iconUrl: string | null;
  iconCrop: MediaCrop;
  bannerUrl: string | null;
  bannerCrop: MediaCrop;
  nameStyle: ServerTextStyle;
  items: ServerSidebarItem[];
  createdAt?: number;
  updatedAt?: number;
}

export interface PresenceRecord {
  online: boolean;
  lastSeen?: number;
}

export function createDefaultChannelItem(
  order = 0,
  overrides?: Partial<ServerChannelItem>,
): ServerChannelItem {
  const kind = overrides?.kind === 'announcement' ? 'announcement' : 'text';
  return {
    id: overrides?.id || `ch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'channel',
    kind,
    name: overrides?.name ?? 'general',
    emojiUrl: safeMediaUrl(overrides?.emojiUrl),
    topic: overrides?.topic ?? '',
    font: overrides?.font || 'sans',
    color: overrides?.color || '',
    order,
  };
}

export function createDefaultDividerItem(
  order = 0,
  overrides?: Partial<ServerDividerItem>,
): ServerDividerItem {
  return {
    id: overrides?.id || `div_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'divider',
    label: overrides?.label ?? 'General',
    dividerStyle: overrides?.dividerStyle || 'classic',
    align: overrides?.align || 'left',
    font: overrides?.font || 'sans',
    fillMode: overrides?.fillMode || 'solid',
    colorStart: overrides?.colorStart || '#a3a3a3',
    colorEnd: overrides?.colorEnd || '#ffffff',
    lineColor: overrides?.lineColor || '#ffffff',
    glowEnabled: overrides?.glowEnabled ?? false,
    glowColor: overrides?.glowColor || '#ffffff',
    glowIntensity: overrides?.glowIntensity ?? 8,
    uppercase: overrides?.uppercase ?? true,
    order,
  };
}

function createStarterItems(): Record<string, ServerSidebarItem> {
  const div = createDefaultDividerItem(0, {
    id: 'div_starter_general',
    label: 'General',
    dividerStyle: 'classic',
  });
  const ch = createDefaultChannelItem(1, {
    id: 'ch_starter_general',
    name: 'general',
    kind: 'text',
  });
  return {
    [div.id]: div,
    [ch.id]: ch,
  };
}

export function normalizeSidebarItems(rawItems: unknown): ServerSidebarItem[] {
  if (!rawItems) return [];
  const rawList = Array.isArray(rawItems)
    ? rawItems
    : typeof rawItems === 'object'
      ? Object.values(rawItems as Record<string, unknown>)
      : [];

  const list: ServerSidebarItem[] = [];
  rawList.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Partial<ServerSidebarItem> & { id?: string; order?: number };
    const order = typeof obj.order === 'number' ? obj.order : index;
    if (obj.type === 'divider') {
      list.push(createDefaultDividerItem(order, obj as Partial<ServerDividerItem>));
    } else if (obj.type === 'channel') {
      list.push(createDefaultChannelItem(order, obj as Partial<ServerChannelItem>));
    }
  });

  list.sort((a, b) => a.order - b.order);
  return list;
}

export function createDefaultServerProfile(): ServerProfile {
  return {
    id: DEFAULT_SERVER_ID,
    name: 'Talky HQ',
    description: '',
    ownerEmail: DEFAULT_SERVER_OWNER_EMAIL,
    iconUrl: null,
    iconCrop: { ...DEFAULT_CROP },
    bannerUrl: null,
    bannerCrop: { ...DEFAULT_CROP },
    nameStyle: { ...DEFAULT_SERVER_TEXT_STYLE },
    items: Object.values(createStarterItems()),
  };
}

export function normalizeServerProfile(
  raw: (Partial<Omit<ServerProfile, 'items'>> & { items?: unknown }) | null | undefined,
): ServerProfile {
  return {
    id: raw?.id || DEFAULT_SERVER_ID,
    name: raw?.name?.trim() ? raw.name : 'Talky HQ',
    description: raw?.description ?? '',
    ownerEmail: (raw?.ownerEmail || DEFAULT_SERVER_OWNER_EMAIL).trim().toLowerCase(),
    iconUrl: safeMediaUrl(raw?.iconUrl),
    iconCrop: raw?.iconCrop
      ? {
          scale: Number(raw.iconCrop.scale) || 1,
          x: Number(raw.iconCrop.x) || 0,
          y: Number(raw.iconCrop.y) || 0,
        }
      : { ...DEFAULT_CROP },
    bannerUrl: safeMediaUrl(raw?.bannerUrl),
    bannerCrop: raw?.bannerCrop
      ? {
          scale: Number(raw.bannerCrop.scale) || 1,
          x: Number(raw.bannerCrop.x) || 0,
          y: Number(raw.bannerCrop.y) || 0,
        }
      : { ...DEFAULT_CROP },
    nameStyle: normalizeServerTextStyle(raw?.nameStyle),
    items:
      raw && raw.items !== undefined
        ? normalizeSidebarItems(raw.items)
        : Object.values(createStarterItems()),
    createdAt: raw?.createdAt,
    updatedAt: raw?.updatedAt,
  };
}

export function isServerOwner(
  user: UserProfile | null | undefined,
  server: ServerProfile | null | undefined,
): boolean {
  if (!user?.email) return false;
  const ownerEmail = (server?.ownerEmail || DEFAULT_SERVER_OWNER_EMAIL)
    .trim()
    .toLowerCase();
  return user.email.trim().toLowerCase() === ownerEmail;
}

export async function ensureDefaultServerAndMembership(userId: string): Promise<void> {
  const serverRef = ref(rtdb, `servers/${DEFAULT_SERVER_ID}`);
  const serverSnap = await get(serverRef);
  const now = Date.now();

  if (!serverSnap.exists()) {
    // Seed Talky HQ cleanly and enroll any existing registered accounts
    const usersSnap = await get(ref(rtdb, 'users'));
    const members: Record<string, { userId: string; joinedAt: number }> = {
      [userId]: { userId, joinedAt: now },
    };
    if (usersSnap.exists()) {
      const usersObj = usersSnap.val() as Record<string, unknown>;
      for (const uid of Object.keys(usersObj)) {
        members[uid] = { userId: uid, joinedAt: now };
      }
    }

    await set(serverRef, {
      ...createDefaultServerProfile(),
      items: createStarterItems(),
      createdAt: now,
      updatedAt: now,
      members,
    });
    return;
  }

  const val = serverSnap.val() as {
    ownerEmail?: string;
    members?: Record<string, unknown>;
    items?: unknown;
  };

  const updates: Record<string, unknown> = {};
  if (val.ownerEmail?.toLowerCase() !== DEFAULT_SERVER_OWNER_EMAIL) {
    updates[`servers/${DEFAULT_SERVER_ID}/ownerEmail`] = DEFAULT_SERVER_OWNER_EMAIL;
  }
  if (!val.members || !val.members[userId]) {
    updates[`servers/${DEFAULT_SERVER_ID}/members/${userId}`] = {
      userId,
      joinedAt: now,
    };
  }
  if (val.items === undefined) {
    updates[`servers/${DEFAULT_SERVER_ID}/items`] = createStarterItems();
  }

  if (Object.keys(updates).length > 0) {
    await update(ref(rtdb), updates);
  }
}

export function subscribeToDefaultServer(
  onChange: (server: ServerProfile) => void,
): () => void {
  const serverRef = ref(rtdb, `servers/${DEFAULT_SERVER_ID}`);
  return onValue(serverRef, (snap) => {
    if (!snap.exists()) {
      onChange(createDefaultServerProfile());
      return;
    }
    onChange(normalizeServerProfile(snap.val() as Partial<ServerProfile>));
  });
}

export function subscribeToServerMembers(
  onChange: (members: UserProfile[]) => void,
): () => void {
  let memberIds: Set<string> | null = null;
  let usersMap: Record<string, Partial<UserProfile>> = {};

  function emit() {
    const list: UserProfile[] = [];
    const targetIds = memberIds ? Array.from(memberIds) : Object.keys(usersMap);
    for (const uid of targetIds) {
      const raw = usersMap[uid];
      if (raw) {
        list.push(normalizeUserProfile({ ...raw, id: uid }));
      }
    }
    list.sort((a, b) =>
      (a.displayName || a.username).localeCompare(b.displayName || b.username),
    );
    onChange(list);
  }

  const unsubMembers = onValue(
    ref(rtdb, `servers/${DEFAULT_SERVER_ID}/members`),
    (snap) => {
      if (!snap.exists()) {
        memberIds = null;
      } else {
        memberIds = new Set(Object.keys(snap.val() as Record<string, unknown>));
      }
      emit();
    },
  );

  const unsubUsers = onValue(ref(rtdb, 'users'), (snap) => {
    usersMap = snap.exists()
      ? (snap.val() as Record<string, Partial<UserProfile>>)
      : {};
    emit();
  });

  return () => {
    unsubMembers();
    unsubUsers();
  };
}

export function connectUserPresence(userId: string): () => void {
  const connectedRef = ref(rtdb, '.info/connected');
  const presenceRef = ref(rtdb, `presence/${userId}`);

  const unsub = onValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;
    onDisconnect(presenceRef)
      .set({
        online: false,
        lastSeen: serverTimestamp(),
      })
      .then(() => {
        set(presenceRef, {
          online: true,
          lastSeen: serverTimestamp(),
        }).catch(() => {});
      })
      .catch(() => {});
  });

  return () => {
    unsub();
    set(presenceRef, {
      online: false,
      lastSeen: serverTimestamp(),
    }).catch(() => {});
  };
}

export function subscribeToPresence(
  onChange: (presence: Record<string, PresenceRecord>) => void,
): () => void {
  return onValue(ref(rtdb, 'presence'), (snap) => {
    if (!snap.exists()) {
      onChange({});
      return;
    }
    onChange(snap.val() as Record<string, PresenceRecord>);
  });
}

export async function updateServerSettings(
  actingUser: UserProfile,
  updated: ServerProfile,
): Promise<{ ok: boolean; server?: ServerProfile; error?: string }> {
  if (!isServerOwner(actingUser, updated)) {
    return { ok: false, error: 'Only the server owner can edit server settings.' };
  }

  const cleanName = updated.name.trim() || 'Talky HQ';
  const cleanDescription = updated.description.trim();
  const cleanStyle = normalizeServerTextStyle(updated.nameStyle);
  const now = Date.now();

  const nextPayload = {
    id: DEFAULT_SERVER_ID,
    name: cleanName,
    description: cleanDescription,
    ownerEmail: DEFAULT_SERVER_OWNER_EMAIL,
    iconUrl: safeMediaUrl(updated.iconUrl),
    iconCrop: updated.iconCrop,
    bannerUrl: safeMediaUrl(updated.bannerUrl),
    bannerCrop: updated.bannerCrop,
    nameStyle: cleanStyle,
    updatedAt: now,
  };

  try {
    const prevSnap = await get(ref(rtdb, `servers/${DEFAULT_SERVER_ID}`));
    const prevVal = prevSnap.exists()
      ? (prevSnap.val() as { iconUrl?: string | null; bannerUrl?: string | null })
      : null;

    await update(ref(rtdb, `servers/${DEFAULT_SERVER_ID}`), nextPayload);

    if (prevVal?.iconUrl && prevVal.iconUrl !== nextPayload.iconUrl) {
      removeMediaFromRegistryAndCloudinary(prevVal.iconUrl).catch(() => {});
    }
    if (prevVal?.bannerUrl && prevVal.bannerUrl !== nextPayload.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(prevVal.bannerUrl).catch(() => {});
    }

    return {
      ok: true,
      server: normalizeServerProfile({
        ...updated,
        ...nextPayload,
      }),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update server settings.';
    return { ok: false, error: msg };
  }
}

export async function saveServerItems(
  actingUser: UserProfile,
  server: ServerProfile,
  items: ServerSidebarItem[],
): Promise<{ ok: boolean; items?: ServerSidebarItem[]; error?: string }> {
  if (!isServerOwner(actingUser, server)) {
    return { ok: false, error: 'Only the server owner can customize channels and dividers.' };
  }

  const indexed: Record<string, ServerSidebarItem> = {};
  const nextEmojiUrls = new Set<string>();
  const normalizedList: ServerSidebarItem[] = items.map((item, idx) => {
    const nextItem: ServerSidebarItem =
      item.type === 'channel'
        ? createDefaultChannelItem(idx, {
            ...item,
            name: item.name.trim() || 'untitled',
          })
        : createDefaultDividerItem(idx, {
            ...item,
          });
    if (nextItem.type === 'channel' && nextItem.emojiUrl) {
      nextEmojiUrls.add(nextItem.emojiUrl);
    }
    indexed[nextItem.id] = nextItem;
    return nextItem;
  });

  try {
    await update(ref(rtdb, `servers/${DEFAULT_SERVER_ID}`), {
      items: Object.keys(indexed).length > 0 ? indexed : null,
      updatedAt: Date.now(),
    });

    for (const prevItem of server.items) {
      if (
        prevItem.type === 'channel' &&
        prevItem.emojiUrl &&
        !nextEmojiUrls.has(prevItem.emojiUrl)
      ) {
        removeMediaFromRegistryAndCloudinary(prevItem.emojiUrl).catch(() => {});
      }
    }

    return { ok: true, items: normalizedList };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save channels and dividers.';
    return { ok: false, error: msg };
  }
}
