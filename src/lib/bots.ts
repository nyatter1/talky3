import {
  dbGet,
  dbOnValue,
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
  isLegacyUnownedTalkyHq,
  isServerOwner,
  isTalkyHqServer,
  normalizeServerProfile,
  type ServerProfile,
} from './servers';
import { canKickMembers, canManageBots } from './roles';
import { isAdminUser } from './badges';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';

export function canInviteBotToServer(
  user: UserProfile | null | undefined,
  server: ServerProfile | null | undefined,
): boolean {
  if (!user || !server || !server.id) return false;
  return isServerOwner(user, server);
}

export function canKickOrManageServerBot(
  user: UserProfile | null | undefined,
  server: ServerProfile | null | undefined,
): boolean {
  if (!user || !server || !server.id) return false;
  if (isServerOwner(user, server) || isAdminUser(user)) return true;
  return canManageBots(user, server) || canKickMembers(user, server);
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
          error: `You can only add bots to servers you own ("${srv.name}" is not owned by you).`,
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
        error: `You can only add bots to servers you own ("${srv.name}" is not owned by you).`,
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
  const isPlatformAdmin = isAdminUser(params.owner);
  try {
    if (!isBotOwner && !isPlatformAdmin) {
      const serverSnap = await dbGet(dbRef(`servers/${params.serverId}`));
      if (!serverSnap.exists()) {
        return { ok: false, error: 'Server not found.' };
      }
      const srv = normalizeServerProfile(
        { ...(serverSnap.val() as Partial<ServerProfile>), id: params.serverId },
        params.serverId,
      );
      if (!canKickOrManageServerBot(params.owner, srv)) {
        return {
          ok: false,
          error: 'Only the bot owner, a server moderator/manager, or Administrator can kick this bot.',
        };
      }
    }
    await dbUpdate(dbRef(`servers/${params.serverId}`), {
      [`members/${params.bot.id}`]: null,
      [`memberRoles/${params.bot.id}`]: null,
      [`memberNicknames/${params.bot.id}`]: null,
      [`memberTimeouts/${params.bot.id}`]: null,
      updatedAt: Date.now(),
    });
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
  servers?: ServerProfile[];
}): Promise<{ ok: boolean; error?: string }> {
  const isBotOwner = Boolean(params.bot.isBot && params.bot.botOwnerId === params.owner.id);
  const isPlatformAdmin = isAdminUser(params.owner);
  if (!params.bot.isBot || (!isBotOwner && !isPlatformAdmin)) {
    return { ok: false, error: 'You do not have permission to delete this bot.' };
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
    const allServersSnap = await dbGet(dbRef('servers')).catch(() => null);
    const serverIds = new Set<string>((params.servers || []).map((s) => s.id));
    if (allServersSnap?.exists()) {
      const rawMap = allServersSnap.val() as Record<string, unknown>;
      for (const sid of Object.keys(rawMap || {})) {
        serverIds.add(sid);
      }
    }
    for (const sid of serverIds) {
      updates[`servers/${sid}/members/${params.bot.id}`] = null;
      updates[`servers/${sid}/memberRoles/${params.bot.id}`] = null;
      updates[`servers/${sid}/memberNicknames/${params.bot.id}`] = null;
      updates[`servers/${sid}/memberTimeouts/${params.bot.id}`] = null;
    }
    const botInteractionsSnap = await dbGet(dbRef('botInteractions')).catch(() => null);
    if (botInteractionsSnap?.exists()) {
      const biMap = botInteractionsSnap.val() as Record<
        string,
        Record<string, { botId?: string }>
      >;
      for (const [sid, intMap] of Object.entries(biMap)) {
        if (!intMap || typeof intMap !== 'object') continue;
        for (const [intId, rec] of Object.entries(intMap)) {
          if (rec?.botId === params.bot.id) {
            updates[`botInteractions/${sid}/${intId}`] = null;
          }
        }
      }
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

async function applyChunkedBotUpdates(
  updates: Record<string, unknown>,
  chunkSize = 350,
): Promise<void> {
  const entries = Object.entries(updates);
  if (entries.length === 0) return;
  if (entries.length <= chunkSize) {
    await dbUpdate(dbRef(), updates);
    return;
  }
  for (let i = 0; i < entries.length; i += chunkSize) {
    const sliceObj: Record<string, unknown> = {};
    for (const [k, v] of entries.slice(i, i + chunkSize)) {
      sliceObj[k] = v;
    }
    await dbUpdate(dbRef(), sliceObj);
  }
}

export interface EnforceOwnedServerBotsResult {
  movedCount: number;
  wipedCount: number;
  movedBotIds: string[];
  wipedBotIds: string[];
}

let enforceBotsInFlight: Promise<EnforceOwnedServerBotsResult> | null = null;
let lastEnforceBotsAt = 0;

/**
 * Enforces the owned-server-only bot policy across RTDB:
 * - Any bot present in a server not owned by its botOwnerId is removed from all non-owned servers.
 * - If that bot's owner owns at least one server, the bot is moved into one of their owned servers (if not already in one).
 * - If that bot's owner does not own any server (or no longer exists), the bot and all of its data are wiped from the database.
 */
export async function enforceOwnedServerBotsPolicy(options?: {
  force?: boolean;
}): Promise<EnforceOwnedServerBotsResult> {
  const emptyResult: EnforceOwnedServerBotsResult = {
    movedCount: 0,
    wipedCount: 0,
    movedBotIds: [],
    wipedBotIds: [],
  };
  if (enforceBotsInFlight) return enforceBotsInFlight;
  const now = Date.now();
  if (!options?.force && lastEnforceBotsAt > 0 && now - lastEnforceBotsAt < 10_000) {
    return emptyResult;
  }

  enforceBotsInFlight = (async () => {
    try {
      const [usersSnap, serversSnap] = await Promise.all([
        dbGet(dbRef('users')).catch(() => null),
        dbGet(dbRef('servers')).catch(() => null),
      ]);
      if (!usersSnap?.exists() || !serversSnap?.exists()) {
        lastEnforceBotsAt = Date.now();
        return emptyResult;
      }

      const rawUsers = usersSnap.val() as Record<string, Partial<UserProfile> | undefined>;
      const rawServers = serversSnap.val() as Record<
        string,
        | (Partial<ServerProfile> & {
            members?: Record<string, unknown>;
            memberNicknames?: Record<string, unknown>;
          })
        | undefined
      >;

      const humanUsersById = new Map<string, UserProfile>();
      const bots: UserProfile[] = [];
      for (const [uid, raw] of Object.entries(rawUsers || {})) {
        if (!raw || typeof raw !== 'object') continue;
        const normalized = normalizeUserProfile({ ...raw, id: uid });
        if (normalized.isBot) {
          bots.push(normalized);
        } else {
          humanUsersById.set(uid, normalized);
        }
      }

      if (bots.length === 0) {
        lastEnforceBotsAt = Date.now();
        return emptyResult;
      }

      interface ParsedServerEntry {
        server: ServerProfile;
        memberIds: Set<string>;
        hasBotTrace: (botId: string) => boolean;
      }

      const allServerIds = Object.keys(rawServers || {});
      const parsedServers: ParsedServerEntry[] = [];
      const ownedServersByOwnerId = new Map<string, ServerProfile[]>();

      for (const [srvId, rawSrv] of Object.entries(rawServers || {})) {
        if (!rawSrv || typeof rawSrv !== 'object') continue;
        if (!rawSrv.name || !rawSrv.name.trim()) continue;
        if (isLegacyUnownedTalkyHq(srvId, rawSrv)) continue;

        const normalizedSrv = normalizeServerProfile(
          { ...rawSrv, id: srvId },
          srvId,
        );
        const membersObj =
          rawSrv.members && typeof rawSrv.members === 'object' ? rawSrv.members : {};
        const nicknamesObj =
          rawSrv.memberNicknames && typeof rawSrv.memberNicknames === 'object'
            ? rawSrv.memberNicknames
            : {};
        const memberIds = new Set(Object.keys(membersObj));

        parsedServers.push({
          server: normalizedSrv,
          memberIds,
          hasBotTrace: (botId: string) =>
            memberIds.has(botId) ||
            Boolean(normalizedSrv.memberRoles[botId]?.length) ||
            Boolean(normalizedSrv.memberTimeouts?.[botId]) ||
            botId in nicknamesObj,
        });

        for (const [uid, humanUser] of humanUsersById.entries()) {
          if (isServerOwner(humanUser, normalizedSrv)) {
            const existingList = ownedServersByOwnerId.get(uid) || [];
            existingList.push(normalizedSrv);
            ownedServersByOwnerId.set(uid, existingList);
          }
        }
      }

      for (const [uid, list] of ownedServersByOwnerId.entries()) {
        list.sort((a, b) => {
          const aHq = isTalkyHqServer(a);
          const bHq = isTalkyHqServer(b);
          if (aHq !== bHq) return aHq ? 1 : -1;
          const timeDiff = (a.createdAt || 0) - (b.createdAt || 0);
          return timeDiff !== 0 ? timeDiff : a.id.localeCompare(b.id);
        });
        ownedServersByOwnerId.set(uid, list);
      }

      const updates: Record<string, unknown> = {};
      const movedBotIds: string[] = [];
      const wipedBotIds: string[] = [];
      const wipedBotIdSet = new Set<string>();
      const mediaUrlsToClean = new Set<string>();
      const ts = Date.now();

      for (const bot of bots) {
        const ownerId = (bot.botOwnerId || '').trim();
        const ownedServers = ownerId ? ownedServersByOwnerId.get(ownerId) || [] : [];
        const ownedServerIdSet = new Set(ownedServers.map((s) => s.id));

        const inOwnedServerIds: string[] = [];
        const inOtherServerEntries: ParsedServerEntry[] = [];

        for (const entry of parsedServers) {
          if (!entry.hasBotTrace(bot.id)) continue;
          if (ownedServerIdSet.has(entry.server.id)) {
            if (entry.memberIds.has(bot.id)) {
              inOwnedServerIds.push(entry.server.id);
            }
          } else {
            inOtherServerEntries.push(entry);
          }
        }

        if (inOtherServerEntries.length === 0) continue;

        if (ownedServers.length > 0) {
          for (const other of inOtherServerEntries) {
            updates[`servers/${other.server.id}/members/${bot.id}`] = null;
            updates[`servers/${other.server.id}/memberRoles/${bot.id}`] = null;
            updates[`servers/${other.server.id}/memberNicknames/${bot.id}`] = null;
            updates[`servers/${other.server.id}/memberTimeouts/${bot.id}`] = null;
          }

          if (inOwnedServerIds.length === 0) {
            const targetSrv = ownedServers[0];
            updates[`servers/${targetSrv.id}/members/${bot.id}`] = {
              userId: bot.id,
              joinedAt: ts,
              isBot: true,
            };
            const autoRoleIds = targetSrv.roles
              .filter((r) => r.autoAssignOnJoin)
              .map((r) => r.id);
            if (autoRoleIds.length > 0) {
              const currentRoles = targetSrv.memberRoles[bot.id] || [];
              updates[`servers/${targetSrv.id}/memberRoles/${bot.id}`] = Array.from(
                new Set([...currentRoles, ...autoRoleIds]),
              );
            }
            updates[`presence/${bot.id}`] = {
              userId: bot.id,
              online: true,
              status: 'online',
              customStatusText: 'Online 24/7',
              updatedAt: ts,
            };
          }

          movedBotIds.push(bot.id);
        } else {
          wipedBotIds.push(bot.id);
          wipedBotIdSet.add(bot.id);
          const usernameKey = toSafeRtdbKey(bot.username);
          updates[`users/${bot.id}`] = null;
          updates[`presence/${bot.id}`] = null;
          if (usernameKey) {
            updates[`index/byUsername/${usernameKey}`] = null;
          }
          updates[`botScripts/${bot.id}`] = null;
          updates[`botReactionRoles/${bot.id}`] = null;
          updates[`botStorage/${bot.id}`] = null;
          updates[`botLocks/${bot.id}`] = null;
          updates[`profileViews/${bot.id}`] = null;
          updates[`guestbook/${bot.id}`] = null;

          for (const sid of allServerIds) {
            updates[`servers/${sid}/members/${bot.id}`] = null;
            updates[`servers/${sid}/memberRoles/${bot.id}`] = null;
            updates[`servers/${sid}/memberNicknames/${bot.id}`] = null;
            updates[`servers/${sid}/memberTimeouts/${bot.id}`] = null;
          }

          if (bot.avatarUrl) mediaUrlsToClean.add(bot.avatarUrl);
          if (bot.bannerUrl) mediaUrlsToClean.add(bot.bannerUrl);
        }
      }

      if (wipedBotIdSet.size > 0) {
        const botInteractionsSnap = await dbGet(dbRef('botInteractions')).catch(() => null);
        if (botInteractionsSnap?.exists()) {
          const biMap = botInteractionsSnap.val() as Record<
            string,
            Record<string, { botId?: string }>
          >;
          for (const [sid, intMap] of Object.entries(biMap)) {
            if (!intMap || typeof intMap !== 'object') continue;
            for (const [intId, rec] of Object.entries(intMap)) {
              if (rec?.botId && wipedBotIdSet.has(rec.botId)) {
                updates[`botInteractions/${sid}/${intId}`] = null;
              }
            }
          }
        }
      }

      if (Object.keys(updates).length > 0) {
        await applyChunkedBotUpdates(updates);
        for (const url of mediaUrlsToClean) {
          removeMediaFromRegistryAndCloudinary(url).catch(() => {});
        }
      }

      lastEnforceBotsAt = Date.now();
      return {
        movedCount: movedBotIds.length,
        wipedCount: wipedBotIds.length,
        movedBotIds,
        wipedBotIds,
      };
    } catch {
      return emptyResult;
    } finally {
      enforceBotsInFlight = null;
    }
  })();

  return enforceBotsInFlight;
}

