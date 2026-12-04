import {
  dbGet,
  dbOnValue,
  dbRemove,
  dbSet,
  dbUpdate,
  dbRef,
} from './rtdb';
import {
  AVATAR_COLORS,
  DEFAULT_CROP,
  DEFAULT_PRIVACY_SETTINGS,
  normalizeUserProfile,
  type MediaCrop,
  type UserProfile,
} from './storage';
import {
  isServerOwner,
  normalizeServerProfile,
  type ServerProfile,
} from './servers';
import { getUserServerPermissions } from './roles';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';

export function canInviteBotToServer(
  user: UserProfile | null | undefined,
  server: ServerProfile | null | undefined,
): boolean {
  if (!user || !server || !server.id) return false;
  if (isServerOwner(user, server)) return true;
  const perms = getUserServerPermissions(user, server);
  return Boolean(perms.administrator);
}

function toSafeRtdbKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/%/g, '_25')
    .replace(/\./g, ',')
    .replace(/#/g, '_23')
    .replace(/\$/g, '_24')
    .replace(/\[/g, '_5B')
    .replace(/\]/g, '_5D')
    .replace(/\//g, '_2F');
}

function buildBotUsername(rawName: string): string {
  const base = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '')
    .slice(0, 18);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'talkybot'}_${suffix}`;
}

export function subscribeToOwnerBots(
  ownerId: string,
  onChange: (bots: UserProfile[]) => void,
): () => void {
  if (!ownerId) {
    onChange([]);
    return () => {};
  }
  return dbOnValue(dbRef('users'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<UserProfile> | undefined>;
    const list: UserProfile[] = [];
    for (const [id, raw] of Object.entries(rawMap || {})) {
      if (!raw || !raw.isBot || raw.botOwnerId !== ownerId) continue;
      list.push(normalizeUserProfile({ ...raw, id }));
    }
    list.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    onChange(list);
  });
}

export function subscribeToServersMemberIds(
  serverIds: string[],
  onChange: (byServerId: Record<string, string[]>) => void,
): () => void {
  const uniqueIds = Array.from(new Set(serverIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    onChange({});
    return () => {};
  }
  const latest: Record<string, string[]> = {};
  const unsubs = uniqueIds.map((srvId) =>
    dbOnValue(dbRef(`servers/${srvId}/members`), (snap) => {
      if (!snap.exists()) {
        latest[srvId] = [];
      } else {
        const val = snap.val() as Record<string, unknown>;
        latest[srvId] = Object.keys(val || {});
      }
      onChange({ ...latest });
    }),
  );
  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function createBotAccount(params: {
  owner: UserProfile;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  avatarColor?: string;
  avatarCrop?: MediaCrop;
  bannerUrl: string | null;
  bannerColor?: string;
  bannerCrop?: MediaCrop;
  inviteServerIds?: string[];
}): Promise<{ ok: boolean; bot?: UserProfile; error?: string }> {
  const cleanName = params.displayName.trim().slice(0, 32);
  if (!cleanName) {
    return { ok: false, error: 'Bot name is required.' };
  }

  const now = Date.now();
  const botId = `bot_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const username = buildBotUsername(cleanName);
  const usernameKey = toSafeRtdbKey(username);
  const email = `${botId}@bot.talky.local`;

  const botProfile: UserProfile = normalizeUserProfile({
    id: botId,
    email,
    displayName: cleanName,
    username,
    pronouns: 'BOT',
    aboutMe: params.bio.trim().slice(0, 280),
    status: 'online',
    customStatusText: 'Online 24/7',
    customStatusEmoji: null,
    avatarColor:
      params.avatarColor ||
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    avatarUrl: params.avatarUrl,
    avatarCrop: params.avatarCrop ?? { ...DEFAULT_CROP },
    bannerColor: params.bannerColor || '#18181b',
    bannerUrl: params.bannerUrl,
    bannerCrop: params.bannerCrop ?? { ...DEFAULT_CROP },
    profileBgUrl: null,
    profileBgCrop: { ...DEFAULT_CROP },
    profileBgOpacity: 1,
    profileTheme: null,
    nameStyle: null,
    profileEffectId: null,
    avatarDecorationId: null,
    profileFrameId: null,
    nameplateId: null,
    petId: null,
    profileAnimationId: null,
    profileCloseAnimationId: null,
    equippedBadgeIds: [],
    equippedGuildTagServerId: null,
    profileLinks: [],
    profileWidgets: [],
    privacy: { ...DEFAULT_PRIVACY_SETTINGS },
    isPlatformAdmin: false,
    verified: false,
    isBot: true,
    botOwnerId: params.owner.id,
    createdAt: now,
    updatedAt: now,
  });

  try {
    const updates: Record<string, unknown> = {
      [`users/${botId}`]: botProfile,
      [`index/byUsername/${usernameKey}`]: {
        userId: botId,
        username,
        isBot: true,
      },
      [`presence/${botId}`]: {
        userId: botId,
        online: true,
        status: 'online',
        customStatusText: 'Online 24/7',
        updatedAt: now,
      },
    };

    const uniqueServerIds = Array.from(new Set(params.inviteServerIds || []));
    for (const serverId of uniqueServerIds) {
      const serverSnap = await dbGet(dbRef(`servers/${serverId}`));
      if (!serverSnap.exists()) continue;
      const srv = normalizeServerProfile(
        { ...(serverSnap.val() as Partial<ServerProfile>), id: serverId },
        serverId,
      );
      if (!canInviteBotToServer(params.owner, srv)) {
        return {
          ok: false,
          error: `You cannot invite a bot to "${srv.name}". You must be the server owner or have Administrator permission.`,
        };
      }

      updates[`servers/${serverId}/members/${botId}`] = {
        userId: botId,
        joinedAt: now,
        isBot: true,
      };
      const autoRoleIds = srv.roles
        .filter((r) => r.autoAssignOnJoin)
        .map((r) => r.id);
      if (autoRoleIds.length > 0) {
        const currentRoles = srv.memberRoles[botId] || [];
        updates[`servers/${serverId}/memberRoles/${botId}`] = Array.from(
          new Set([...currentRoles, ...autoRoleIds]),
        );
      }
    }

    await dbUpdate(dbRef(), updates);
    return { ok: true, bot: botProfile };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not create bot.',
    };
  }
}

export async function updateBotAccount(params: {
  owner: UserProfile;
  bot: UserProfile;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  avatarCrop?: MediaCrop;
  bannerUrl: string | null;
  bannerColor: string;
  bannerCrop?: MediaCrop;
}): Promise<{ ok: boolean; bot?: UserProfile; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  const cleanName = params.displayName.trim().slice(0, 32);
  if (!cleanName) {
    return { ok: false, error: 'Bot name cannot be empty.' };
  }

  const now = Date.now();
  const nextBot: UserProfile = normalizeUserProfile({
    ...params.bot,
    displayName: cleanName,
    aboutMe: params.bio.trim().slice(0, 280),
    avatarUrl: params.avatarUrl,
    avatarCrop: params.avatarCrop ?? params.bot.avatarCrop,
    bannerUrl: params.bannerUrl,
    bannerColor: params.bannerColor || params.bot.bannerColor,
    bannerCrop: params.bannerCrop ?? params.bot.bannerCrop,
    status: 'online',
    customStatusText: 'Online 24/7',
    isBot: true,
    botOwnerId: params.owner.id,
    updatedAt: now,
  });

  try {
    await dbSet(dbRef(`users/${params.bot.id}`), nextBot);
    await dbSet(dbRef(`presence/${params.bot.id}`), {
      userId: params.bot.id,
      online: true,
      status: 'online',
      customStatusText: 'Online 24/7',
      updatedAt: now,
    });
    return { ok: true, bot: nextBot };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update bot.',
    };
  }
}

export async function inviteBotToServer(params: {
  owner: UserProfile;
  bot: UserProfile;
  serverId: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  try {
    const serverSnap = await dbGet(dbRef(`servers/${params.serverId}`));
    if (!serverSnap.exists()) {
      return { ok: false, error: 'Server not found.' };
    }
    const srv = normalizeServerProfile(
      { ...(serverSnap.val() as Partial<ServerProfile>), id: params.serverId },
      params.serverId,
    );
    if (!canInviteBotToServer(params.owner, srv)) {
      return {
        ok: false,
        error: `You cannot invite a bot to "${srv.name}". Only the server owner or a member with Administrator permission can invite bots.`,
      };
    }

    const now = Date.now();
    const updates: Record<string, unknown> = {
      [`servers/${params.serverId}/members/${params.bot.id}`]: {
        userId: params.bot.id,
        joinedAt: now,
        isBot: true,
      },
      [`presence/${params.bot.id}`]: {
        userId: params.bot.id,
        online: true,
        status: 'online',
        customStatusText: 'Online 24/7',
        updatedAt: now,
      },
    };
    const autoRoleIds = srv.roles
      .filter((r) => r.autoAssignOnJoin)
      .map((r) => r.id);
    if (autoRoleIds.length > 0) {
      const currentRoles = srv.memberRoles[params.bot.id] || [];
      updates[`servers/${params.serverId}/memberRoles/${params.bot.id}`] =
        Array.from(new Set([...currentRoles, ...autoRoleIds]));
    }
    await dbUpdate(dbRef(), updates);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not invite bot to server.',
    };
  }
}

export async function removeBotFromServer(params: {
  owner: UserProfile;
  bot: UserProfile;
  serverId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const isBotOwner = Boolean(params.bot.isBot && params.bot.botOwnerId === params.owner.id);
  try {
    if (!isBotOwner) {
      const serverSnap = await dbGet(dbRef(`servers/${params.serverId}`));
      if (!serverSnap.exists()) {
        return { ok: false, error: 'Server not found.' };
      }
      const srv = normalizeServerProfile(
        { ...(serverSnap.val() as Partial<ServerProfile>), id: params.serverId },
        params.serverId,
      );
      if (!canInviteBotToServer(params.owner, srv)) {
        return {
          ok: false,
          error: 'Only the bot owner or a server Administrator can remove this bot.',
        };
      }
    }
    await dbRemove(dbRef(`servers/${params.serverId}/members/${params.bot.id}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not remove bot from server.',
    };
  }
}

export async function deleteBotAccount(params: {
  owner: UserProfile;
  bot: UserProfile;
  servers: ServerProfile[];
}): Promise<{ ok: boolean; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  try {
    const usernameKey = toSafeRtdbKey(params.bot.username);
    const updates: Record<string, unknown> = {
      [`users/${params.bot.id}`]: null,
      [`presence/${params.bot.id}`]: null,
      [`index/byUsername/${usernameKey}`]: null,
      [`botScripts/${params.bot.id}`]: null,
      [`botReactionRoles/${params.bot.id}`]: null,
      [`botStorage/${params.bot.id}`]: null,
      [`botLocks/${params.bot.id}`]: null,
    };
    for (const srv of params.servers) {
      updates[`servers/${srv.id}/members/${params.bot.id}`] = null;
    }
    await dbUpdate(dbRef(), updates);
    if (params.bot.avatarUrl) {
      removeMediaFromRegistryAndCloudinary(params.bot.avatarUrl).catch(() => {});
    }
    if (params.bot.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(params.bot.bannerUrl).catch(() => {});
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete bot.',
    };
  }
}
