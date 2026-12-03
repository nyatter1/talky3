import { dbGet, dbRef, dbRemove, dbUpdate } from './rtdb';
import { normalizeUserProfile, type UserProfile } from './storage';
import {
  createDefaultChannelItem,
  createDefaultDividerItem,
  createPersonalServer,
  deletePersonalServer,
  isTalkyHqName,
  kickServerMember,
  normalizeServerProfile,
  saveServerAutoMod,
  saveServerCustomEmojis,
  saveServerItems,
  saveServerOnboarding,
  saveServerRoles,
  syncAllUsersToServer,
  timeoutServerMember,
  updateMemberRoles,
  updateServerSettings,
  type ServerProfile,
} from './servers';
import {
  createDefaultRole,
  DEFAULT_ROLE_PERMISSIONS,
  type RoleIconId,
  type ServerRole,
  type ServerRolePermissions,
} from './roles';
import {
  type ChannelKind,
  type ServerAutoModConfig,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
  type ServerTextStyle,
  type ServerThemeConfig,
} from './serverStyles';
import type { ServerGuildTag } from './guildTags';
import type { ServerCustomEmoji } from './emojis';
import type { ServerOnboardingConfig } from './onboarding';
import {
  deleteChannelMessage,
  sendChannelMessage,
  wipeAllServerMessages,
  type ChannelMessage,
  type MessageAttachment,
  type MessagePoll,
} from './messages';
import { createBotAccount } from './bots';

export interface DevChannelInput {
  id?: string;
  name: string;
  kind?: ChannelKind;
  topic?: string;
  emojiUrl?: string | null;
  category?: string;
  color?: string;
  font?: string;
  fillMode?: 'solid' | 'gradient';
  colorMid?: string;
  colorEnd?: string;
  gradientAngle?: number;
  animated?: boolean;
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number;
  iconStyle?: ServerChannelItem['iconStyle'];
  iconColor?: string;
  prefixSymbol?: string;
  badgeText?: string;
  badgeColor?: string;
  rowBgColor?: string;
  rowBgOpacity?: number;
  borderStyle?: ServerChannelItem['borderStyle'];
  borderColor?: string;
  letterSpacing?: number;
  textTransform?: ServerChannelItem['textTransform'];
  italic?: boolean;
  locked?: boolean;
  isPrivate?: boolean;
  allowedRoleIds?: string[];
  allowedRoles?: string[];
  allowedUserIds?: string[];
  deniedRoleIds?: string[];
  deniedRoles?: string[];
  slowmodeSeconds?: number;
  welcomeMessage?: string;
}

export interface DevDividerInput {
  id?: string;
  label: string;
  dividerStyle?: ServerDividerItem['dividerStyle'];
  align?: ServerDividerItem['align'];
  font?: string;
  fillMode?: 'solid' | 'gradient';
  color?: string;
  colorStart?: string;
  colorEnd?: string;
  lineColor?: string;
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number;
  uppercase?: boolean;
  gradientAngle?: number;
  animated?: boolean;
  lineThickness?: number;
  lineOpacity?: number;
  letterSpacing?: number;
  spacingTop?: ServerDividerItem['spacingTop'];
  icon?: ServerDividerItem['icon'];
  showCount?: boolean;
}

export interface DevCategoryInput extends DevDividerInput {
  channels?: DevChannelInput[];
  items?: DevChannelInput[];
}

export interface DevRoleInput {
  id?: string;
  name: string;
  preset?: 'admin' | 'moderator' | 'helper' | 'member';
  icon?: RoleIconId;
  font?: string;
  fillMode?: 'solid' | 'gradient';
  color?: string;
  colorStart?: string;
  colorMid?: string;
  colorEnd?: string;
  gradientAngle?: number;
  animated?: boolean;
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number;
  letterSpacing?: number;
  textTransform?: ServerRole['textTransform'];
  italic?: boolean;
  hoist?: boolean;
  showTag?: boolean;
  autoAssignOnJoin?: boolean;
  permissions?: Partial<ServerRolePermissions>;
}

export interface DevServerBlueprint {
  name: string;
  description?: string;
  isPrivate?: boolean;
  iconUrl?: string | null;
  bannerUrl?: string | null;
  nameStyle?: Partial<ServerTextStyle>;
  theme?: Partial<ServerThemeConfig>;
  guildTag?: ServerGuildTag | null;
  autoMod?: Partial<ServerAutoModConfig>;
  onboarding?: Partial<ServerOnboardingConfig>;
  customEmojis?: Array<{ id?: string; name: string; url: string; animated?: boolean }>;
  roles?: DevRoleInput[];
  categories?: DevCategoryInput[];
  channels?: DevChannelInput[];
  items?: Array<
    ({ type: 'divider' } & DevDividerInput) | ({ type?: 'channel' } & DevChannelInput)
  >;
  autoJoinAllUsers?: boolean;
  memberIds?: string[];
  seedMessages?: Array<{
    channel: string;
    content: string;
    pin?: boolean;
  }>;
  selectAfterCreate?: boolean;
}

export interface DevConsoleRuntimeContext {
  getUser: () => UserProfile | null;
  getServers: () => ServerProfile[];
  getActiveServer: () => ServerProfile | null;
  getMembers: () => UserProfile[];
  selectServer: (serverId: string) => void;
  onServerCreated: (server: ServerProfile) => void;
}

function buildRolePermissions(
  preset?: DevRoleInput['preset'],
  overrides?: Partial<ServerRolePermissions>,
): ServerRolePermissions {
  const base: ServerRolePermissions = { ...DEFAULT_ROLE_PERMISSIONS };
  if (preset === 'admin') {
    for (const k of Object.keys(base) as Array<keyof ServerRolePermissions>) {
      base[k] = true;
    }
  } else if (preset === 'moderator') {
    base.mentionEveryone = true;
    base.manageMessages = true;
    base.pinMessages = true;
    base.sendInLocked = true;
    base.kickMembers = true;
    base.timeoutMembers = true;
    base.bypassSlowmode = true;
    base.bypassAutoMod = true;
  } else if (preset === 'helper') {
    base.manageMessages = true;
    base.pinMessages = true;
    base.sendInLocked = true;
    base.bypassSlowmode = true;
  }
  return { ...base, ...(overrides || {}) };
}

function toRoleObject(index: number, input: DevRoleInput): ServerRole {
  const startColor = input.colorStart || input.color || '#ffffff';
  const endColor = input.colorEnd || input.color || '#a3a3a3';
  const fillMode = input.fillMode || (input.colorMid || input.colorEnd ? 'gradient' : 'solid');
  return createDefaultRole(index, {
    ...(input.id ? { id: input.id } : {}),
    name: input.name,
    icon: input.icon ?? 'none',
    font: input.font ?? 'sans',
    fillMode,
    colorStart: startColor,
    ...(input.colorMid ? { colorMid: input.colorMid } : {}),
    colorEnd: endColor,
    gradientAngle: input.gradientAngle ?? 105,
    animated: Boolean(input.animated),
    glowEnabled: Boolean(input.glowEnabled),
    glowColor: input.glowColor || startColor,
    glowIntensity: input.glowIntensity ?? 10,
    ...(typeof input.letterSpacing === 'number' ? { letterSpacing: input.letterSpacing } : {}),
    ...(input.textTransform ? { textTransform: input.textTransform } : {}),
    ...(input.italic ? { italic: true } : {}),
    hoist: input.hoist ?? false,
    showTag: input.showTag ?? false,
    autoAssignOnJoin: Boolean(input.autoAssignOnJoin),
    position: index,
    permissions: buildRolePermissions(input.preset, input.permissions),
  });
}

function buildDividerObject(order: number, input: DevDividerInput): ServerDividerItem {
  return createDefaultDividerItem(order, {
    ...(input.id ? { id: input.id } : {}),
    label: input.label,
    dividerStyle: input.dividerStyle ?? 'classic',
    align: input.align ?? 'left',
    font: input.font ?? 'sans',
    fillMode: input.fillMode ?? (input.colorEnd ? 'gradient' : 'solid'),
    colorStart: input.colorStart || input.color || '#a3a3a3',
    colorEnd: input.colorEnd || input.color || '#ffffff',
    lineColor: input.lineColor || input.color || '#ffffff',
    glowEnabled: input.glowEnabled ?? false,
    glowColor: input.glowColor || input.color || '#ffffff',
    glowIntensity: input.glowIntensity ?? 8,
    uppercase: input.uppercase ?? true,
    ...(typeof input.gradientAngle === 'number' ? { gradientAngle: input.gradientAngle } : {}),
    ...(input.animated ? { animated: true } : {}),
    ...(typeof input.lineThickness === 'number' ? { lineThickness: input.lineThickness } : {}),
    ...(typeof input.lineOpacity === 'number' ? { lineOpacity: input.lineOpacity } : {}),
    ...(typeof input.letterSpacing === 'number' ? { letterSpacing: input.letterSpacing } : {}),
    ...(input.spacingTop ? { spacingTop: input.spacingTop } : {}),
    ...(input.icon ? { icon: input.icon } : {}),
    ...(input.showCount ? { showCount: true } : {}),
    order,
  });
}

function resolveRoleRefIds(
  refs: string[] | undefined,
  roles: ServerRole[],
): string[] | undefined {
  if (!refs || refs.length === 0) return undefined;
  const resolved: string[] = [];
  for (const ref of refs) {
    const clean = ref.trim();
    if (!clean) continue;
    const match =
      roles.find((r) => r.id === clean) ||
      roles.find((r) => r.name.trim().toLowerCase() === clean.toLowerCase());
    resolved.push(match ? match.id : clean);
  }
  return resolved.length > 0 ? Array.from(new Set(resolved)) : undefined;
}

function buildChannelObject(
  order: number,
  input: DevChannelInput,
  roles: ServerRole[] = [],
): ServerChannelItem {
  const allowedRoleIds = resolveRoleRefIds(
    [...(input.allowedRoleIds || []), ...(input.allowedRoles || [])],
    roles,
  );
  const deniedRoleIds = resolveRoleRefIds(
    [...(input.deniedRoleIds || []), ...(input.deniedRoles || [])],
    roles,
  );
  return createDefaultChannelItem(order, {
    ...(input.id ? { id: input.id } : {}),
    name: input.name,
    kind: input.kind ?? 'text',
    topic: input.topic ?? '',
    emojiUrl: input.emojiUrl ?? null,
    font: input.font ?? 'sans',
    color: input.color ?? '',
    ...(input.fillMode ? { fillMode: input.fillMode } : {}),
    ...(input.colorMid ? { colorMid: input.colorMid } : {}),
    ...(input.colorEnd ? { colorEnd: input.colorEnd } : {}),
    ...(typeof input.gradientAngle === 'number' ? { gradientAngle: input.gradientAngle } : {}),
    ...(input.animated ? { animated: true } : {}),
    ...(input.glowEnabled ? { glowEnabled: true } : {}),
    ...(input.glowColor ? { glowColor: input.glowColor } : {}),
    ...(typeof input.glowIntensity === 'number' ? { glowIntensity: input.glowIntensity } : {}),
    ...(input.iconStyle ? { iconStyle: input.iconStyle } : {}),
    ...(input.iconColor ? { iconColor: input.iconColor } : {}),
    ...(input.prefixSymbol ? { prefixSymbol: input.prefixSymbol } : {}),
    ...(input.badgeText ? { badgeText: input.badgeText } : {}),
    ...(input.badgeColor ? { badgeColor: input.badgeColor } : {}),
    ...(input.rowBgColor ? { rowBgColor: input.rowBgColor } : {}),
    ...(typeof input.rowBgOpacity === 'number' ? { rowBgOpacity: input.rowBgOpacity } : {}),
    ...(input.borderStyle ? { borderStyle: input.borderStyle } : {}),
    ...(input.borderColor ? { borderColor: input.borderColor } : {}),
    ...(typeof input.letterSpacing === 'number' ? { letterSpacing: input.letterSpacing } : {}),
    ...(input.textTransform ? { textTransform: input.textTransform } : {}),
    ...(input.italic ? { italic: true } : {}),
    ...(input.locked ? { locked: true } : {}),
    ...(input.isPrivate ? { isPrivate: true } : {}),
    ...(allowedRoleIds ? { allowedRoleIds } : {}),
    ...(input.allowedUserIds ? { allowedUserIds: input.allowedUserIds } : {}),
    ...(deniedRoleIds ? { deniedRoleIds } : {}),
    ...(typeof input.slowmodeSeconds === 'number' ? { slowmodeSeconds: input.slowmodeSeconds } : {}),
    ...(input.welcomeMessage ? { welcomeMessage: input.welcomeMessage } : {}),
    order,
  });
}

function compileBlueprintItems(
  blueprint: Pick<DevServerBlueprint, 'categories' | 'channels' | 'items'>,
  roles: ServerRole[],
): ServerSidebarItem[] | undefined {
  if (Array.isArray(blueprint.items)) {
    return blueprint.items.map((entry, idx) =>
      entry.type === 'divider'
        ? buildDividerObject(idx, entry)
        : buildChannelObject(idx, entry, roles),
    );
  }

  const out: ServerSidebarItem[] = [];
  if (Array.isArray(blueprint.categories)) {
    for (const cat of blueprint.categories) {
      out.push(buildDividerObject(out.length, cat));
      const catChannels = cat.channels || cat.items || [];
      for (const ch of catChannels) {
        out.push(buildChannelObject(out.length, ch, roles));
      }
    }
  }
  if (Array.isArray(blueprint.channels)) {
    for (const ch of blueprint.channels) {
      out.push(buildChannelObject(out.length, ch, roles));
    }
  }
  return out.length > 0 ? out : undefined;
}

export function createTalkyDevConsoleApi(ctx: DevConsoleRuntimeContext) {
  function requireUser(): UserProfile {
    const user = ctx.getUser();
    if (!user) {
      throw new Error('Sign in to a Talky account before calling window.talky APIs.');
    }
    return user;
  }

  async function fetchAllServersRaw(): Promise<ServerProfile[]> {
    const snap = await dbGet(dbRef('servers'));
    if (!snap.exists()) return [];
    const raw = snap.val() as Record<string, Partial<ServerProfile> | undefined>;
    const list: ServerProfile[] = [];
    for (const [id, entry] of Object.entries(raw)) {
      if (!entry || !entry.name || !entry.name.trim()) continue;
      list.push(normalizeServerProfile({ ...entry, id }, id));
    }
    list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    return list;
  }

  async function resolveServer(idOrName?: string): Promise<ServerProfile> {
    if (!idOrName) {
      const active = ctx.getActiveServer();
      if (active && active.id) {
        const freshSnap = await dbGet(dbRef(`servers/${active.id}`));
        if (freshSnap.exists()) {
          return normalizeServerProfile(
            { ...(freshSnap.val() as Partial<ServerProfile>), id: active.id },
            active.id,
          );
        }
        return active;
      }
      throw new Error('No active server selected. Pass a serverId or server name.');
    }

    const directSnap = await dbGet(dbRef(`servers/${idOrName}`));
    if (directSnap.exists()) {
      return normalizeServerProfile(
        { ...(directSnap.val() as Partial<ServerProfile>), id: idOrName },
        idOrName,
      );
    }

    const all = await fetchAllServersRaw();
    const target = idOrName.trim().toLowerCase();
    const found = all.find((s) => s.name.trim().toLowerCase() === target);
    if (!found) {
      throw new Error(`Server "${idOrName}" not found.`);
    }
    return found;
  }

  async function resolveUser(idOrUsername: string): Promise<UserProfile> {
    const clean = idOrUsername.trim().replace(/^@+/, '');
    const directSnap = await dbGet(dbRef(`users/${clean}`));
    if (directSnap.exists()) {
      return normalizeUserProfile({
        ...(directSnap.val() as Partial<UserProfile>),
        id: clean,
      });
    }
    const usersSnap = await dbGet(dbRef('users'));
    if (usersSnap.exists()) {
      const map = usersSnap.val() as Record<string, Partial<UserProfile> | undefined>;
      const targetLower = clean.toLowerCase();
      for (const [uid, raw] of Object.entries(map)) {
        if (!raw) continue;
        if (
          (raw.username || '').trim().toLowerCase() === targetLower ||
          (raw.email || '').trim().toLowerCase() === targetLower
        ) {
          return normalizeUserProfile({ ...raw, id: uid });
        }
      }
    }
    throw new Error(`User "${idOrUsername}" not found.`);
  }

  function findChannelInServer(
    server: ServerProfile,
    channelIdOrName: string,
  ): ServerChannelItem {
    const clean = channelIdOrName.trim().replace(/^#/, '').toLowerCase();
    const channels = server.items.filter(
      (it): it is ServerChannelItem => it.type === 'channel',
    );
    const match =
      channels.find((c) => c.id === channelIdOrName) ||
      channels.find((c) => c.name.trim().toLowerCase() === clean);
    if (!match) {
      throw new Error(
        `Channel "${channelIdOrName}" not found in "${server.name}".`,
      );
    }
    return match;
  }

  function findRoleInServer(
    server: ServerProfile,
    roleIdOrName: string,
  ): ServerRole {
    const clean = roleIdOrName.trim().toLowerCase();
    const match =
      server.roles.find((r) => r.id === roleIdOrName) ||
      server.roles.find((r) => r.name.trim().toLowerCase() === clean);
    if (!match) {
      throw new Error(`Role "${roleIdOrName}" not found in "${server.name}".`);
    }
    return match;
  }

  const api = {
    version: '3.0.0',

    help() {
      const doc = `
Talky v3 Developer Console API (window.talky / window.TalkyDev)
================================================================
Inspection:
  talky.me()                                       Current signed-in user
  await talky.users()                              List all registered accounts
  await talky.servers()                            List all servers
  talky.activeServer()                             Currently selected server
  await talky.getServer(idOrName?)                 Fetch full server object
  await talky.exportServer(idOrName?)              Export reusable server blueprint JSON

Full Server Creation & Automation:
  await talky.createServer({                       Build an entire server in one call
    name: "Talky HQ",                              ("Talky HQ" auto-joins all accounts offline)
    description: "Official hub",
    theme: { accentColor: "#38bdf8", backgroundEffect: "stars" },
    nameStyle: { font: "outfit", fillMode: "gradient", colorStart: "#fff", colorEnd: "#38bdf8" },
    roles: [
      { name: "Owner", preset: "admin", color: "#fbbf24", hoist: true, showTag: true },
      { name: "Member", preset: "member", color: "#e5e7eb", autoAssignOnJoin: true }
    ],
    categories: [
      {
        label: "Welcome",
        channels: [
          { name: "announcements", kind: "announcement", locked: true },
          { name: "general", kind: "text" },
          { name: "media", kind: "media" },
          { name: "Lounge 4K", kind: "voice" }
        ]
      }
    ],
    seedMessages: [{ channel: "announcements", content: "Welcome!", pin: true }]
  })
  await talky.applyBlueprint(idOrName, blueprint)  Apply channels/roles/theme/settings to existing server
  await talky.updateServer(idOrName, patch)        Update name, description, iconUrl, bannerUrl, isPrivate, guildTag, etc.
  await talky.setTheme(idOrName, themePatch)       Update colors, effects, opacity, railStyle
  await talky.setNameStyle(idOrName, stylePatch)   Update server title font/gradient/glow
  await talky.setGuildTag(idOrName, { enabled, tag, iconUrl? })
  await talky.setAutoMod(idOrName, autoModPatch)
  await talky.setOnboarding(idOrName, onboardingConfig)
  await talky.deleteServer(idOrName)

Channels & Categories (Dividers):
  await talky.listItems(idOrName?)
  await talky.listChannels(idOrName?)
  await talky.createDivider(idOrName, { label, dividerStyle?, colorStart?, ... }, insertAt?)
  await talky.createChannel(idOrName, { name, kind?, topic?, category?, locked?, isPrivate?, slowmodeSeconds?, ... }, insertAt?)
  await talky.updateItem(idOrName, itemIdOrName, patch)
  await talky.deleteItem(idOrName, itemIdOrName)
  await talky.setItems(idOrName, items)
  await talky.reorderItems(idOrName, orderedItemIds)
  await talky.clearItems(idOrName)

Roles & Permissions:
  await talky.listRoles(idOrName?)
  await talky.createRole(idOrName, { name, preset?, color?, hoist?, showTag?, autoAssignOnJoin?, permissions? })
  await talky.updateRole(idOrName, roleIdOrName, patch)
  await talky.deleteRole(idOrName, roleIdOrName)
  await talky.setRoles(idOrName, rolesInput[])
  await talky.assignRole(idOrName, userIdOrUsername, roleIdOrName)
  await talky.removeRole(idOrName, userIdOrUsername, roleIdOrName)
  await talky.setMemberRoles(idOrName, userIdOrUsername, roleIdsOrNames[])

Members, Emojis, Bots & Messages:
  await talky.listMembers(idOrName?)
  await talky.addMember(idOrName, userIdOrUsername)
  await talky.joinAllUsers(idOrName)               Silently add all users (stays offline)
  await talky.kickMember(idOrName, userIdOrUsername)
  await talky.timeoutMember(idOrName, userIdOrUsername, minutes)
  await talky.addEmoji(idOrName, { name, url, animated? })
  await talky.removeEmoji(idOrName, emojiIdOrName)
  await talky.createBot(idOrName, { displayName, bio?, avatarUrl?, bannerUrl? })
  await talky.listMessages(idOrName, channelIdOrName, limit?)
  await talky.sendMessage(idOrName, channelIdOrName, contentOrOptions)
  await talky.deleteMessage(idOrName, channelIdOrName, messageId)
  await talky.clearMessages(idOrName, channelIdOrName)
  talky.selectServer(idOrName)
`;
      console.info(doc);
      return doc;
    },

    me(): UserProfile | null {
      return ctx.getUser();
    },

    activeServer(): ServerProfile | null {
      return ctx.getActiveServer();
    },

    async selectServer(idOrName: string): Promise<ServerProfile> {
      const srv = await resolveServer(idOrName);
      ctx.selectServer(srv.id);
      return srv;
    },

    async users(): Promise<UserProfile[]> {
      const snap = await dbGet(dbRef('users'));
      if (!snap.exists()) return [];
      const map = snap.val() as Record<string, Partial<UserProfile> | undefined>;
      return Object.entries(map)
        .filter(([, v]) => Boolean(v))
        .map(([id, v]) => normalizeUserProfile({ ...v, id }));
    },

    async servers(): Promise<ServerProfile[]> {
      return fetchAllServersRaw();
    },

    async getServer(idOrName?: string): Promise<ServerProfile> {
      return resolveServer(idOrName);
    },

    async exportServer(idOrName?: string): Promise<DevServerBlueprint> {
      const srv = await resolveServer(idOrName);
      return {
        name: srv.name,
        description: srv.description,
        isPrivate: Boolean(srv.isPrivate),
        iconUrl: srv.iconUrl,
        bannerUrl: srv.bannerUrl,
        nameStyle: srv.nameStyle,
        theme: srv.theme,
        guildTag: srv.guildTag ?? null,
        autoMod: srv.autoMod,
        onboarding: srv.onboarding,
        customEmojis: srv.customEmojis || [],
        roles: srv.roles.map((r) => ({
          id: r.id,
          name: r.name,
          icon: r.icon,
          font: r.font,
          fillMode: r.fillMode,
          colorStart: r.colorStart,
          ...(r.colorMid ? { colorMid: r.colorMid } : {}),
          colorEnd: r.colorEnd,
          gradientAngle: r.gradientAngle,
          animated: r.animated,
          glowEnabled: r.glowEnabled,
          glowColor: r.glowColor,
          glowIntensity: r.glowIntensity,
          hoist: r.hoist,
          showTag: r.showTag,
          autoAssignOnJoin: r.autoAssignOnJoin,
          permissions: r.permissions,
        })),
        items: srv.items.map((it) =>
          it.type === 'divider'
            ? {
                type: 'divider',
                id: it.id,
                label: it.label,
                dividerStyle: it.dividerStyle,
                align: it.align,
                font: it.font,
                fillMode: it.fillMode,
                colorStart: it.colorStart,
                colorEnd: it.colorEnd,
                lineColor: it.lineColor,
                glowEnabled: it.glowEnabled,
                glowColor: it.glowColor,
                glowIntensity: it.glowIntensity,
                uppercase: it.uppercase,
              }
            : {
                type: 'channel',
                id: it.id,
                name: it.name,
                kind: it.kind,
                topic: it.topic,
                font: it.font,
                color: it.color,
                locked: it.locked,
                isPrivate: it.isPrivate,
                allowedRoleIds: it.allowedRoleIds,
                deniedRoleIds: it.deniedRoleIds,
                slowmodeSeconds: it.slowmodeSeconds,
                welcomeMessage: it.welcomeMessage,
              },
        ),
      };
    },

    async createServer(blueprint: DevServerBlueprint): Promise<ServerProfile> {
      const user = requireUser();
      const roles = Array.isArray(blueprint.roles)
        ? blueprint.roles.map((r, idx) => toRoleObject(idx, r))
        : [];
      const compiledItems = compileBlueprintItems(blueprint, roles);
      const customEmojis: ServerCustomEmoji[] | undefined = blueprint.customEmojis?.map(
        (e, idx) => ({
          id: e.id || `ce_${Date.now()}_${idx}`,
          name: e.name,
          url: e.url,
          ...(e.animated ? { animated: true } : {}),
          createdBy: user.id,
          createdAt: Date.now(),
        }),
      );

      const res = await createPersonalServer(user, {
        name: blueprint.name,
        description: blueprint.description,
        isPrivate: blueprint.isPrivate,
        iconUrl: blueprint.iconUrl,
        bannerUrl: blueprint.bannerUrl,
        nameStyle: blueprint.nameStyle,
        theme: blueprint.theme,
        guildTag: blueprint.guildTag,
        autoMod: blueprint.autoMod,
        onboarding: blueprint.onboarding,
        customEmojis,
        roles,
        items: compiledItems,
        autoJoinAllUsers: blueprint.autoJoinAllUsers ?? isTalkyHqName(blueprint.name),
        memberIds: blueprint.memberIds,
      });

      if (!res.ok || !res.server) {
        throw new Error(res.error || 'Failed to create server.');
      }

      const created = res.server;
      if (Array.isArray(blueprint.seedMessages) && blueprint.seedMessages.length > 0) {
        for (const seed of blueprint.seedMessages) {
          const ch = findChannelInServer(created, seed.channel);
          const sent = await sendChannelMessage(created.id, ch.id, user, seed.content);
          if (sent.ok && sent.messageId && seed.pin) {
            await dbUpdate(dbRef(`messages/${created.id}/${ch.id}/${sent.messageId}`), {
              pinned: true,
              pinnedAt: Date.now(),
              pinnedBy: user.displayName || user.username,
            });
          }
        }
      }

      if (blueprint.selectAfterCreate !== false) {
        ctx.onServerCreated(created);
      }
      return created;
    },

    async applyBlueprint(
      idOrName: string,
      blueprint: Partial<DevServerBlueprint>,
    ): Promise<ServerProfile> {
      const user = requireUser();
      let srv = await resolveServer(idOrName);

      if (
        blueprint.name !== undefined ||
        blueprint.description !== undefined ||
        blueprint.isPrivate !== undefined ||
        blueprint.iconUrl !== undefined ||
        blueprint.bannerUrl !== undefined ||
        blueprint.theme !== undefined ||
        blueprint.nameStyle !== undefined ||
        blueprint.guildTag !== undefined ||
        blueprint.autoMod !== undefined
      ) {
        const updatedRes = await updateServerSettings(user, {
          ...srv,
          ...(blueprint.name !== undefined ? { name: blueprint.name } : {}),
          ...(blueprint.description !== undefined ? { description: blueprint.description } : {}),
          ...(blueprint.isPrivate !== undefined ? { isPrivate: blueprint.isPrivate } : {}),
          ...(blueprint.iconUrl !== undefined ? { iconUrl: blueprint.iconUrl } : {}),
          ...(blueprint.bannerUrl !== undefined ? { bannerUrl: blueprint.bannerUrl } : {}),
          ...(blueprint.theme ? { theme: { ...srv.theme, ...blueprint.theme } } : {}),
          ...(blueprint.nameStyle
            ? { nameStyle: { ...srv.nameStyle, ...blueprint.nameStyle } }
            : {}),
          ...(blueprint.guildTag !== undefined ? { guildTag: blueprint.guildTag } : {}),
          ...(blueprint.autoMod
            ? { autoMod: { ...srv.autoMod, ...blueprint.autoMod } }
            : {}),
        });
        if (!updatedRes.ok || !updatedRes.server) {
          throw new Error(updatedRes.error || 'Failed to update server.');
        }
        srv = updatedRes.server;
      }

      if (Array.isArray(blueprint.roles)) {
        const nextRoles = blueprint.roles.map((r, idx) => toRoleObject(idx, r));
        const rolesRes = await saveServerRoles(user, srv, nextRoles);
        if (!rolesRes.ok) throw new Error(rolesRes.error || 'Failed to save roles.');
        srv = { ...srv, roles: rolesRes.roles || nextRoles };
      }

      const compiledItems = compileBlueprintItems(blueprint, srv.roles);
      if (compiledItems) {
        const itemsRes = await saveServerItems(user, srv, compiledItems);
        if (!itemsRes.ok) throw new Error(itemsRes.error || 'Failed to save items.');
        srv = { ...srv, items: itemsRes.items || compiledItems };
      }

      if (blueprint.onboarding) {
        const onbRes = await saveServerOnboarding(user, srv, {
          ...srv.onboarding,
          ...blueprint.onboarding,
        });
        if (!onbRes.ok) throw new Error(onbRes.error || 'Failed to save onboarding.');
      }

      if (Array.isArray(blueprint.customEmojis)) {
        const emojiList: ServerCustomEmoji[] = blueprint.customEmojis.map((e, idx) => ({
          id: e.id || `ce_${Date.now()}_${idx}`,
          name: e.name,
          url: e.url,
          ...(e.animated ? { animated: true } : {}),
          createdBy: user.id,
          createdAt: Date.now(),
        }));
        const emojiRes = await saveServerCustomEmojis(user, srv, emojiList);
        if (!emojiRes.ok) throw new Error(emojiRes.error || 'Failed to save emojis.');
      }

      if (blueprint.autoJoinAllUsers || isTalkyHqName(srv.name)) {
        await syncAllUsersToServer(srv.id, [user.id]);
      }

      return resolveServer(srv.id);
    },

    async updateServer(
      idOrName: string,
      patch: Partial<
        Pick<
          ServerProfile,
          | 'name'
          | 'description'
          | 'isPrivate'
          | 'iconUrl'
          | 'bannerUrl'
          | 'guildTag'
          | 'theme'
          | 'nameStyle'
          | 'autoMod'
        >
      >,
    ): Promise<ServerProfile> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await updateServerSettings(user, {
        ...srv,
        ...patch,
        theme: patch.theme ? { ...srv.theme, ...patch.theme } : srv.theme,
        nameStyle: patch.nameStyle
          ? { ...srv.nameStyle, ...patch.nameStyle }
          : srv.nameStyle,
        autoMod: patch.autoMod ? { ...srv.autoMod, ...patch.autoMod } : srv.autoMod,
      });
      if (!res.ok || !res.server) {
        throw new Error(res.error || 'Failed to update server.');
      }
      return res.server;
    },

    async setTheme(idOrName: string, themePatch: Partial<ServerThemeConfig>) {
      return api.updateServer(idOrName, { theme: themePatch as ServerThemeConfig });
    },

    async setNameStyle(idOrName: string, stylePatch: Partial<ServerTextStyle>) {
      return api.updateServer(idOrName, { nameStyle: stylePatch as ServerTextStyle });
    },

    async setGuildTag(idOrName: string, guildTag: ServerGuildTag | null) {
      return api.updateServer(idOrName, { guildTag });
    },

    async setAutoMod(idOrName: string, autoModPatch: Partial<ServerAutoModConfig>) {
      return api.updateServer(idOrName, { autoMod: autoModPatch as ServerAutoModConfig });
    },

    async setOnboarding(
      idOrName: string,
      onboardingPatch: Partial<ServerOnboardingConfig>,
    ): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await saveServerOnboarding(user, srv, {
        ...srv.onboarding,
        ...onboardingPatch,
      });
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to update onboarding.');
      }
      return res.onboarding;
    },

    async deleteServer(idOrName: string): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await deletePersonalServer(user, srv);
      if (!res.ok) throw new Error(res.error || 'Failed to delete server.');
      return { ok: true };
    },

    async listItems(idOrName?: string): Promise<ServerSidebarItem[]> {
      const srv = await resolveServer(idOrName);
      return srv.items;
    },

    async listChannels(idOrName?: string): Promise<ServerChannelItem[]> {
      const srv = await resolveServer(idOrName);
      return srv.items.filter((it): it is ServerChannelItem => it.type === 'channel');
    },

    async createDivider(
      idOrName: string,
      input: DevDividerInput,
      insertAt?: number,
    ): Promise<ServerDividerItem> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const div = buildDividerObject(srv.items.length, input);
      const next = [...srv.items];
      const idx =
        typeof insertAt === 'number'
          ? Math.max(0, Math.min(next.length, insertAt))
          : next.length;
      next.splice(idx, 0, div);
      const res = await saveServerItems(user, srv, next);
      if (!res.ok) throw new Error(res.error || 'Failed to create divider.');
      return div;
    },

    async createChannel(
      idOrName: string,
      input: DevChannelInput,
      insertAt?: number,
    ): Promise<ServerChannelItem> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = buildChannelObject(srv.items.length, input, srv.roles);
      const next = [...srv.items];

      let targetIndex =
        typeof insertAt === 'number'
          ? Math.max(0, Math.min(next.length, insertAt))
          : next.length;

      if (insertAt === undefined && input.category) {
        const catLower = input.category.trim().toLowerCase();
        const divIdx = next.findIndex(
          (it) => it.type === 'divider' && it.label.trim().toLowerCase() === catLower,
        );
        if (divIdx >= 0) {
          let scan = divIdx + 1;
          while (scan < next.length && next[scan].type !== 'divider') {
            scan += 1;
          }
          targetIndex = scan;
        }
      }

      next.splice(targetIndex, 0, ch);
      const res = await saveServerItems(user, srv, next);
      if (!res.ok) throw new Error(res.error || 'Failed to create channel.');
      return ch;
    },

    async updateItem(
      idOrName: string,
      itemIdOrName: string,
      patch: Partial<ServerChannelItem> | Partial<ServerDividerItem>,
    ): Promise<ServerSidebarItem> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = itemIdOrName.trim().replace(/^#/, '').toLowerCase();
      const idx = srv.items.findIndex(
        (it) =>
          it.id === itemIdOrName ||
          (it.type === 'channel'
            ? it.name.trim().toLowerCase() === clean
            : it.label.trim().toLowerCase() === clean),
      );
      if (idx < 0) throw new Error(`Item "${itemIdOrName}" not found.`);
      const next = [...srv.items];
      next[idx] = { ...next[idx], ...patch } as ServerSidebarItem;
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) throw new Error(res.error || 'Failed to update item.');
      return res.items[idx];
    },

    async deleteItem(idOrName: string, itemIdOrName: string): Promise<ServerSidebarItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = itemIdOrName.trim().replace(/^#/, '').toLowerCase();
      const next = srv.items.filter(
        (it) =>
          !(
            it.id === itemIdOrName ||
            (it.type === 'channel'
              ? it.name.trim().toLowerCase() === clean
              : it.label.trim().toLowerCase() === clean)
          ),
      );
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) throw new Error(res.error || 'Failed to delete item.');
      return res.items;
    },

    async setItems(
      idOrName: string,
      items: Array<
        ({ type: 'divider' } & DevDividerInput) | ({ type?: 'channel' } & DevChannelInput)
      >,
    ): Promise<ServerSidebarItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const compiled = compileBlueprintItems({ items }, srv.roles) || [];
      const res = await saveServerItems(user, srv, compiled);
      if (!res.ok || !res.items) throw new Error(res.error || 'Failed to set items.');
      return res.items;
    },

    async reorderItems(idOrName: string, orderedItemIds: string[]): Promise<ServerSidebarItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const byId = new Map(srv.items.map((it) => [it.id, it]));
      const next: ServerSidebarItem[] = [];
      for (const id of orderedItemIds) {
        const found = byId.get(id);
        if (found) {
          next.push(found);
          byId.delete(id);
        }
      }
      for (const remaining of byId.values()) {
        next.push(remaining);
      }
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) throw new Error(res.error || 'Failed to reorder items.');
      return res.items;
    },

    async clearItems(idOrName: string): Promise<ServerSidebarItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await saveServerItems(user, srv, []);
      if (!res.ok) throw new Error(res.error || 'Failed to clear items.');
      return [];
    },

    async listRoles(idOrName?: string): Promise<ServerRole[]> {
      const srv = await resolveServer(idOrName);
      return srv.roles;
    },

    async createRole(
      idOrName: string,
      input: DevRoleInput,
      position?: number,
    ): Promise<ServerRole> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next = [...srv.roles];
      const idx =
        typeof position === 'number'
          ? Math.max(0, Math.min(next.length, position))
          : next.length;
      const role = toRoleObject(idx, input);
      next.splice(idx, 0, role);
      const res = await saveServerRoles(user, srv, next);
      if (!res.ok) throw new Error(res.error || 'Failed to create role.');
      return role;
    },

    async updateRole(
      idOrName: string,
      roleIdOrName: string,
      patch: Partial<DevRoleInput>,
    ): Promise<ServerRole> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const existing = findRoleInServer(srv, roleIdOrName);
      const updated = srv.roles.map((r, idx) =>
        r.id === existing.id
          ? toRoleObject(idx, {
              ...r,
              ...patch,
              id: r.id,
              name: patch.name ?? r.name,
              permissions: {
                ...r.permissions,
                ...(patch.permissions || {}),
              },
            })
          : r,
      );
      const res = await saveServerRoles(user, srv, updated);
      if (!res.ok || !res.roles) throw new Error(res.error || 'Failed to update role.');
      return res.roles.find((r) => r.id === existing.id) || existing;
    },

    async deleteRole(idOrName: string, roleIdOrName: string): Promise<ServerRole[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const existing = findRoleInServer(srv, roleIdOrName);
      const next = srv.roles.filter((r) => r.id !== existing.id);
      const res = await saveServerRoles(user, srv, next);
      if (!res.ok || !res.roles) throw new Error(res.error || 'Failed to delete role.');
      return res.roles;
    },

    async setRoles(idOrName: string, rolesInput: DevRoleInput[]): Promise<ServerRole[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next = rolesInput.map((r, idx) => toRoleObject(idx, r));
      const res = await saveServerRoles(user, srv, next);
      if (!res.ok || !res.roles) throw new Error(res.error || 'Failed to set roles.');
      return res.roles;
    },

    async assignRole(
      idOrName: string,
      userIdOrUsername: string,
      roleIdOrName: string,
    ): Promise<string[]> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      const role = findRoleInServer(srv, roleIdOrName);
      const current = srv.memberRoles?.[target.id] || [];
      const next = Array.from(new Set([...current, role.id]));
      const res = await updateMemberRoles(user, srv, target.id, next);
      if (!res.ok) throw new Error(res.error || 'Failed to assign role.');
      return next;
    },

    async removeRole(
      idOrName: string,
      userIdOrUsername: string,
      roleIdOrName: string,
    ): Promise<string[]> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      const role = findRoleInServer(srv, roleIdOrName);
      const current = srv.memberRoles?.[target.id] || [];
      const next = current.filter((id) => id !== role.id);
      const res = await updateMemberRoles(user, srv, target.id, next);
      if (!res.ok) throw new Error(res.error || 'Failed to remove role.');
      return next;
    },

    async setMemberRoles(
      idOrName: string,
      userIdOrUsername: string,
      roleIdsOrNames: string[],
    ): Promise<string[]> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      const resolved = roleIdsOrNames.map((ref) => findRoleInServer(srv, ref).id);
      const res = await updateMemberRoles(user, srv, target.id, resolved);
      if (!res.ok) throw new Error(res.error || 'Failed to set member roles.');
      return resolved;
    },

    async listMembers(idOrName?: string): Promise<UserProfile[]> {
      const srv = await resolveServer(idOrName);
      const [memSnap, usersSnap] = await Promise.all([
        dbGet(dbRef(`servers/${srv.id}/members`)),
        dbGet(dbRef('users')),
      ]);
      if (!memSnap.exists() || !usersSnap.exists()) return [];
      const memberIds = Object.keys(memSnap.val() as Record<string, unknown>);
      const usersObj = usersSnap.val() as Record<string, Partial<UserProfile> | undefined>;
      return memberIds
        .map((uid) => (usersObj[uid] ? normalizeUserProfile({ ...usersObj[uid], id: uid }) : null))
        .filter((u): u is UserProfile => Boolean(u));
    },

    async addMember(idOrName: string, userIdOrUsername: string): Promise<{ ok: boolean; userId: string }> {
      requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`members/${target.id}`]: {
          userId: target.id,
          joinedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      return { ok: true, userId: target.id };
    },

    async joinAllUsers(idOrName: string): Promise<{ addedCount: number }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      return syncAllUsersToServer(srv.id, [user.id]);
    },

    async kickMember(idOrName: string, userIdOrUsername: string): Promise<{ ok: boolean }> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      const res = await kickServerMember(user, srv, target);
      if (!res.ok) throw new Error(res.error || 'Failed to kick member.');
      return { ok: true };
    },

    async timeoutMember(
      idOrName: string,
      userIdOrUsername: string,
      minutes: number,
    ): Promise<{ ok: boolean; expiresAt?: number | null }> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      const res = await timeoutServerMember(user, srv, target, Math.max(0, minutes) * 60_000);
      if (!res.ok) throw new Error(res.error || 'Failed to timeout member.');
      return { ok: true, expiresAt: res.expiresAt ?? null };
    },

    async listEmojis(idOrName?: string): Promise<ServerCustomEmoji[]> {
      const srv = await resolveServer(idOrName);
      return srv.customEmojis || [];
    },

    async addEmoji(
      idOrName: string,
      emoji: { name: string; url: string; animated?: boolean },
    ): Promise<ServerCustomEmoji[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next: ServerCustomEmoji[] = [
        ...(srv.customEmojis || []),
        {
          id: `ce_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: emoji.name,
          url: emoji.url,
          ...(emoji.animated ? { animated: true } : {}),
          createdBy: user.id,
          createdAt: Date.now(),
        },
      ];
      const res = await saveServerCustomEmojis(user, srv, next);
      if (!res.ok || !res.customEmojis) throw new Error(res.error || 'Failed to add emoji.');
      return res.customEmojis;
    },

    async removeEmoji(idOrName: string, emojiIdOrName: string): Promise<ServerCustomEmoji[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = emojiIdOrName.trim().replace(/^:|:$/g, '').toLowerCase();
      const next = (srv.customEmojis || []).filter(
        (e) => e.id !== emojiIdOrName && e.name.trim().toLowerCase() !== clean,
      );
      const res = await saveServerCustomEmojis(user, srv, next);
      if (!res.ok || !res.customEmojis) throw new Error(res.error || 'Failed to remove emoji.');
      return res.customEmojis;
    },

    async createBot(
      idOrName: string,
      params: {
        displayName: string;
        bio?: string;
        avatarUrl?: string | null;
        bannerUrl?: string | null;
      },
    ): Promise<UserProfile> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await createBotAccount({
        owner: user,
        displayName: params.displayName,
        bio: params.bio || '',
        avatarUrl: params.avatarUrl ?? null,
        bannerUrl: params.bannerUrl ?? null,
        inviteServerIds: [srv.id],
      });
      if (!res.ok || !res.bot) throw new Error(res.error || 'Failed to create bot.');
      return res.bot;
    },

    async listMessages(
      idOrName: string,
      channelIdOrName: string,
      limit = 50,
    ): Promise<ChannelMessage[]> {
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}`));
      if (!snap.exists()) return [];
      const map = snap.val() as Record<string, ChannelMessage>;
      return Object.values(map)
        .filter((m) => m && typeof m === 'object')
        .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
        .slice(-Math.max(1, limit));
    },

    async sendMessage(
      idOrName: string,
      channelIdOrName: string,
      contentOrOptions:
        | string
        | {
            content?: string;
            attachments?: MessageAttachment[];
            poll?: MessagePoll;
            pin?: boolean;
          },
    ): Promise<{ ok: boolean; messageId: string }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const opts =
        typeof contentOrOptions === 'string'
          ? { content: contentOrOptions }
          : contentOrOptions;
      const res = await sendChannelMessage(srv.id, ch.id, user, opts.content || '', null, {
        attachments: opts.attachments,
        poll: opts.poll,
      });
      if (!res.ok || !res.messageId) {
        throw new Error(res.error || 'Failed to send message.');
      }
      if (opts.pin) {
        await dbUpdate(dbRef(`messages/${srv.id}/${ch.id}/${res.messageId}`), {
          pinned: true,
          pinnedAt: Date.now(),
          pinnedBy: user.displayName || user.username,
        });
      }
      return { ok: true, messageId: res.messageId };
    },

    async deleteMessage(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const res = await deleteChannelMessage(
        srv.id,
        ch.id,
        snap.val() as ChannelMessage,
        user,
        true,
      );
      if (!res.ok) throw new Error(res.error || 'Failed to delete message.');
      return { ok: true };
    },

    async clearMessages(
      idOrName: string,
      channelIdOrName?: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      if (!channelIdOrName) {
        const res = await wipeAllServerMessages(srv.id, user, srv.name);
        if (!res.ok) throw new Error(res.error || 'Failed to wipe messages.');
        return { ok: true };
      }
      const ch = findChannelInServer(srv, channelIdOrName);
      await dbRemove(dbRef(`messages/${srv.id}/${ch.id}`));
      return { ok: true };
    },
  };

  return api;
}

export type TalkyDevApi = ReturnType<typeof createTalkyDevConsoleApi>;

declare global {
  interface Window {
    talky?: TalkyDevApi;
    TalkyDev?: TalkyDevApi;
  }
}

export function mountTalkyDevConsoleApi(
  enabled: boolean,
  ctx: DevConsoleRuntimeContext,
): () => void {
  if (typeof window === 'undefined') return () => {};
  if (!enabled) {
    delete window.talky;
    delete window.TalkyDev;
    return () => {};
  }
  const api = createTalkyDevConsoleApi(ctx);
  window.talky = api;
  window.TalkyDev = api;
  console.info(
    '%cTalky Developer Mode ON%c — Inspect shortcuts unlocked. Run %ctalky.help()%c to view all server automation APIs.',
    'background:#fff;color:#000;padding:2px 6px;border-radius:4px;font-weight:700;',
    'color:#d4d4d8;',
    'color:#34d399;font-weight:700;',
    'color:#d4d4d8;',
  );
  return () => {
    delete window.talky;
    delete window.TalkyDev;
  };
}
