import { dbGet, dbRef, dbRemove, dbUpdate } from './rtdb';
import {
  normalizeUserProfile,
  updateUserProfile,
  type UserProfile,
} from './storage';
import {
  createDefaultChannelItem,
  createDefaultDividerItem,
  createPersonalServer,
  deletePersonalServer,
  isLegacyUnownedTalkyHq,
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
  ROLE_ICONS,
  ROLE_PERMISSION_ITEMS,
  type RoleIconId,
  type ServerRole,
  type ServerRolePermissions,
} from './roles';
import {
  DEFAULT_SERVER_TEXT_STYLE,
  DEFAULT_SERVER_THEME,
  SERVER_FONTS,
  SERVER_THEME_PRESETS,
  TEXT_STYLE_PRESETS,
  type BannerHeightPreset,
  type ChannelBorderStyle,
  type ChannelIconType,
  type ChannelKind,
  type ChannelRowStyle,
  type DividerIconType,
  type DividerStyleType,
  type ServerAutoModConfig,
  type ServerBackgroundEffect,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerRailStyle,
  type ServerSidebarItem,
  type ServerTextStyle,
  type ServerThemeConfig,
} from './serverStyles';
import {
  DISCORD_GUILD_ICON_PRESETS,
  type ServerGuildTag,
} from './guildTags';
import type { ServerCustomEmoji } from './emojis';
import {
  createOnboardingPresetConfig,
  DEFAULT_SERVER_ONBOARDING,
  normalizeServerOnboarding,
  type OnboardingPresetId,
  type OnboardingPrompt,
  type OnboardingPromptOption,
  type ServerOnboardingConfig,
} from './onboarding';
import {
  closePollEarly,
  deleteChannelMessage,
  editChannelMessage,
  sendChannelMessage,
  toggleMessageReaction,
  togglePinChannelMessage,
  voteOnPoll,
  wipeAllServerMessages,
  type ChannelMessage,
  type MessageAttachment,
  type MessageMentions,
  type MessagePoll,
  type MessageReplyRef,
} from './messages';
import {
  canInviteBotToServer,
  createBotAccount,
  deleteBotAccount,
  inviteBotToServer,
  removeBotFromServer,
  updateBotAccount,
} from './bots';
import {
  BOT_CODE_TEMPLATES,
  fetchBotScript,
  saveBotScript,
} from './botRuntime';
import type { AdminLogEntry } from './adminLogs';

const ALL_DIVIDER_STYLES: DividerStyleType[] = [
  'classic',
  'line',
  'gradient-line',
  'pill',
  'minimal-dots',
  'double-line',
  'dashed',
  'fade-banner',
  'brackets',
  'neon-bar',
  'chevron-ribbon',
];

const ALL_DIVIDER_ICONS: DividerIconType[] = [
  'none',
  'sparkles',
  'star',
  'bolt',
  'shield',
  'flame',
  'terminal',
  'crown',
];

const ALL_CHANNEL_KINDS: ChannelKind[] = ['text', 'announcement', 'media', 'voice'];

const ALL_CHANNEL_ICONS: ChannelIconType[] = [
  'default',
  'none',
  'dot',
  'sparkles',
  'star',
  'bolt',
  'shield',
  'flame',
  'terminal',
  'lock',
  'compass',
];

const ALL_CHANNEL_BORDERS: ChannelBorderStyle[] = [
  'none',
  'subtle',
  'solid',
  'glow',
  'left-bar',
];

const ALL_CHANNEL_ROW_STYLES: ChannelRowStyle[] = [
  'classic',
  'pill',
  'glass',
  'left-accent',
  'minimal',
];

const ALL_BACKGROUND_EFFECTS: ServerBackgroundEffect[] = [
  'none',
  'snowflakes',
  'aurora',
  'spotlight',
  'grid',
  'stars',
  'scanlines',
];

const ALL_RAIL_STYLES: ServerRailStyle[] = ['default', 'ring', 'glow', 'square'];

const ALL_BANNER_HEIGHTS: BannerHeightPreset[] = ['compact', 'standard', 'tall'];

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

export interface DevOnboardingOptionInput {
  id?: string;
  label: string;
  description?: string;
  emoji?: string;
  roleIds?: string[];
  roles?: string[];
  channelIds?: string[];
  channels?: string[];
}

export interface DevOnboardingPromptInput {
  id?: string;
  title: string;
  subtitle?: string;
  singleSelect?: boolean;
  required?: boolean;
  options: DevOnboardingOptionInput[];
}

export interface DevOnboardingInput {
  enabled?: boolean;
  preset?: OnboardingPresetId;
  welcomeTitle?: string;
  welcomeMessage?: string;
  defaultChannelIds?: string[];
  defaultChannels?: string[];
  prompts?: DevOnboardingPromptInput[];
}

export interface DevMessageInput {
  content?: string;
  text?: string;
  replyTo?: string | MessageReplyRef | null;
  attachments?: MessageAttachment[];
  poll?: {
    question: string;
    options: Array<string | { id?: string; text: string; emoji?: string }>;
    allowMultiple?: boolean;
    durationHours?: number;
    closesAt?: number | null;
  };
  mentions?: MessageMentions;
  pin?: boolean;
  asBot?: string;
}

export interface DevServerBlueprint {
  name: string;
  description?: string;
  isPrivate?: boolean;
  iconUrl?: string | null;
  bannerUrl?: string | null;
  themePreset?: string;
  textStylePreset?: string;
  nameStyle?: Partial<ServerTextStyle>;
  theme?: Partial<ServerThemeConfig>;
  guildTag?: ServerGuildTag | null;
  autoMod?: Partial<ServerAutoModConfig>;
  onboarding?: DevOnboardingInput;
  customEmojis?: Array<{ id?: string; name: string; url: string; animated?: boolean }>;
  roles?: DevRoleInput[];
  categories?: DevCategoryInput[];
  channels?: DevChannelInput[];
  items?: Array<
    ({ type: 'divider' } & DevDividerInput) | ({ type?: 'channel' } & DevChannelInput)
  >;
  bots?: Array<{
    displayName: string;
    bio?: string;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    bannerColor?: string;
  }>;
  autoJoinAllUsers?: boolean;
  memberIds?: string[];
  seedMessages?: Array<DevMessageInput & { channel: string }>;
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
  const fillMode =
    input.fillMode || (input.colorMid || input.colorEnd ? 'gradient' : 'solid');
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
    ...(typeof input.letterSpacing === 'number'
      ? { letterSpacing: input.letterSpacing }
      : {}),
    ...(input.textTransform ? { textTransform: input.textTransform } : {}),
    ...(input.italic ? { italic: true } : {}),
    hoist: input.hoist ?? false,
    showTag: input.showTag ?? false,
    autoAssignOnJoin: Boolean(input.autoAssignOnJoin),
    position: index,
    permissions: buildRolePermissions(input.preset, input.permissions),
  });
}

function buildDividerObject(
  order: number,
  input: DevDividerInput,
): ServerDividerItem {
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
    ...(typeof input.gradientAngle === 'number'
      ? { gradientAngle: input.gradientAngle }
      : {}),
    ...(input.animated ? { animated: true } : {}),
    ...(typeof input.lineThickness === 'number'
      ? { lineThickness: input.lineThickness }
      : {}),
    ...(typeof input.lineOpacity === 'number'
      ? { lineOpacity: input.lineOpacity }
      : {}),
    ...(typeof input.letterSpacing === 'number'
      ? { letterSpacing: input.letterSpacing }
      : {}),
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

function resolveChannelRefIds(
  refs: string[] | undefined,
  items: ServerSidebarItem[],
): string[] {
  if (!refs || refs.length === 0) return [];
  const channels = items.filter(
    (it): it is ServerChannelItem => it.type === 'channel',
  );
  const resolved: string[] = [];
  for (const ref of refs) {
    const clean = ref.trim().replace(/^#/, '');
    if (!clean) continue;
    const match =
      channels.find((c) => c.id === clean) ||
      channels.find((c) => c.name.trim().toLowerCase() === clean.toLowerCase());
    resolved.push(match ? match.id : clean);
  }
  return Array.from(new Set(resolved));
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
  const normalizedKind: ChannelKind = ALL_CHANNEL_KINDS.includes(
    input.kind as ChannelKind,
  )
    ? (input.kind as ChannelKind)
    : 'text';

  return createDefaultChannelItem(order, {
    ...(input.id ? { id: input.id } : {}),
    name: input.name,
    kind: normalizedKind,
    topic: input.topic ?? '',
    emojiUrl: input.emojiUrl ?? null,
    font: input.font ?? 'sans',
    color: input.color ?? '',
    ...(input.fillMode ? { fillMode: input.fillMode } : {}),
    ...(input.colorMid ? { colorMid: input.colorMid } : {}),
    ...(input.colorEnd ? { colorEnd: input.colorEnd } : {}),
    ...(typeof input.gradientAngle === 'number'
      ? { gradientAngle: input.gradientAngle }
      : {}),
    ...(input.animated ? { animated: true } : {}),
    ...(input.glowEnabled ? { glowEnabled: true } : {}),
    ...(input.glowColor ? { glowColor: input.glowColor } : {}),
    ...(typeof input.glowIntensity === 'number'
      ? { glowIntensity: input.glowIntensity }
      : {}),
    ...(input.iconStyle ? { iconStyle: input.iconStyle } : {}),
    ...(input.iconColor ? { iconColor: input.iconColor } : {}),
    ...(input.prefixSymbol ? { prefixSymbol: input.prefixSymbol } : {}),
    ...(input.badgeText ? { badgeText: input.badgeText } : {}),
    ...(input.badgeColor ? { badgeColor: input.badgeColor } : {}),
    ...(input.rowBgColor ? { rowBgColor: input.rowBgColor } : {}),
    ...(typeof input.rowBgOpacity === 'number'
      ? { rowBgOpacity: input.rowBgOpacity }
      : {}),
    ...(input.borderStyle ? { borderStyle: input.borderStyle } : {}),
    ...(input.borderColor ? { borderColor: input.borderColor } : {}),
    ...(typeof input.letterSpacing === 'number'
      ? { letterSpacing: input.letterSpacing }
      : {}),
    ...(input.textTransform ? { textTransform: input.textTransform } : {}),
    ...(input.italic ? { italic: true } : {}),
    ...(input.locked ? { locked: true } : {}),
    ...(input.isPrivate ? { isPrivate: true } : {}),
    ...(allowedRoleIds ? { allowedRoleIds } : {}),
    ...(input.allowedUserIds ? { allowedUserIds: input.allowedUserIds } : {}),
    ...(deniedRoleIds ? { deniedRoleIds } : {}),
    ...(typeof input.slowmodeSeconds === 'number'
      ? { slowmodeSeconds: input.slowmodeSeconds }
      : {}),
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

function compileOnboardingConfig(
  input: DevOnboardingInput,
  serverName: string,
  items: ServerSidebarItem[],
  roles: ServerRole[],
  baseConfig: ServerOnboardingConfig = DEFAULT_SERVER_ONBOARDING,
): ServerOnboardingConfig {
  if (input.preset) {
    const presetCfg = createOnboardingPresetConfig(
      input.preset,
      serverName,
      items,
      roles,
    );
    return normalizeServerOnboarding({
      ...presetCfg,
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.welcomeTitle !== undefined ? { welcomeTitle: input.welcomeTitle } : {}),
      ...(input.welcomeMessage !== undefined
        ? { welcomeMessage: input.welcomeMessage }
        : {}),
    });
  }

  const defaultChannelIds =
    input.defaultChannelIds !== undefined || input.defaultChannels !== undefined
      ? resolveChannelRefIds(
          [...(input.defaultChannelIds || []), ...(input.defaultChannels || [])],
          items,
        )
      : baseConfig.defaultChannelIds;

  const prompts: OnboardingPrompt[] = Array.isArray(input.prompts)
    ? input.prompts.map((p, pIdx) => ({
        id: p.id || `prompt_${Date.now()}_${pIdx}`,
        title: p.title,
        subtitle: p.subtitle || '',
        singleSelect: Boolean(p.singleSelect),
        required: Boolean(p.required),
        options: (p.options || []).map(
          (opt, oIdx): OnboardingPromptOption => ({
            id: opt.id || `opt_${Date.now()}_${pIdx}_${oIdx}`,
            label: opt.label,
            description: opt.description || '',
            emoji: opt.emoji || '✨',
            roleIds:
              resolveRoleRefIds(
                [...(opt.roleIds || []), ...(opt.roles || [])],
                roles,
              ) || [],
            channelIds: resolveChannelRefIds(
              [...(opt.channelIds || []), ...(opt.channels || [])],
              items,
            ),
          }),
        ),
      }))
    : baseConfig.prompts;

  return normalizeServerOnboarding({
    ...baseConfig,
    enabled: input.enabled !== undefined ? input.enabled : baseConfig.enabled,
    welcomeTitle:
      input.welcomeTitle !== undefined ? input.welcomeTitle : baseConfig.welcomeTitle,
    welcomeMessage:
      input.welcomeMessage !== undefined
        ? input.welcomeMessage
        : baseConfig.welcomeMessage,
    defaultChannelIds,
    prompts,
  });
}

function buildPollObject(
  input: NonNullable<DevMessageInput['poll']>,
): MessagePoll {
  const opts = (input.options || []).map((opt, idx) =>
    typeof opt === 'string'
      ? { id: `opt_${idx + 1}`, text: opt.trim().slice(0, 80) }
      : {
          id: opt.id || `opt_${idx + 1}`,
          text: opt.text.trim().slice(0, 80),
          ...(opt.emoji ? { emoji: opt.emoji.slice(0, 12) } : {}),
        },
  );
  const closesAt =
    input.closesAt !== undefined
      ? input.closesAt
      : typeof input.durationHours === 'number' && input.durationHours > 0
        ? Date.now() + input.durationHours * 3_600_000
        : null;
  return {
    question: input.question.trim().slice(0, 200),
    options: opts,
    allowMultiple: Boolean(input.allowMultiple),
    closesAt,
    closed: false,
  };
}

export function createTalkyDevConsoleApi(ctx: DevConsoleRuntimeContext) {
  function requireUser(): UserProfile {
    const user = ctx.getUser();
    if (!user) {
      throw new Error(
        'Sign in to a Talky account before calling window.talky APIs.',
      );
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
      if (isLegacyUnownedTalkyHq(id, entry)) continue;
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
          const val = freshSnap.val() as Partial<ServerProfile>;
          if (!isLegacyUnownedTalkyHq(active.id, val)) {
            return normalizeServerProfile({ ...val, id: active.id }, active.id);
          }
        }
        return active;
      }
      throw new Error('No active server selected. Pass a serverId or server name.');
    }

    const directSnap = await dbGet(dbRef(`servers/${idOrName}`));
    if (directSnap.exists()) {
      const val = directSnap.val() as Partial<ServerProfile>;
      if (!isLegacyUnownedTalkyHq(idOrName, val)) {
        return normalizeServerProfile({ ...val, id: idOrName }, idOrName);
      }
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
          (raw.displayName || '').trim().toLowerCase() === targetLower ||
          (raw.email || '').trim().toLowerCase() === targetLower
        ) {
          return normalizeUserProfile({ ...raw, id: uid });
        }
      }
    }
    throw new Error(`User "${idOrUsername}" not found.`);
  }

  async function resolveOwnedBot(
    botIdOrName: string,
    owner: UserProfile,
  ): Promise<UserProfile> {
    const bot = await resolveUser(botIdOrName);
    if (!bot.isBot) {
      throw new Error(`"${botIdOrName}" is not a bot account.`);
    }
    if (bot.botOwnerId !== owner.id) {
      throw new Error('You can only control or message as your own bots.');
    }
    return bot;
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

  function findDividerInServer(
    server: ServerProfile,
    dividerIdOrName: string,
  ): ServerDividerItem {
    const clean = dividerIdOrName.trim().toLowerCase();
    const dividers = server.items.filter(
      (it): it is ServerDividerItem => it.type === 'divider',
    );
    const match =
      dividers.find((d) => d.id === dividerIdOrName) ||
      dividers.find((d) => d.label.trim().toLowerCase() === clean);
    if (!match) {
      throw new Error(
        `Divider "${dividerIdOrName}" not found in "${server.name}".`,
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
    version: '3.2.0',

    catalogs: {
      fonts: SERVER_FONTS,
      themePresets: SERVER_THEME_PRESETS,
      textStylePresets: TEXT_STYLE_PRESETS,
      dividerStyles: ALL_DIVIDER_STYLES,
      dividerIcons: ALL_DIVIDER_ICONS,
      channelKinds: ALL_CHANNEL_KINDS,
      channelIcons: ALL_CHANNEL_ICONS,
      channelBorders: ALL_CHANNEL_BORDERS,
      channelRowStyles: ALL_CHANNEL_ROW_STYLES,
      backgroundEffects: ALL_BACKGROUND_EFFECTS,
      railStyles: ALL_RAIL_STYLES,
      bannerHeights: ALL_BANNER_HEIGHTS,
      roleIcons: ROLE_ICONS,
      rolePermissions: ROLE_PERMISSION_ITEMS,
      guildIconPresets: DISCORD_GUILD_ICON_PRESETS,
      onboardingPresets: ['community', 'gaming', 'creator'] as OnboardingPresetId[],
      defaultTheme: DEFAULT_SERVER_THEME,
      defaultTextStyle: DEFAULT_SERVER_TEXT_STYLE,
    },

    help() {
      const doc = `
Talky v3 Developer Console API (window.talky / window.TalkyDev) v3.2.0
======================================================================
Catalogs (Inspect every font, style, divider, icon, preset, permission):
  talky.listFonts()                                All 12 fonts (sans, outfit, orbitron, silkscreen, cinzel, ...)
  talky.listThemePresets()                         All server theme presets
  talky.listTextStylePresets()                     All text gradient/glow presets
  talky.listDividerStyles()                        All 11 divider styles, icons, alignments, spacing
  talky.listChannelStyles()                        All channel kinds, icons, borders, row styles, bg effects
  talky.listRoleIcons() / talky.listRolePermissions()
  talky.listGuildTagBadges()                       All built-in guild crest/badge icons
  talky.catalogs                                   Direct access to every catalog object

Account & Discovery:
  talky.me()                                       Current signed-in user
  await talky.updateMyProfile(patch)               Update displayName, aboutMe, status, nameStyle, etc.
  await talky.users()                              List all registered accounts
  await talky.servers()                            List all active servers
  talky.activeServer()                             Currently selected server
  talky.selectServer(idOrName)
  await talky.getServer(idOrName?)
  await talky.exportServer(idOrName?)              Export full reusable blueprint JSON
  await talky.cloneServer(sourceIdOrName, newName) Duplicate an existing server under a unique name

Full Server Creation, Styling & Automation:
  await talky.createServer(blueprint)              Supports themePreset, textStylePreset, theme, nameStyle,
                                                   roles, categories/channels/items, onboarding, bots, seedMessages
                                                   (Names must be unique; "Talky HQ" auto-joins all users offline)
  await talky.applyBlueprint(idOrName, blueprint)
  await talky.updateServer(idOrName, patch)
  await talky.applyThemePreset(idOrName, presetName)
  await talky.applyTextStylePreset(idOrName, presetName)
  await talky.setTheme(idOrName, themePatch)
  await talky.setNameStyle(idOrName, stylePatch)
  await talky.setGuildTag(idOrName, { enabled, tag, iconUrl? })
  await talky.setAutoMod(idOrName, autoModPatch)
  await talky.deleteServer(idOrName)

Channels & Dividers (Every style & font):
  await talky.listItems(idOrName?) / listChannels(idOrName?) / listDividers(idOrName?)
  await talky.createDivider(idOrName, { label, dividerStyle, align, font, fillMode, colorStart, colorEnd,
    gradientAngle, animated, lineColor, lineThickness, lineOpacity, glowEnabled, glowColor,
    glowIntensity, uppercase, letterSpacing, spacingTop, icon, showCount }, insertAt?)
  await talky.styleDivider(idOrName, dividerIdOrName, stylePatch)
  await talky.styleAllDividers(idOrName, stylePatch)
  await talky.createChannel(idOrName, { name, kind, topic, font, color, fillMode, colorMid, colorEnd,
    gradientAngle, animated, glowEnabled, glowColor, glowIntensity, iconStyle, iconColor, prefixSymbol,
    badgeText, badgeColor, rowBgColor, rowBgOpacity, borderStyle, borderColor, letterSpacing,
    textTransform, italic, locked, isPrivate, allowedRoles, deniedRoles, slowmodeSeconds, welcomeMessage }, insertAt?)
  await talky.styleChannel(idOrName, channelIdOrName, stylePatch)
  await talky.styleAllChannels(idOrName, stylePatch)
  await talky.updateItem(idOrName, itemIdOrName, patch)
  await talky.deleteItem(idOrName, itemIdOrName)
  await talky.setItems(idOrName, items[]) / reorderItems(idOrName, ids[]) / clearItems(idOrName)

Onboarding:
  await talky.getOnboarding(idOrName?)
  await talky.setOnboarding(idOrName, { enabled, welcomeTitle, welcomeMessage, defaultChannels, prompts })
  await talky.applyOnboardingPreset(idOrName, "community" | "gaming" | "creator")
  await talky.enableOnboarding(idOrName, enabled)
  await talky.setOnboardingWelcome(idOrName, { welcomeTitle, welcomeMessage, defaultChannels? })
  await talky.addOnboardingPrompt(idOrName, { title, subtitle?, singleSelect?, required?, options })
  await talky.updateOnboardingPrompt(idOrName, promptIdOrTitle, patch)
  await talky.deleteOnboardingPrompt(idOrName, promptIdOrTitle)
  await talky.clearOnboarding(idOrName)

Roles, Members & Moderation:
  await talky.listRoles(idOrName?) / createRole / updateRole / styleRole / deleteRole / setRoles
  await talky.assignRole / removeRole / setMemberRoles
  await talky.listMembers / findMember / addMember / joinAllUsers / kickMember / timeoutMember

Bots (Secured: invite allowed ONLY on servers you own or have Administrator in):
  await talky.listBots()
  await talky.createBot(idOrNameOrIds | null, { displayName, bio?, avatarUrl?, bannerUrl?, bannerColor? })
  await talky.updateBot(botIdOrName, { displayName?, bio?, avatarUrl?, bannerUrl?, bannerColor? })
  await talky.inviteBot(botIdOrName, serverIdOrName)
  await talky.removeBot(botIdOrName, serverIdOrName)
  await talky.deleteBot(botIdOrName)
  await talky.sendBotMessage(idOrName, channelIdOrName, botIdOrName, contentOrOptions)

Messages & Polls (Text, Replies, Attachments, Polls, Reactions, Pins, Edits, Batch):
  await talky.listMessages(idOrName, channelIdOrName, limit?)
  await talky.sendMessage(idOrName, channelIdOrName, contentOrOptions)
  await talky.sendMessagesBatch(idOrName, channelIdOrName, messagesArray)
  await talky.sendPoll(idOrName, channelIdOrName, { question, options, allowMultiple?, durationHours?, pin?, asBot? })
  await talky.editMessage(idOrName, channelIdOrName, messageId, newContent)
  await talky.pinMessage(idOrName, channelIdOrName, messageId, pinned?)
  await talky.reactMessage(idOrName, channelIdOrName, messageId, emoji)
  await talky.votePoll(idOrName, channelIdOrName, messageId, optionIdOrIndex)
  await talky.closePoll(idOrName, channelIdOrName, messageId)
  await talky.deleteMessage(idOrName, channelIdOrName, messageId)
  await talky.clearMessages(idOrName, channelIdOrName?)

Emojis & Logs:
  await talky.listEmojis(idOrName?) / addEmoji(idOrName, { name, url, animated? }) / removeEmoji(idOrName, ref)
  await talky.listAdminLogs(limit?)
`;
      console.info(doc);
      return doc;
    },

    listFonts() {
      return SERVER_FONTS.map((f) => ({ ...f }));
    },

    listThemePresets() {
      return SERVER_THEME_PRESETS.map((p) => ({
        name: p.name,
        description: p.description,
        theme: { ...p.theme },
        nameStyle: p.nameStyle ? { ...p.nameStyle } : undefined,
      }));
    },

    listTextStylePresets() {
      return TEXT_STYLE_PRESETS.map((p) => ({
        name: p.name,
        style: { ...p.style },
      }));
    },

    listDividerStyles() {
      return {
        styles: [...ALL_DIVIDER_STYLES],
        icons: [...ALL_DIVIDER_ICONS],
        alignments: ['left', 'center', 'right'] as const,
        spacingTop: ['compact', 'normal', 'spacious'] as const,
        fillModes: ['solid', 'gradient'] as const,
        fonts: SERVER_FONTS.map((f) => f.id),
      };
    },

    listChannelStyles() {
      return {
        kinds: [...ALL_CHANNEL_KINDS],
        rowStyles: [...ALL_CHANNEL_ROW_STYLES],
        icons: [...ALL_CHANNEL_ICONS],
        borders: [...ALL_CHANNEL_BORDERS],
        backgroundEffects: [...ALL_BACKGROUND_EFFECTS],
        railStyles: [...ALL_RAIL_STYLES],
        bannerHeights: [...ALL_BANNER_HEIGHTS],
        fonts: SERVER_FONTS.map((f) => f.id),
      };
    },

    listRoleIcons() {
      return ROLE_ICONS.map((r) => ({ ...r }));
    },

    listRolePermissions() {
      return ROLE_PERMISSION_ITEMS.map((p) => ({ ...p }));
    },

    listGuildTagBadges() {
      return DISCORD_GUILD_ICON_PRESETS.map((g) => ({ ...g }));
    },

    me(): UserProfile | null {
      return ctx.getUser();
    },

    async updateMyProfile(
      patch: Partial<
        Pick<
          UserProfile,
          | 'displayName'
          | 'aboutMe'
          | 'pronouns'
          | 'status'
          | 'customStatusText'
          | 'customStatusEmoji'
          | 'avatarColor'
          | 'avatarUrl'
          | 'bannerColor'
          | 'bannerUrl'
          | 'profileBgUrl'
          | 'profileBgOpacity'
          | 'profileTheme'
          | 'nameStyle'
          | 'profileEffectId'
          | 'avatarDecorationId'
          | 'profileFrameId'
          | 'nameplateId'
          | 'petId'
          | 'profileAnimationId'
          | 'profileCloseAnimationId'
          | 'equippedGuildTagServerId'
          | 'profileLinks'
          | 'profileWidgets'
          | 'privacy'
        >
      >,
    ): Promise<UserProfile> {
      const user = requireUser();
      const next = normalizeUserProfile({ ...user, ...patch });
      const res = await updateUserProfile(user, next);
      if (!res.ok || !res.user) {
        throw new Error(res.error || 'Failed to update profile.');
      }
      return res.user;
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
          letterSpacing: r.letterSpacing,
          textTransform: r.textTransform,
          italic: r.italic,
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
                gradientAngle: it.gradientAngle,
                animated: it.animated,
                lineColor: it.lineColor,
                lineThickness: it.lineThickness,
                lineOpacity: it.lineOpacity,
                glowEnabled: it.glowEnabled,
                glowColor: it.glowColor,
                glowIntensity: it.glowIntensity,
                uppercase: it.uppercase,
                letterSpacing: it.letterSpacing,
                spacingTop: it.spacingTop,
                icon: it.icon,
                showCount: it.showCount,
              }
            : {
                type: 'channel',
                id: it.id,
                name: it.name,
                kind: it.kind,
                topic: it.topic,
                emojiUrl: it.emojiUrl,
                font: it.font,
                color: it.color,
                fillMode: it.fillMode,
                colorMid: it.colorMid,
                colorEnd: it.colorEnd,
                gradientAngle: it.gradientAngle,
                animated: it.animated,
                glowEnabled: it.glowEnabled,
                glowColor: it.glowColor,
                glowIntensity: it.glowIntensity,
                iconStyle: it.iconStyle,
                iconColor: it.iconColor,
                prefixSymbol: it.prefixSymbol,
                badgeText: it.badgeText,
                badgeColor: it.badgeColor,
                rowBgColor: it.rowBgColor,
                rowBgOpacity: it.rowBgOpacity,
                borderStyle: it.borderStyle,
                borderColor: it.borderColor,
                letterSpacing: it.letterSpacing,
                textTransform: it.textTransform,
                italic: it.italic,
                locked: it.locked,
                isPrivate: it.isPrivate,
                allowedRoleIds: it.allowedRoleIds,
                allowedUserIds: it.allowedUserIds,
                deniedRoleIds: it.deniedRoleIds,
                slowmodeSeconds: it.slowmodeSeconds,
                welcomeMessage: it.welcomeMessage,
              },
        ),
      };
    },

    async cloneServer(
      sourceIdOrName: string,
      newName: string,
      overrides?: Partial<DevServerBlueprint>,
    ): Promise<ServerProfile> {
      const exported = await api.exportServer(sourceIdOrName);
      return api.createServer({
        ...exported,
        ...(overrides || {}),
        name: newName,
      });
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

      let resolvedTheme = blueprint.theme ? { ...blueprint.theme } : undefined;
      let resolvedNameStyle = blueprint.nameStyle
        ? { ...blueprint.nameStyle }
        : undefined;

      if (blueprint.themePreset) {
        const preset = SERVER_THEME_PRESETS.find(
          (p) => p.name.toLowerCase() === blueprint.themePreset!.trim().toLowerCase(),
        );
        if (!preset) {
          throw new Error(`Theme preset "${blueprint.themePreset}" not found.`);
        }
        resolvedTheme = { ...preset.theme, ...(resolvedTheme || {}) };
        if (preset.nameStyle) {
          resolvedNameStyle = { ...preset.nameStyle, ...(resolvedNameStyle || {}) };
        }
      }

      if (blueprint.textStylePreset) {
        const stylePreset = TEXT_STYLE_PRESETS.find(
          (p) =>
            p.name.toLowerCase() === blueprint.textStylePreset!.trim().toLowerCase(),
        );
        if (!stylePreset) {
          throw new Error(
            `Text style preset "${blueprint.textStylePreset}" not found.`,
          );
        }
        resolvedNameStyle = { ...stylePreset.style, ...(resolvedNameStyle || {}) };
      }

      const resolvedOnboarding = blueprint.onboarding
        ? compileOnboardingConfig(
            blueprint.onboarding,
            blueprint.name,
            compiledItems || [],
            roles,
          )
        : undefined;

      const res = await createPersonalServer(user, {
        name: blueprint.name,
        description: blueprint.description,
        isPrivate: blueprint.isPrivate,
        iconUrl: blueprint.iconUrl,
        bannerUrl: blueprint.bannerUrl,
        nameStyle: resolvedNameStyle,
        theme: resolvedTheme,
        guildTag: blueprint.guildTag,
        autoMod: blueprint.autoMod,
        onboarding: resolvedOnboarding,
        customEmojis,
        roles,
        items: compiledItems,
        autoJoinAllUsers:
          blueprint.autoJoinAllUsers ?? isTalkyHqName(blueprint.name),
        memberIds: blueprint.memberIds,
      });

      if (!res.ok || !res.server) {
        throw new Error(res.error || 'Failed to create server.');
      }

      const created = res.server;
      const createdBotsByName = new Map<string, UserProfile>();

      if (Array.isArray(blueprint.bots) && blueprint.bots.length > 0) {
        for (const botSpec of blueprint.bots) {
          const botRes = await createBotAccount({
            owner: user,
            displayName: botSpec.displayName,
            bio: botSpec.bio || '',
            avatarUrl: botSpec.avatarUrl ?? null,
            bannerUrl: botSpec.bannerUrl ?? null,
            bannerColor: botSpec.bannerColor,
            inviteServerIds: [created.id],
          });
          if (botRes.ok && botRes.bot) {
            createdBotsByName.set(
              botSpec.displayName.trim().toLowerCase(),
              botRes.bot,
            );
            createdBotsByName.set(botRes.bot.id, botRes.bot);
          }
        }
      }

      if (
        Array.isArray(blueprint.seedMessages) &&
        blueprint.seedMessages.length > 0
      ) {
        for (const seed of blueprint.seedMessages) {
          const ch = findChannelInServer(created, seed.channel);
          let author: UserProfile = user;
          if (seed.asBot) {
            author =
              createdBotsByName.get(seed.asBot.trim().toLowerCase()) ||
              (await resolveOwnedBot(seed.asBot, user));
          }
          const text = (seed.content ?? seed.text ?? '').trim();
          const poll = seed.poll ? buildPollObject(seed.poll) : undefined;
          const sent = await sendChannelMessage(
            created.id,
            ch.id,
            author,
            text,
            null,
            {
              attachments: seed.attachments,
              mentions: seed.mentions,
              poll,
            },
          );
          if (sent.ok && sent.messageId && seed.pin) {
            await dbUpdate(
              dbRef(`messages/${created.id}/${ch.id}/${sent.messageId}`),
              {
                pinned: true,
                pinnedAt: Date.now(),
                pinnedBy: user.displayName || user.username,
              },
            );
          }
        }
      }

      if (blueprint.selectAfterCreate !== false) {
        ctx.onServerCreated(created);
      }
      return resolveServer(created.id);
    },

    async applyBlueprint(
      idOrName: string,
      blueprint: Partial<DevServerBlueprint>,
    ): Promise<ServerProfile> {
      const user = requireUser();
      let srv = await resolveServer(idOrName);

      let nextTheme = blueprint.theme ? { ...srv.theme, ...blueprint.theme } : srv.theme;
      let nextNameStyle = blueprint.nameStyle
        ? { ...srv.nameStyle, ...blueprint.nameStyle }
        : srv.nameStyle;

      if (blueprint.themePreset) {
        const preset = SERVER_THEME_PRESETS.find(
          (p) => p.name.toLowerCase() === blueprint.themePreset!.trim().toLowerCase(),
        );
        if (!preset) {
          throw new Error(`Theme preset "${blueprint.themePreset}" not found.`);
        }
        nextTheme = { ...nextTheme, ...preset.theme };
        if (preset.nameStyle) {
          nextNameStyle = { ...nextNameStyle, ...preset.nameStyle };
        }
      }

      if (blueprint.textStylePreset) {
        const stylePreset = TEXT_STYLE_PRESETS.find(
          (p) =>
            p.name.toLowerCase() === blueprint.textStylePreset!.trim().toLowerCase(),
        );
        if (!stylePreset) {
          throw new Error(
            `Text style preset "${blueprint.textStylePreset}" not found.`,
          );
        }
        nextNameStyle = { ...nextNameStyle, ...stylePreset.style };
      }

      if (
        blueprint.name !== undefined ||
        blueprint.description !== undefined ||
        blueprint.isPrivate !== undefined ||
        blueprint.iconUrl !== undefined ||
        blueprint.bannerUrl !== undefined ||
        blueprint.theme !== undefined ||
        blueprint.themePreset !== undefined ||
        blueprint.nameStyle !== undefined ||
        blueprint.textStylePreset !== undefined ||
        blueprint.guildTag !== undefined ||
        blueprint.autoMod !== undefined
      ) {
        const updatedRes = await updateServerSettings(user, {
          ...srv,
          ...(blueprint.name !== undefined ? { name: blueprint.name } : {}),
          ...(blueprint.description !== undefined
            ? { description: blueprint.description }
            : {}),
          ...(blueprint.isPrivate !== undefined
            ? { isPrivate: blueprint.isPrivate }
            : {}),
          ...(blueprint.iconUrl !== undefined ? { iconUrl: blueprint.iconUrl } : {}),
          ...(blueprint.bannerUrl !== undefined
            ? { bannerUrl: blueprint.bannerUrl }
            : {}),
          theme: nextTheme,
          nameStyle: nextNameStyle,
          ...(blueprint.guildTag !== undefined
            ? { guildTag: blueprint.guildTag }
            : {}),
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
        const compiledOnb = compileOnboardingConfig(
          blueprint.onboarding,
          srv.name,
          srv.items,
          srv.roles,
          srv.onboarding,
        );
        const onbRes = await saveServerOnboarding(user, srv, compiledOnb);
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
        autoMod: patch.autoMod
          ? { ...srv.autoMod, ...patch.autoMod }
          : srv.autoMod,
      });
      if (!res.ok || !res.server) {
        throw new Error(res.error || 'Failed to update server.');
      }
      return res.server;
    },

    async applyThemePreset(
      idOrName: string,
      presetName: string,
    ): Promise<ServerProfile> {
      const preset = SERVER_THEME_PRESETS.find(
        (p) => p.name.trim().toLowerCase() === presetName.trim().toLowerCase(),
      );
      if (!preset) {
        throw new Error(
          `Theme preset "${presetName}" not found. Available: ${SERVER_THEME_PRESETS.map((p) => p.name).join(', ')}`,
        );
      }
      return api.updateServer(idOrName, {
        theme: preset.theme as ServerThemeConfig,
        ...(preset.nameStyle
          ? { nameStyle: preset.nameStyle as ServerTextStyle }
          : {}),
      });
    },

    async applyTextStylePreset(
      idOrName: string,
      presetName: string,
    ): Promise<ServerProfile> {
      const preset = TEXT_STYLE_PRESETS.find(
        (p) => p.name.trim().toLowerCase() === presetName.trim().toLowerCase(),
      );
      if (!preset) {
        throw new Error(
          `Text style preset "${presetName}" not found. Available: ${TEXT_STYLE_PRESETS.map((p) => p.name).join(', ')}`,
        );
      }
      return api.setNameStyle(idOrName, preset.style);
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
      return api.updateServer(idOrName, {
        autoMod: autoModPatch as ServerAutoModConfig,
      });
    },

    async deleteServer(idOrName: string): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await deletePersonalServer(user, srv);
      if (!res.ok) throw new Error(res.error || 'Failed to delete server.');
      return { ok: true };
    },

    // =========================================================================
    // ONBOARDING APIs
    // =========================================================================
    async getOnboarding(idOrName?: string): Promise<ServerOnboardingConfig> {
      const srv = await resolveServer(idOrName);
      return srv.onboarding;
    },

    async setOnboarding(
      idOrName: string,
      onboardingInput: DevOnboardingInput,
    ): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const compiled = compileOnboardingConfig(
        onboardingInput,
        srv.name,
        srv.items,
        srv.roles,
        srv.onboarding,
      );
      const res = await saveServerOnboarding(user, srv, compiled);
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to update onboarding.');
      }
      return res.onboarding;
    },

    async applyOnboardingPreset(
      idOrName: string,
      preset: OnboardingPresetId,
    ): Promise<ServerOnboardingConfig> {
      return api.setOnboarding(idOrName, { preset, enabled: true });
    },

    async enableOnboarding(
      idOrName: string,
      enabled = true,
    ): Promise<ServerOnboardingConfig> {
      return api.setOnboarding(idOrName, { enabled });
    },

    async setOnboardingWelcome(
      idOrName: string,
      welcome: {
        welcomeTitle?: string;
        welcomeMessage?: string;
        defaultChannels?: string[];
        defaultChannelIds?: string[];
      },
    ): Promise<ServerOnboardingConfig> {
      return api.setOnboarding(idOrName, welcome);
    },

    async addOnboardingPrompt(
      idOrName: string,
      promptInput: DevOnboardingPromptInput,
      position?: number,
    ): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const compiledNew = compileOnboardingConfig(
        { prompts: [promptInput] },
        srv.name,
        srv.items,
        srv.roles,
        srv.onboarding,
      ).prompts[0];
      const nextPrompts = [...(srv.onboarding.prompts || [])];
      const idx =
        typeof position === 'number'
          ? Math.max(0, Math.min(nextPrompts.length, position))
          : nextPrompts.length;
      nextPrompts.splice(idx, 0, compiledNew);
      const res = await saveServerOnboarding(user, srv, {
        ...srv.onboarding,
        enabled: true,
        prompts: nextPrompts,
      });
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to add onboarding prompt.');
      }
      return res.onboarding;
    },

    async updateOnboardingPrompt(
      idOrName: string,
      promptIdOrTitle: string,
      patch: Partial<DevOnboardingPromptInput>,
    ): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = promptIdOrTitle.trim().toLowerCase();
      const idx = srv.onboarding.prompts.findIndex(
        (p) => p.id === promptIdOrTitle || p.title.trim().toLowerCase() === clean,
      );
      if (idx < 0) {
        throw new Error(`Onboarding prompt "${promptIdOrTitle}" not found.`);
      }
      const existing = srv.onboarding.prompts[idx];
      const mergedInput: DevOnboardingPromptInput = {
        id: existing.id,
        title: patch.title ?? existing.title,
        subtitle: patch.subtitle ?? existing.subtitle,
        singleSelect: patch.singleSelect ?? existing.singleSelect,
        required: patch.required ?? existing.required,
        options: patch.options ?? existing.options,
      };
      const compiledPrompt = compileOnboardingConfig(
        { prompts: [mergedInput] },
        srv.name,
        srv.items,
        srv.roles,
        srv.onboarding,
      ).prompts[0];
      const nextPrompts = [...srv.onboarding.prompts];
      nextPrompts[idx] = compiledPrompt;
      const res = await saveServerOnboarding(user, srv, {
        ...srv.onboarding,
        prompts: nextPrompts,
      });
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to update onboarding prompt.');
      }
      return res.onboarding;
    },

    async deleteOnboardingPrompt(
      idOrName: string,
      promptIdOrTitle: string,
    ): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = promptIdOrTitle.trim().toLowerCase();
      const nextPrompts = srv.onboarding.prompts.filter(
        (p) => p.id !== promptIdOrTitle && p.title.trim().toLowerCase() !== clean,
      );
      const res = await saveServerOnboarding(user, srv, {
        ...srv.onboarding,
        prompts: nextPrompts,
      });
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to delete onboarding prompt.');
      }
      return res.onboarding;
    },

    async clearOnboarding(idOrName: string): Promise<ServerOnboardingConfig> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await saveServerOnboarding(user, srv, {
        ...DEFAULT_SERVER_ONBOARDING,
        defaultChannelIds: [],
        prompts: [],
      });
      if (!res.ok || !res.onboarding) {
        throw new Error(res.error || 'Failed to reset onboarding.');
      }
      return res.onboarding;
    },

    // =========================================================================
    // CHANNELS & DIVIDERS APIs (Every font, border, icon, divider style)
    // =========================================================================
    async listItems(idOrName?: string): Promise<ServerSidebarItem[]> {
      const srv = await resolveServer(idOrName);
      return srv.items;
    },

    async listChannels(idOrName?: string): Promise<ServerChannelItem[]> {
      const srv = await resolveServer(idOrName);
      return srv.items.filter(
        (it): it is ServerChannelItem => it.type === 'channel',
      );
    },

    async listDividers(idOrName?: string): Promise<ServerDividerItem[]> {
      const srv = await resolveServer(idOrName);
      return srv.items.filter(
        (it): it is ServerDividerItem => it.type === 'divider',
      );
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

    async styleDivider(
      idOrName: string,
      dividerIdOrName: string,
      stylePatch: Partial<DevDividerInput>,
    ): Promise<ServerDividerItem> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const target = findDividerInServer(srv, dividerIdOrName);
      const next = srv.items.map((it, idx) =>
        it.id === target.id && it.type === 'divider'
          ? buildDividerObject(idx, {
              ...it,
              ...stylePatch,
              id: it.id,
              label: stylePatch.label ?? it.label,
            })
          : it,
      );
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to style divider.');
      }
      return res.items.find(
        (it): it is ServerDividerItem => it.id === target.id && it.type === 'divider',
      )!;
    },

    async styleAllDividers(
      idOrName: string,
      stylePatch: Partial<Omit<DevDividerInput, 'id' | 'label'>>,
    ): Promise<ServerDividerItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next = srv.items.map((it, idx) =>
        it.type === 'divider'
          ? buildDividerObject(idx, {
              ...it,
              ...stylePatch,
              id: it.id,
              label: it.label,
            })
          : it,
      );
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to style dividers.');
      }
      return res.items.filter(
        (it): it is ServerDividerItem => it.type === 'divider',
      );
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
          (it) =>
            it.type === 'divider' && it.label.trim().toLowerCase() === catLower,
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

    async styleChannel(
      idOrName: string,
      channelIdOrName: string,
      stylePatch: Partial<DevChannelInput>,
    ): Promise<ServerChannelItem> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const target = findChannelInServer(srv, channelIdOrName);
      const next = srv.items.map((it, idx) =>
        it.id === target.id && it.type === 'channel'
          ? buildChannelObject(
              idx,
              {
                ...it,
                ...stylePatch,
                id: it.id,
                name: stylePatch.name ?? it.name,
              },
              srv.roles,
            )
          : it,
      );
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to style channel.');
      }
      return res.items.find(
        (it): it is ServerChannelItem => it.id === target.id && it.type === 'channel',
      )!;
    },

    async styleAllChannels(
      idOrName: string,
      stylePatch: Partial<Omit<DevChannelInput, 'id' | 'name'>>,
    ): Promise<ServerChannelItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next = srv.items.map((it, idx) =>
        it.type === 'channel'
          ? buildChannelObject(
              idx,
              {
                ...it,
                ...stylePatch,
                id: it.id,
                name: it.name,
              },
              srv.roles,
            )
          : it,
      );
      const res = await saveServerItems(user, srv, next);
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to style channels.');
      }
      return res.items.filter(
        (it): it is ServerChannelItem => it.type === 'channel',
      );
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
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to update item.');
      }
      return res.items[idx];
    },

    async deleteItem(
      idOrName: string,
      itemIdOrName: string,
    ): Promise<ServerSidebarItem[]> {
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
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to delete item.');
      }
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
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to set items.');
      }
      return res.items;
    },

    async reorderItems(
      idOrName: string,
      orderedItemIds: string[],
    ): Promise<ServerSidebarItem[]> {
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
      if (!res.ok || !res.items) {
        throw new Error(res.error || 'Failed to reorder items.');
      }
      return res.items;
    },

    async clearItems(idOrName: string): Promise<ServerSidebarItem[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const res = await saveServerItems(user, srv, []);
      if (!res.ok) throw new Error(res.error || 'Failed to clear items.');
      return [];
    },

    // =========================================================================
    // ROLES & PERMISSIONS APIs
    // =========================================================================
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
      if (!res.ok || !res.roles) {
        throw new Error(res.error || 'Failed to update role.');
      }
      return res.roles.find((r) => r.id === existing.id) || existing;
    },

    async styleRole(
      idOrName: string,
      roleIdOrName: string,
      stylePatch: Partial<DevRoleInput>,
    ): Promise<ServerRole> {
      return api.updateRole(idOrName, roleIdOrName, stylePatch);
    },

    async deleteRole(
      idOrName: string,
      roleIdOrName: string,
    ): Promise<ServerRole[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const existing = findRoleInServer(srv, roleIdOrName);
      const next = srv.roles.filter((r) => r.id !== existing.id);
      const res = await saveServerRoles(user, srv, next);
      if (!res.ok || !res.roles) {
        throw new Error(res.error || 'Failed to delete role.');
      }
      return res.roles;
    },

    async setRoles(
      idOrName: string,
      rolesInput: DevRoleInput[],
    ): Promise<ServerRole[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const next = rolesInput.map((r, idx) => toRoleObject(idx, r));
      const res = await saveServerRoles(user, srv, next);
      if (!res.ok || !res.roles) {
        throw new Error(res.error || 'Failed to set roles.');
      }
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

    // =========================================================================
    // MEMBERS & MODERATION APIs
    // =========================================================================
    async listMembers(idOrName?: string): Promise<UserProfile[]> {
      const srv = await resolveServer(idOrName);
      const [memSnap, usersSnap] = await Promise.all([
        dbGet(dbRef(`servers/${srv.id}/members`)),
        dbGet(dbRef('users')),
      ]);
      if (!memSnap.exists() || !usersSnap.exists()) return [];
      const memberIds = Object.keys(memSnap.val() as Record<string, unknown>);
      const usersObj = usersSnap.val() as Record<
        string,
        Partial<UserProfile> | undefined
      >;
      return memberIds
        .map((uid) =>
          usersObj[uid] ? normalizeUserProfile({ ...usersObj[uid], id: uid }) : null,
        )
        .filter((u): u is UserProfile => Boolean(u));
    },

    async findMember(
      idOrName: string | undefined,
      query: string,
    ): Promise<UserProfile[]> {
      const members = await api.listMembers(idOrName);
      const q = query.trim().toLowerCase().replace(/^@/, '');
      return members.filter(
        (m) =>
          m.id.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q) ||
          m.displayName.toLowerCase().includes(q),
      );
    },

    async addMember(
      idOrName: string,
      userIdOrUsername: string,
    ): Promise<{ ok: boolean; userId: string }> {
      const user = requireUser();
      const [srv, target] = await Promise.all([
        resolveServer(idOrName),
        resolveUser(userIdOrUsername),
      ]);
      if (target.isBot && (!canInviteBotToServer(user, srv) || target.botOwnerId !== user.id)) {
        throw new Error(
          `You can only add your own bots to servers you own ("${srv.name}" is not owned by you or you do not own this bot).`,
        );
      }
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`members/${target.id}`]: {
          userId: target.id,
          joinedAt: Date.now(),
          ...(target.isBot ? { isBot: true } : {}),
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

    async kickMember(
      idOrName: string,
      userIdOrUsername: string,
    ): Promise<{ ok: boolean }> {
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
      const res = await timeoutServerMember(
        user,
        srv,
        target,
        Math.max(0, minutes) * 60_000,
      );
      if (!res.ok) throw new Error(res.error || 'Failed to timeout member.');
      return { ok: true, expiresAt: res.expiresAt ?? null };
    },

    // =========================================================================
    // CUSTOM EMOJIS APIs
    // =========================================================================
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
      if (!res.ok || !res.customEmojis) {
        throw new Error(res.error || 'Failed to add emoji.');
      }
      return res.customEmojis;
    },

    async removeEmoji(
      idOrName: string,
      emojiIdOrName: string,
    ): Promise<ServerCustomEmoji[]> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const clean = emojiIdOrName.trim().replace(/^:|:$/g, '').toLowerCase();
      const next = (srv.customEmojis || []).filter(
        (e) => e.id !== emojiIdOrName && e.name.trim().toLowerCase() !== clean,
      );
      const res = await saveServerCustomEmojis(user, srv, next);
      if (!res.ok || !res.customEmojis) {
        throw new Error(res.error || 'Failed to remove emoji.');
      }
      return res.customEmojis;
    },

    // =========================================================================
    // BOTS APIs (Owner / Administrator Restricted for Invites)
    // =========================================================================
    async listBots(): Promise<UserProfile[]> {
      const user = requireUser();
      const snap = await dbGet(dbRef('users'));
      if (!snap.exists()) return [];
      const map = snap.val() as Record<string, Partial<UserProfile> | undefined>;
      return Object.entries(map)
        .filter(([, v]) => Boolean(v && v.isBot && v.botOwnerId === user.id))
        .map(([id, v]) => normalizeUserProfile({ ...v, id }));
    },

    async createBot(
      idOrNameOrIds: string | string[] | null,
      params: {
        displayName: string;
        bio?: string;
        avatarUrl?: string | null;
        bannerUrl?: string | null;
        bannerColor?: string;
      },
    ): Promise<UserProfile> {
      const user = requireUser();
      const targets = Array.isArray(idOrNameOrIds)
        ? idOrNameOrIds
        : idOrNameOrIds
          ? [idOrNameOrIds]
          : [];
      const resolvedIds: string[] = [];
      for (const ref of targets) {
        const srv = await resolveServer(ref);
        if (!canInviteBotToServer(user, srv)) {
          throw new Error(
            `You can only add bots to servers you own ("${srv.name}" is not owned by you).`,
          );
        }
        resolvedIds.push(srv.id);
      }
      const res = await createBotAccount({
        owner: user,
        displayName: params.displayName,
        bio: params.bio || '',
        avatarUrl: params.avatarUrl ?? null,
        bannerUrl: params.bannerUrl ?? null,
        bannerColor: params.bannerColor,
        inviteServerIds: resolvedIds,
      });
      if (!res.ok || !res.bot) throw new Error(res.error || 'Failed to create bot.');
      return res.bot;
    },

    async updateBot(
      botIdOrName: string,
      patch: {
        displayName?: string;
        bio?: string;
        avatarUrl?: string | null;
        bannerUrl?: string | null;
        bannerColor?: string;
      },
    ): Promise<UserProfile> {
      const user = requireUser();
      const bot = await resolveOwnedBot(botIdOrName, user);
      const res = await updateBotAccount({
        owner: user,
        bot,
        displayName: patch.displayName ?? bot.displayName,
        bio: patch.bio ?? bot.aboutMe,
        avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : bot.avatarUrl,
        bannerUrl: patch.bannerUrl !== undefined ? patch.bannerUrl : bot.bannerUrl,
        bannerColor: patch.bannerColor ?? bot.bannerColor,
      });
      if (!res.ok || !res.bot) throw new Error(res.error || 'Failed to update bot.');
      return res.bot;
    },

    async inviteBot(
      botIdOrName: string,
      serverIdOrName?: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const [bot, srv] = await Promise.all([
        resolveOwnedBot(botIdOrName, user),
        resolveServer(serverIdOrName),
      ]);
      const res = await inviteBotToServer({ owner: user, bot, serverId: srv.id });
      if (!res.ok) throw new Error(res.error || 'Failed to invite bot.');
      return { ok: true };
    },

    async removeBot(
      botIdOrName: string,
      serverIdOrName?: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const [bot, srv] = await Promise.all([
        resolveUser(botIdOrName),
        resolveServer(serverIdOrName),
      ]);
      const res = await removeBotFromServer({ owner: user, bot, serverId: srv.id });
      if (!res.ok) throw new Error(res.error || 'Failed to remove bot.');
      return { ok: true };
    },

    async deleteBot(botIdOrName: string): Promise<{ ok: boolean }> {
      const user = requireUser();
      const [bot, servers] = await Promise.all([
        resolveOwnedBot(botIdOrName, user),
        fetchAllServersRaw(),
      ]);
      const res = await deleteBotAccount({ owner: user, bot, servers });
      if (!res.ok) throw new Error(res.error || 'Failed to delete bot.');
      return { ok: true };
    },

    async sendBotMessage(
      idOrName: string | undefined,
      channelIdOrName: string,
      botIdOrName: string,
      contentOrOptions: string | Omit<DevMessageInput, 'asBot'>,
    ): Promise<{ ok: boolean; messageId: string }> {
      const opts: DevMessageInput =
        typeof contentOrOptions === 'string'
          ? { content: contentOrOptions, asBot: botIdOrName }
          : { ...contentOrOptions, asBot: botIdOrName };
      return api.sendMessage(idOrName as string, channelIdOrName, opts);
    },

    botTemplates: BOT_CODE_TEMPLATES,

    async getBotScript(botIdOrName: string) {
      const user = requireUser();
      const bot = await resolveOwnedBot(botIdOrName, user);
      return fetchBotScript(bot.id);
    },

    async setBotCode(botIdOrName: string, code: string, enabled = true) {
      const user = requireUser();
      const bot = await resolveOwnedBot(botIdOrName, user);
      const res = await saveBotScript({ owner: user, bot, code, enabled });
      if (!res.ok) throw new Error(res.error || 'Failed to save bot code.');
      if (res.compileError) throw new Error(`Syntax error: ${res.compileError}`);
      return res.script;
    },

    async setBotEnabled(botIdOrName: string, enabled: boolean) {
      const user = requireUser();
      const bot = await resolveOwnedBot(botIdOrName, user);
      const existing = await fetchBotScript(bot.id);
      if (!existing) {
        throw new Error('Bot has no saved script yet. Call talky.setBotCode() first.');
      }
      const res = await saveBotScript({
        owner: user,
        bot,
        code: existing.code,
        enabled,
      });
      if (!res.ok) throw new Error(res.error || 'Failed to update bot status.');
      return res.script;
    },

    // =========================================================================
    // MESSAGING & POLLS APIs
    // =========================================================================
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
      contentOrOptions: string | DevMessageInput,
    ): Promise<{ ok: boolean; messageId: string }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const opts: DevMessageInput =
        typeof contentOrOptions === 'string'
          ? { content: contentOrOptions }
          : contentOrOptions;

      let author: UserProfile = user;
      if (opts.asBot) {
        const bot = await resolveOwnedBot(opts.asBot, user);
        const memSnap = await dbGet(dbRef(`servers/${srv.id}/members/${bot.id}`));
        if (!memSnap.exists()) {
          throw new Error(
            `Bot "${bot.displayName}" is not a member of "${srv.name}". Invite it first with talky.inviteBot().`,
          );
        }
        author = bot;
      }

      let replyRef: MessageReplyRef | null = null;
      if (typeof opts.replyTo === 'string' && opts.replyTo.trim()) {
        const snap = await dbGet(
          dbRef(`messages/${srv.id}/${ch.id}/${opts.replyTo.trim()}`),
        );
        if (!snap.exists()) {
          throw new Error(`Reply target message "${opts.replyTo}" not found.`);
        }
        const target = snap.val() as ChannelMessage;
        replyRef = {
          messageId: opts.replyTo.trim(),
          authorId: target.authorId,
          authorName: target.authorName || target.authorUsername || 'user',
          text: target.content || '[attachment]',
        };
      } else if (opts.replyTo && typeof opts.replyTo === 'object') {
        replyRef = opts.replyTo;
      }

      const poll = opts.poll ? buildPollObject(opts.poll) : undefined;
      const text = opts.content ?? opts.text ?? '';
      const res = await sendChannelMessage(srv.id, ch.id, author, text, replyRef, {
        attachments: opts.attachments,
        mentions: opts.mentions,
        poll,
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

    async sendMessagesBatch(
      idOrName: string,
      channelIdOrName: string,
      messages: Array<string | DevMessageInput>,
    ): Promise<string[]> {
      const ids: string[] = [];
      for (const item of messages) {
        const sent = await api.sendMessage(idOrName, channelIdOrName, item);
        ids.push(sent.messageId);
      }
      return ids;
    },

    async sendPoll(
      idOrName: string,
      channelIdOrName: string,
      pollInput: NonNullable<DevMessageInput['poll']> & {
        content?: string;
        pin?: boolean;
        asBot?: string;
      },
    ): Promise<{ ok: boolean; messageId: string }> {
      return api.sendMessage(idOrName, channelIdOrName, {
        content: pollInput.content || '',
        pin: pollInput.pin,
        asBot: pollInput.asBot,
        poll: {
          question: pollInput.question,
          options: pollInput.options,
          allowMultiple: pollInput.allowMultiple,
          durationHours: pollInput.durationHours,
          closesAt: pollInput.closesAt,
        },
      });
    },

    async editMessage(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
      newContent: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const msg = { ...(snap.val() as ChannelMessage), id: messageId };
      let actor: UserProfile = user;
      if (msg.authorId !== user.id) {
        const maybeBotSnap = await dbGet(dbRef(`users/${msg.authorId}`));
        if (maybeBotSnap.exists()) {
          const maybeBot = normalizeUserProfile({
            ...(maybeBotSnap.val() as Partial<UserProfile>),
            id: msg.authorId,
          });
          if (maybeBot.isBot && maybeBot.botOwnerId === user.id) {
            actor = maybeBot;
          }
        }
      }
      const res = await editChannelMessage(srv.id, ch.id, msg, actor, newContent);
      if (!res.ok) throw new Error(res.error || 'Failed to edit message.');
      return { ok: true };
    },

    async pinMessage(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
    ): Promise<{ ok: boolean; pinned?: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const msg = { ...(snap.val() as ChannelMessage), id: messageId };
      const res = await togglePinChannelMessage(srv.id, ch.id, msg, user, true);
      if (!res.ok) throw new Error(res.error || 'Failed to pin/unpin message.');
      return { ok: true, pinned: res.pinned };
    },

    async reactMessage(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
      emoji: string,
    ): Promise<{ ok: boolean; added?: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const msg = { ...(snap.val() as ChannelMessage), id: messageId };
      const res = await toggleMessageReaction(srv.id, ch.id, msg, user.id, emoji);
      if (!res.ok) throw new Error(res.error || 'Failed to react to message.');
      return { ok: true, added: res.added };
    },

    async votePoll(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
      optionIdOrIndex: string | number,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const msg = { ...(snap.val() as ChannelMessage), id: messageId };
      if (!msg.poll) throw new Error('Target message is not a poll.');
      const optId =
        typeof optionIdOrIndex === 'number'
          ? msg.poll.options[optionIdOrIndex]?.id
          : optionIdOrIndex;
      if (!optId) throw new Error(`Poll option "${optionIdOrIndex}" not found.`);
      const res = await voteOnPoll(srv.id, ch.id, msg, user.id, optId);
      if (!res.ok) throw new Error(res.error || 'Failed to vote on poll.');
      return { ok: true };
    },

    async closePoll(
      idOrName: string,
      channelIdOrName: string,
      messageId: string,
    ): Promise<{ ok: boolean }> {
      const user = requireUser();
      const srv = await resolveServer(idOrName);
      const ch = findChannelInServer(srv, channelIdOrName);
      const snap = await dbGet(dbRef(`messages/${srv.id}/${ch.id}/${messageId}`));
      if (!snap.exists()) throw new Error('Message not found.');
      const msg = { ...(snap.val() as ChannelMessage), id: messageId };
      const res = await closePollEarly(srv.id, ch.id, msg, user, true);
      if (!res.ok) throw new Error(res.error || 'Failed to close poll.');
      return { ok: true };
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
        { ...(snap.val() as ChannelMessage), id: messageId },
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

    async listAdminLogs(limit = 50): Promise<AdminLogEntry[]> {
      requireUser();
      const snap = await dbGet(dbRef('adminLogs'));
      if (!snap.exists()) return [];
      const map = snap.val() as Record<string, AdminLogEntry>;
      return Object.values(map)
        .filter((e) => e && typeof e === 'object' && e.action)
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, Math.max(1, limit));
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
    '%cTalky Developer Mode ON%c — Inspect shortcuts unlocked. Run %ctalky.help()%c to view every server, style, divider, onboarding, bot, and message API.',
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
