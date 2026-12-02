import {
  dbGet,
  dbOnDisconnect,
  dbOnValue,
  dbRef,
  dbRemove,
  dbServerTimestamp,
  dbSet,
  dbUpdate,
} from './rtdb';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { recordAdminLog } from './adminLogs';
import { isAdminUser } from './badges';
import { getUserGlobalHierarchyLevel } from './ranks';
import {
  DEFAULT_CROP,
  normalizeUserProfile,
  normalizeUserStatus,
  safeMediaUrl,
  type MediaCrop,
  type UserProfile,
  type UserStatus,
} from './storage';
import {
  canActOnMemberHierarchy,
  canAssignRoles,
  canAssignSpecificRole,
  canKickMembers,
  canManageAutoMod,
  canManageChannels,
  canManageOnboarding,
  canManageRoles,
  canManageServer,
  canTimeoutMembers,
  checkIsOwner,
  createDefaultRole,
  getMemberRoles,
  getUserHighestRolePosition,
  getUserServerPermissions,
  isPrivilegedStaffRole,
  normalizeMemberRoles,
  normalizeServerRoles,
  type ServerRole,
} from './roles';
import {
  DEFAULT_SERVER_ONBOARDING,
  getOnboardingManagedRoleIds,
  normalizeOnboardingProgressMap,
  normalizeServerOnboarding,
  saveLocalOnboardingProgress,
  type ServerOnboardingConfig,
  type UserOnboardingProgress,
} from './onboarding';
import {
  DEFAULT_SERVER_AUTOMOD,
  DEFAULT_SERVER_TEXT_STYLE,
  DEFAULT_SERVER_THEME,
  normalizeServerAutoMod,
  normalizeServerTextStyle,
  normalizeServerTheme,
  type ServerAutoModConfig,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
  type ServerTextStyle,
  type ServerThemeConfig,
} from './serverStyles';

import {
  MAX_SERVER_EMOJIS,
  sanitizeEmojiShortcode,
  type ServerCustomEmoji,
} from './emojis';
import {
  MAX_GUILD_TAG_LENGTH,
  normalizeGuildTag,
  resolveUserGuildTag,
  type ResolvedGuildTag,
  type ServerGuildTag,
} from './guildTags';

export {
  MAX_SERVER_EMOJIS,
  MAX_GUILD_TAG_LENGTH,
  normalizeGuildTag,
  resolveUserGuildTag,
  type ServerCustomEmoji,
  type ServerGuildTag,
  type ResolvedGuildTag,
};

export const DEFAULT_SERVER_ID = 'talky_hq';
export const DEFAULT_SERVER_OWNER_EMAIL = 'developer@gmail.com';
export const TALKY_HQ_TEMPLATE_VERSION = 5;

const TALKY_HQ_CHRISTMAS_NAME_STYLE: ServerTextStyle = {
  ...DEFAULT_SERVER_TEXT_STYLE,
  font: 'outfit',
  fillMode: 'gradient',
  colorStart: '#ffffff',
  colorMid: '#d4d4d8',
  colorEnd: '#737373',
  gradientAngle: 110,
  animated: true,
  glowEnabled: true,
  glowColor: '#ffffff',
  glowIntensity: 10,
};

const TALKY_HQ_CHRISTMAS_THEME: ServerThemeConfig = {
  ...DEFAULT_SERVER_THEME,
  accentColor: '#ffffff',
  sidebarColor: '#080808',
  chatColor: '#050505',
  memberListColor: '#080808',
  surfaceOpacity: 0.9,
  backgroundEffect: 'snowflakes',
  backgroundEffectColor: '#e5e5e5',
  backgroundPatternOpacity: 0.24,
  channelRowStyle: 'classic',
  railStyle: 'ring',
  bannerHeight: 'standard',
};

export interface ServerProfile {
  id: string;
  name: string;
  description: string;
  ownerId?: string | null;
  ownerEmail: string;
  isPrivate?: boolean;
  iconUrl: string | null;
  iconCrop: MediaCrop;
  bannerUrl: string | null;
  bannerCrop: MediaCrop;
  nameStyle: ServerTextStyle;
  theme: ServerThemeConfig;
  items: ServerSidebarItem[];
  roles: ServerRole[];
  memberRoles: Record<string, string[]>;
  memberTimeouts?: Record<string, number>;
  customEmojis?: ServerCustomEmoji[];
  guildTag?: ServerGuildTag | null;
  autoMod: ServerAutoModConfig;
  onboarding: ServerOnboardingConfig;
  onboardingProgress?: Record<string, UserOnboardingProgress>;
  templateVersion?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface PresenceRecord {
  online: boolean;
  status?: UserStatus;
  customStatusText?: string | null;
  customStatusEmoji?: string | null;
  lastSeen?: number;
}

export type EffectiveStatus = 'online' | 'idle' | 'dnd' | 'offline';

export const STATUS_SORT_RANK: Record<EffectiveStatus, number> = {
  online: 0,
  idle: 1,
  dnd: 2,
  offline: 3,
};

export function resolveMemberPresence(
  member: UserProfile,
  presenceMap: Record<string, PresenceRecord | undefined>,
  currentUserId?: string,
  options?: { friendIds?: Set<string> },
): {
  status: EffectiveStatus;
  isActive: boolean;
  customStatusText: string;
  customStatusEmoji: string | null;
} {
  if (member.isBot) {
    return {
      status: 'online',
      isActive: true,
      customStatusText: (member.customStatusText ?? '').trim() || 'Online 24/7',
      customStatusEmoji: (member.customStatusEmoji ?? null) || null,
    };
  }

  const isSelf = currentUserId === member.id;
  const statusVis = member.privacy?.whoCanSeeStatus ?? 'everyone';
  if (!isSelf) {
    if (statusVis === 'nobody') {
      return {
        status: 'offline',
        isActive: false,
        customStatusText: '',
        customStatusEmoji: null,
      };
    }
    if (statusVis === 'friends' && !options?.friendIds?.has(member.id)) {
      return {
        status: 'offline',
        isActive: false,
        customStatusText: '',
        customStatusEmoji: null,
      };
    }
  }

  const rec = presenceMap[member.id];
  const preferredStatus = normalizeUserStatus(rec?.status ?? member.status ?? 'online');
  const connected = rec ? Boolean(rec.online) : isSelf;
  const status: EffectiveStatus =
    !connected || preferredStatus === 'invisible' ? 'offline' : preferredStatus;
  const customStatusText =
    (rec?.customStatusText ?? member.customStatusText ?? '').trim();
  const customStatusEmoji =
    (rec?.customStatusEmoji ?? member.customStatusEmoji ?? null) || null;

  return {
    status,
    isActive: status !== 'offline',
    customStatusText,
    customStatusEmoji,
  };
}

export interface GlobalServerEntry {
  server: ServerProfile;
  memberIds: string[];
  memberCount: number;
  isMember: boolean;
  isOwner: boolean;
}

export function createDefaultChannelItem(
  order = 0,
  overrides?: Partial<ServerChannelItem>,
): ServerChannelItem {
  const kind =
    overrides?.kind === 'announcement'
      ? 'announcement'
      : overrides?.kind === 'media'
        ? 'media'
        : overrides?.kind === 'voice'
          ? 'voice'
          : 'text';
  const base: ServerChannelItem = {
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
  if (overrides?.fillMode === 'gradient') {
    base.fillMode = 'gradient';
    if (overrides.colorMid?.trim()) base.colorMid = overrides.colorMid.trim();
    base.colorEnd = overrides.colorEnd || '#a3a3a3';
    base.gradientAngle =
      typeof overrides.gradientAngle === 'number' && !Number.isNaN(overrides.gradientAngle)
        ? overrides.gradientAngle
        : 90;
    base.animated = Boolean(overrides.animated);
  }
  if (overrides?.glowEnabled) {
    base.glowEnabled = true;
    base.glowColor = overrides.glowColor || overrides.color || '#ffffff';
    base.glowIntensity =
      typeof overrides.glowIntensity === 'number' && !Number.isNaN(overrides.glowIntensity)
        ? Math.max(0, Math.min(32, overrides.glowIntensity))
        : 10;
  }
  if (overrides?.iconStyle && overrides.iconStyle !== 'default') {
    base.iconStyle = overrides.iconStyle;
  }
  if (overrides?.iconColor?.trim()) {
    base.iconColor = overrides.iconColor.trim();
  }
  if (overrides?.prefixSymbol?.trim()) {
    base.prefixSymbol = overrides.prefixSymbol.trim().slice(0, 6);
  }
  if (overrides?.badgeText?.trim()) {
    base.badgeText = overrides.badgeText.trim().slice(0, 12);
    if (overrides.badgeColor?.trim()) {
      base.badgeColor = overrides.badgeColor.trim();
    }
  }
  if (overrides?.rowBgColor?.trim()) {
    base.rowBgColor = overrides.rowBgColor.trim();
    base.rowBgOpacity =
      typeof overrides.rowBgOpacity === 'number' && !Number.isNaN(overrides.rowBgOpacity)
        ? Math.max(0.05, Math.min(0.6, overrides.rowBgOpacity))
        : 0.14;
  }
  if (overrides?.borderStyle && overrides.borderStyle !== 'none') {
    base.borderStyle = overrides.borderStyle;
    if (overrides.borderColor?.trim()) {
      base.borderColor = overrides.borderColor.trim();
    }
  }
  if (typeof overrides?.letterSpacing === 'number' && overrides.letterSpacing !== 0) {
    base.letterSpacing = Math.max(-2, Math.min(6, overrides.letterSpacing));
  }
  if (overrides?.textTransform && overrides.textTransform !== 'none') {
    base.textTransform = overrides.textTransform;
  }
  if (overrides?.italic) {
    base.italic = true;
  }
  if (overrides?.locked) {
    base.locked = true;
  }
  if (overrides?.isPrivate) {
    base.isPrivate = true;
  }
  const cleanIdList = (rawList: unknown): string[] => {
    const arr = Array.isArray(rawList)
      ? rawList
      : rawList && typeof rawList === 'object'
        ? Object.values(rawList as Record<string, unknown>)
        : [];
    return Array.from(
      new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
    );
  };
  const allowedRoles = cleanIdList(overrides?.allowedRoleIds);
  if (allowedRoles.length > 0) {
    base.allowedRoleIds = allowedRoles;
  }
  const allowedUsers = cleanIdList(overrides?.allowedUserIds);
  if (allowedUsers.length > 0) {
    base.allowedUserIds = allowedUsers;
  }
  const deniedRoles = cleanIdList(overrides?.deniedRoleIds);
  if (deniedRoles.length > 0) {
    base.deniedRoleIds = deniedRoles;
  }
  if (typeof overrides?.slowmodeSeconds === 'number' && !Number.isNaN(overrides.slowmodeSeconds) && overrides.slowmodeSeconds > 0) {
    base.slowmodeSeconds = Math.max(0, Math.min(300, Math.round(overrides.slowmodeSeconds)));
  }
  if (overrides?.welcomeMessage?.trim()) {
    base.welcomeMessage = overrides.welcomeMessage.trim().slice(0, 300);
  }
  return base;
}

export function createDefaultDividerItem(
  order = 0,
  overrides?: Partial<ServerDividerItem>,
): ServerDividerItem {
  const base: ServerDividerItem = {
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
  if (typeof overrides?.gradientAngle === 'number' && !Number.isNaN(overrides.gradientAngle)) {
    base.gradientAngle = overrides.gradientAngle;
  }
  if (overrides?.animated) {
    base.animated = true;
  }
  if (typeof overrides?.lineThickness === 'number' && !Number.isNaN(overrides.lineThickness)) {
    base.lineThickness = Math.max(1, Math.min(4, overrides.lineThickness));
  }
  if (typeof overrides?.lineOpacity === 'number' && !Number.isNaN(overrides.lineOpacity)) {
    base.lineOpacity = Math.max(0.1, Math.min(1, overrides.lineOpacity));
  }
  if (typeof overrides?.letterSpacing === 'number' && overrides.letterSpacing !== 0) {
    base.letterSpacing = Math.max(0, Math.min(8, overrides.letterSpacing));
  }
  if (overrides?.spacingTop && overrides.spacingTop !== 'normal') {
    base.spacingTop = overrides.spacingTop;
  }
  if (overrides?.icon && overrides.icon !== 'none') {
    base.icon = overrides.icon;
  }
  if (overrides?.showCount) {
    base.showCount = true;
  }
  return base;
}

function createTalkyHqRolesList(): ServerRole[] {
  const fullPerms = {
    viewChannels: true,
    sendMessages: true,
    replyMessages: true,
    editOwnMessages: true,
    deleteOwnMessages: true,
    addReactions: true,
    attachFiles: true,
    embedLinks: true,
    createPolls: true,
    useSlashCommands: true,
    mentionEveryone: true,
    administrator: true,
    manageServer: true,
    manageRoles: true,
    manageAutoMod: true,
    manageChannels: true,
    manageMessages: true,
    pinMessages: true,
    sendInLocked: true,
    assignRoles: true,
    kickMembers: true,
    timeoutMembers: true,
    manageOnboarding: true,
    bypassSlowmode: true,
    bypassAutoMod: true,
  };

  const headAdminPerms = {
    ...fullPerms,
    administrator: false,
  };

  const adminPerms = {
    viewChannels: true,
    sendMessages: true,
    replyMessages: true,
    editOwnMessages: true,
    deleteOwnMessages: true,
    addReactions: true,
    attachFiles: true,
    embedLinks: true,
    createPolls: true,
    useSlashCommands: true,
    mentionEveryone: true,
    administrator: false,
    manageServer: true,
    manageRoles: true,
    manageAutoMod: true,
    manageChannels: true,
    manageMessages: true,
    pinMessages: true,
    sendInLocked: true,
    assignRoles: true,
    kickMembers: true,
    timeoutMembers: true,
    manageOnboarding: true,
    bypassSlowmode: true,
    bypassAutoMod: true,
  };

  const modPerms = {
    viewChannels: true,
    sendMessages: true,
    replyMessages: true,
    editOwnMessages: true,
    deleteOwnMessages: true,
    addReactions: true,
    attachFiles: true,
    embedLinks: true,
    createPolls: true,
    useSlashCommands: true,
    mentionEveryone: true,
    administrator: false,
    manageServer: false,
    manageRoles: false,
    manageAutoMod: false,
    manageChannels: false,
    manageMessages: true,
    pinMessages: true,
    sendInLocked: true,
    assignRoles: false,
    kickMembers: true,
    timeoutMembers: true,
    manageOnboarding: false,
    bypassSlowmode: true,
    bypassAutoMod: true,
  };

  const helperPerms = {
    viewChannels: true,
    sendMessages: true,
    replyMessages: true,
    editOwnMessages: true,
    deleteOwnMessages: true,
    addReactions: true,
    attachFiles: true,
    embedLinks: true,
    createPolls: true,
    useSlashCommands: true,
    mentionEveryone: false,
    administrator: false,
    manageServer: false,
    manageRoles: false,
    manageAutoMod: false,
    manageChannels: false,
    manageMessages: true,
    pinMessages: true,
    sendInLocked: true,
    assignRoles: false,
    kickMembers: false,
    timeoutMembers: false,
    manageOnboarding: false,
    bypassSlowmode: true,
    bypassAutoMod: false,
  };

  const memberPerms = {
    viewChannels: true,
    sendMessages: true,
    replyMessages: true,
    editOwnMessages: true,
    deleteOwnMessages: true,
    addReactions: true,
    attachFiles: true,
    embedLinks: true,
    createPolls: true,
    useSlashCommands: true,
    mentionEveryone: false,
    administrator: false,
    manageServer: false,
    manageRoles: false,
    manageAutoMod: false,
    manageChannels: false,
    manageMessages: false,
    pinMessages: false,
    sendInLocked: false,
    assignRoles: false,
    kickMembers: false,
    timeoutMembers: false,
    manageOnboarding: false,
    bypassSlowmode: false,
    bypassAutoMod: false,
  };

  const defs: Partial<ServerRole>[] = [
    {
      id: 'role_developer',
      name: 'Developer',
      icon: 'terminal',
      font: 'jetbrains',
      fillMode: 'gradient',
      colorStart: '#ffffff',
      colorMid: '#bae6fd',
      colorEnd: '#7dd3fc',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#e0f2fe',
      glowIntensity: 14,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: fullPerms,
    },
    {
      id: 'role_head_admin',
      name: 'Head Admin',
      icon: 'crown',
      font: 'outfit',
      fillMode: 'gradient',
      colorStart: '#fef3c7',
      colorMid: '#fbbf24',
      colorEnd: '#f59e0b',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#fbbf24',
      glowIntensity: 12,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: headAdminPerms,
    },
    {
      id: 'role_admin',
      name: 'Admin',
      icon: 'shield',
      font: 'outfit',
      fillMode: 'gradient',
      colorStart: '#fecdd3',
      colorMid: '#fb7185',
      colorEnd: '#e11d48',
      gradientAngle: 105,
      animated: false,
      glowEnabled: true,
      glowColor: '#fb7185',
      glowIntensity: 10,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: adminPerms,
    },
    {
      id: 'role_moderator',
      name: 'Moderator',
      icon: 'shield',
      font: 'sans',
      fillMode: 'gradient',
      colorStart: '#a7f3d0',
      colorMid: '#34d399',
      colorEnd: '#059669',
      gradientAngle: 105,
      animated: false,
      glowEnabled: true,
      glowColor: '#34d399',
      glowIntensity: 9,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: modPerms,
    },
    {
      id: 'role_staff',
      name: 'Helper',
      icon: 'bolt',
      font: 'sans',
      fillMode: 'gradient',
      colorStart: '#bfdbfe',
      colorMid: '#60a5fa',
      colorEnd: '#2563eb',
      gradientAngle: 105,
      animated: false,
      glowEnabled: true,
      glowColor: '#60a5fa',
      glowIntensity: 8,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: helperPerms,
    },
    {
      id: 'role_og',
      name: 'OG',
      icon: 'gem',
      font: 'bricolage',
      fillMode: 'gradient',
      colorStart: '#ffffff',
      colorMid: '#e5e7eb',
      colorEnd: '#a1a1aa',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#ffffff',
      glowIntensity: 12,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: true,
      permissions: memberPerms,
    },
    {
      id: 'role_contributor',
      name: 'Contributor',
      icon: 'sparkles',
      font: 'sans',
      fillMode: 'gradient',
      colorStart: '#f5d0fe',
      colorMid: '#e879f9',
      colorEnd: '#a855f7',
      gradientAngle: 105,
      animated: false,
      glowEnabled: true,
      glowColor: '#e879f9',
      glowIntensity: 8,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: memberPerms,
    },
    {
      id: 'role_vip',
      name: 'VIP',
      icon: 'star',
      font: 'sans',
      fillMode: 'gradient',
      colorStart: '#fbcfe8',
      colorMid: '#f472b6',
      colorEnd: '#db2777',
      gradientAngle: 105,
      animated: false,
      glowEnabled: true,
      glowColor: '#f472b6',
      glowIntensity: 8,
      hoist: true,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: memberPerms,
    },
    {
      id: 'role_active',
      name: 'Active',
      icon: 'flame',
      font: 'sans',
      fillMode: 'gradient',
      colorStart: '#fed7aa',
      colorMid: '#fb923c',
      colorEnd: '#ea580c',
      gradientAngle: 105,
      animated: false,
      glowEnabled: false,
      glowColor: '#fb923c',
      glowIntensity: 6,
      hoist: false,
      showTag: true,
      autoAssignOnJoin: false,
      permissions: memberPerms,
    },
    {
      id: 'role_member',
      name: 'Member',
      icon: 'none',
      font: 'sans',
      fillMode: 'solid',
      colorStart: '#d4d4d8',
      colorEnd: '#a1a1aa',
      gradientAngle: 90,
      animated: false,
      glowEnabled: false,
      glowColor: '#ffffff',
      glowIntensity: 0,
      hoist: false,
      showTag: false,
      autoAssignOnJoin: false,
      permissions: memberPerms,
    },
  ];

  return defs.map((def, idx) => createDefaultRole(idx, { ...def, position: idx }));
}

function createStarterItems(prefix = 'starter'): Record<string, ServerSidebarItem> {
  const div = createDefaultDividerItem(0, {
    id: `div_${prefix}_general`,
    label: 'General',
    dividerStyle: 'classic',
  });
  const ch = createDefaultChannelItem(1, {
    id: `ch_${prefix}_general`,
    name: 'general',
    kind: 'text',
  });
  const chMedia = createDefaultChannelItem(2, {
    id: `ch_${prefix}_media`,
    name: 'media',
    kind: 'media',
    topic: 'Share pictures, videos, and music',
  });
  return {
    [div.id]: div,
    [ch.id]: ch,
    [chMedia.id]: chMedia,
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

function normalizeMemberTimeouts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [uid, val] of Object.entries(raw as Record<string, unknown>)) {
    const num = Number(val);
    if (uid && Number.isFinite(num) && num > 0) {
      out[uid] = num;
    }
  }
  return out;
}

function normalizeServerCustomEmojis(raw: unknown): ServerCustomEmoji[] {
  if (!raw) return [];
  const rawList = Array.isArray(raw)
    ? raw
    : typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const result: ServerCustomEmoji[] = [];
  const usedIds = new Set<string>();
  const usedNames = new Set<string>();

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<ServerCustomEmoji>;
    const url = safeMediaUrl(obj.url);
    if (!url) continue;
    const rawId = typeof obj.id === 'string' ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const id = rawId || `ce_${result.length + 1}`;
    if (usedIds.has(id)) continue;
    let name = sanitizeEmojiShortcode(typeof obj.name === 'string' ? obj.name : '') || `emoji_${result.length + 1}`;
    if (name.length < 2) {
      name = `${name}_1`;
    }
    if (usedNames.has(name)) {
      let suffix = 2;
      while (usedNames.has(`${name.slice(0, 28)}_${suffix}`)) suffix += 1;
      name = `${name.slice(0, 28)}_${suffix}`;
    }
    usedIds.add(id);
    usedNames.add(name);
    result.push({
      id,
      name,
      url,
      ...(obj.animated ? { animated: true } : {}),
      ...(typeof obj.createdBy === 'string' && obj.createdBy ? { createdBy: obj.createdBy } : {}),
      ...(typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? { createdAt: obj.createdAt }
        : {}),
    });
    if (result.length >= MAX_SERVER_EMOJIS) break;
  }

  return result;
}

export function createDefaultServerProfile(): ServerProfile {
  return {
    id: DEFAULT_SERVER_ID,
    name: 'Talky HQ',
    description: '',
    ownerId: null,
    ownerEmail: DEFAULT_SERVER_OWNER_EMAIL,
    isPrivate: false,
    iconUrl: null,
    iconCrop: { ...DEFAULT_CROP },
    bannerUrl: null,
    bannerCrop: { ...DEFAULT_CROP },
    nameStyle: { ...TALKY_HQ_CHRISTMAS_NAME_STYLE },
    theme: { ...TALKY_HQ_CHRISTMAS_THEME },
    items: Object.values(createStarterItems('starter')),
    roles: createTalkyHqRolesList(),
    memberRoles: {},
    memberTimeouts: {},
    customEmojis: [],
    autoMod: { ...DEFAULT_SERVER_AUTOMOD },
    onboarding: { ...DEFAULT_SERVER_ONBOARDING, defaultChannelIds: [], prompts: [] },
    onboardingProgress: {},
    templateVersion: TALKY_HQ_TEMPLATE_VERSION,
  };
}

export function normalizeServerProfile(
  raw: (Partial<Omit<ServerProfile, 'items' | 'roles' | 'memberRoles' | 'memberTimeouts' | 'customEmojis' | 'autoMod' | 'onboarding' | 'onboardingProgress'>> & {
    items?: unknown;
    roles?: unknown;
    memberRoles?: unknown;
    memberTimeouts?: unknown;
    customEmojis?: unknown;
    autoMod?: Partial<ServerAutoModConfig> | null;
    onboarding?: Partial<ServerOnboardingConfig> | null;
    onboardingProgress?: unknown;
  }) | null | undefined,
  fallbackId = DEFAULT_SERVER_ID,
): ServerProfile {
  const id = raw?.id || fallbackId;
  const isDefault = id === DEFAULT_SERVER_ID;
  return {
    id,
    name: raw?.name?.trim() ? raw.name : isDefault ? 'Talky HQ' : 'My Server',
    description: raw?.description ?? '',
    ownerId: raw?.ownerId ?? null,
    ownerEmail: (
      raw?.ownerEmail || (isDefault ? DEFAULT_SERVER_OWNER_EMAIL : '')
    )
      .trim()
      .toLowerCase(),
    isPrivate: Boolean(raw?.isPrivate),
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
    theme: normalizeServerTheme(raw?.theme),
    items:
      raw && raw.items !== undefined
        ? normalizeSidebarItems(raw.items)
        : Object.values(createStarterItems(id)),
    roles:
      raw?.roles !== undefined
        ? normalizeServerRoles(raw.roles)
        : isDefault
          ? createTalkyHqRolesList()
          : [],
    memberRoles:
      raw?.memberRoles !== undefined ? normalizeMemberRoles(raw.memberRoles) : {},
    memberTimeouts: normalizeMemberTimeouts(raw?.memberTimeouts),
    customEmojis: normalizeServerCustomEmojis(raw?.customEmojis),
    guildTag: normalizeGuildTag(raw?.guildTag),
    autoMod: normalizeServerAutoMod(raw?.autoMod),
    onboarding: normalizeServerOnboarding(raw?.onboarding),
    onboardingProgress: normalizeOnboardingProgressMap(raw?.onboardingProgress),
    ...(typeof raw?.templateVersion === 'number' && Number.isFinite(raw.templateVersion)
      ? { templateVersion: raw.templateVersion }
      : {}),
    ...(typeof raw?.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? { createdAt: raw.createdAt }
      : {}),
    ...(typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? { updatedAt: raw.updatedAt }
      : {}),
  };
}

export function isServerOwner(
  user: UserProfile | null | undefined,
  server: ServerProfile | null | undefined,
): boolean {
  if (!user || !server) return false;
  if (server.ownerId && user.id === server.ownerId) {
    return true;
  }
  if (!user.email) return false;
  const ownerEmail = (
    server.ownerEmail ||
    (server.id === DEFAULT_SERVER_ID ? DEFAULT_SERVER_OWNER_EMAIL : '')
  )
    .trim()
    .toLowerCase();
  if (!ownerEmail) return false;
  return user.email.trim().toLowerCase() === ownerEmail;
}

export async function ensureDefaultServerAndMembership(userId: string): Promise<void> {
  const serverRef = dbRef(`servers/${DEFAULT_SERVER_ID}`);
  const serverSnap = await dbGet(serverRef);
  const now = Date.now();

  if (!serverSnap.exists()) {
    const usersSnap = await dbGet(dbRef('users'));
    const rolesList = createTalkyHqRolesList();
    const rolesMap: Record<string, ServerRole> = {};
    for (const r of rolesList) {
      rolesMap[r.id] = r;
    }
    const autoRoleIds = rolesList.filter((r) => r.autoAssignOnJoin).map((r) => r.id);

    const members: Record<string, { userId: string; joinedAt: number }> = {
      [userId]: { userId, joinedAt: now },
    };
    const memberRoles: Record<string, string[]> = {};
    const autoAssignedUsers: Record<string, boolean> = {};

    const usersObj = usersSnap.exists()
      ? (usersSnap.val() as Record<string, Partial<UserProfile>>)
      : {};
    const allIds = new Set<string>([userId, ...Object.keys(usersObj)]);
    for (const uid of allIds) {
      members[uid] = { userId: uid, joinedAt: now };
      const email = (usersObj[uid]?.email || '').trim().toLowerCase();
      const assigned = [...autoRoleIds];
      if (email === DEFAULT_SERVER_OWNER_EMAIL) {
        assigned.unshift('role_developer');
      }
      if (assigned.length > 0) {
        memberRoles[uid] = Array.from(new Set(assigned));
      }
      autoAssignedUsers[uid] = true;
    }

    await dbSet(serverRef, {
      ...createDefaultServerProfile(),
      items: createStarterItems('starter'),
      roles: rolesMap,
      memberRoles,
      autoAssignedUsers,
      templateVersion: TALKY_HQ_TEMPLATE_VERSION,
      createdAt: now,
      updatedAt: now,
      members,
    });
    return;
  }

  const val = serverSnap.val() as Partial<ServerProfile> & {
    members?: Record<string, unknown>;
    autoAssignedUsers?: Record<string, boolean>;
    templateVersion?: number;
  };
  const normalized = normalizeServerProfile({ ...val, id: DEFAULT_SERVER_ID }, DEFAULT_SERVER_ID);

  const updates: Record<string, unknown> = {};
  if (val.ownerEmail?.toLowerCase() !== DEFAULT_SERVER_OWNER_EMAIL) {
    updates[`servers/${DEFAULT_SERVER_ID}/ownerEmail`] = DEFAULT_SERVER_OWNER_EMAIL;
  }

  const needsTemplateUpgrade =
    typeof val.templateVersion !== 'number' ||
    val.templateVersion < TALKY_HQ_TEMPLATE_VERSION;

  if (needsTemplateUpgrade) {
    const usersSnap = await dbGet(dbRef('users'));
    const usersObj = usersSnap.exists()
      ? (usersSnap.val() as Record<string, Partial<UserProfile>>)
      : {};

    const defaultRoles = createTalkyHqRolesList();
    const defaultRoleById = new Map(defaultRoles.map((r) => [r.id, r]));
    const existingRoleById = new Map(normalized.roles.map((r) => [r.id, r]));
    const extraCustomRoles = normalized.roles.filter((r) => !defaultRoleById.has(r.id));
    const hasModernVisualTemplate =
      typeof val.templateVersion === 'number' && val.templateVersion >= 5;

    const mergedBaseRoles = hasModernVisualTemplate
      ? normalized.roles
          .filter((r) => defaultRoleById.has(r.id))
          .map((existingRole) => {
            const defRole = defaultRoleById.get(existingRole.id)!;
            if (existingRole.id === 'role_head_admin') {
              return {
                ...existingRole,
                permissions: {
                  ...defRole.permissions,
                  ...existingRole.permissions,
                  administrator: false,
                  manageRoles: true,
                  manageAutoMod: true,
                  timeoutMembers: true,
                  editOwnMessages: true,
                  deleteOwnMessages: true,
                },
              };
            }
            if (existingRole.id === 'role_admin') {
              return {
                ...existingRole,
                permissions: {
                  ...defRole.permissions,
                  ...existingRole.permissions,
                  manageRoles: true,
                  manageAutoMod: true,
                  timeoutMembers: true,
                  editOwnMessages: true,
                  deleteOwnMessages: true,
                },
              };
            }
            if (existingRole.id === 'role_moderator') {
              return {
                ...existingRole,
                permissions: {
                  ...defRole.permissions,
                  ...existingRole.permissions,
                  timeoutMembers: true,
                  editOwnMessages: true,
                  deleteOwnMessages: true,
                },
              };
            }
            return {
              ...existingRole,
              permissions: {
                ...defRole.permissions,
                ...existingRole.permissions,
              },
            };
          })
      : defaultRoles;

    // Ensure any missing default roles are re-inserted when upgrading from v3
    const missingDefaults = hasModernVisualTemplate
      ? defaultRoles.filter((r) => !existingRoleById.has(r.id))
      : [];

    const mergedRoles = [...mergedBaseRoles, ...missingDefaults, ...extraCustomRoles].map(
      (role, idx) => createDefaultRole(idx, { ...role, position: idx }),
    );
    const rolesMap: Record<string, ServerRole> = {};
    for (const r of mergedRoles) {
      rolesMap[r.id] = r;
    }
    const autoRoleIds = mergedRoles.filter((r) => r.autoAssignOnJoin).map((r) => r.id);

    const nextMembers: Record<string, unknown> = { ...(val.members || {}) };
    const nextMemberRoles: Record<string, string[]> = { ...normalized.memberRoles };
    const nextAutoAssigned: Record<string, boolean> = { ...(val.autoAssignedUsers || {}) };

    const allUids = new Set<string>([
      userId,
      ...Object.keys(usersObj),
      ...Object.keys(nextMembers),
    ]);

    for (const uid of allUids) {
      if (!nextMembers[uid]) {
        nextMembers[uid] = { userId: uid, joinedAt: now };
      }
      const existing = nextMemberRoles[uid] || [];
      const toAdd = [...autoRoleIds];
      const email = (usersObj[uid]?.email || '').trim().toLowerCase();
      if (email === DEFAULT_SERVER_OWNER_EMAIL) {
        toAdd.unshift('role_developer');
      }
      const merged = Array.from(new Set([...toAdd, ...existing]));
      if (merged.length > 0) {
        nextMemberRoles[uid] = merged;
      }
      nextAutoAssigned[uid] = true;
    }

    updates[`servers/${DEFAULT_SERVER_ID}/name`] = val.name?.trim() || 'Talky HQ';
    if (typeof val.templateVersion !== 'number' || val.templateVersion < 5 || val.nameStyle === undefined) {
      updates[`servers/${DEFAULT_SERVER_ID}/nameStyle`] = { ...TALKY_HQ_CHRISTMAS_NAME_STYLE };
    }
    if (typeof val.templateVersion !== 'number' || val.templateVersion < 5 || val.theme === undefined) {
      updates[`servers/${DEFAULT_SERVER_ID}/theme`] = { ...TALKY_HQ_CHRISTMAS_THEME };
    }
    if (val.items === undefined) {
      updates[`servers/${DEFAULT_SERVER_ID}/items`] = createStarterItems('starter');
    }
    updates[`servers/${DEFAULT_SERVER_ID}/roles`] = rolesMap;
    updates[`servers/${DEFAULT_SERVER_ID}/memberRoles`] = nextMemberRoles;
    updates[`servers/${DEFAULT_SERVER_ID}/members`] = nextMembers;
    updates[`servers/${DEFAULT_SERVER_ID}/autoAssignedUsers`] = nextAutoAssigned;
    updates[`servers/${DEFAULT_SERVER_ID}/templateVersion`] = TALKY_HQ_TEMPLATE_VERSION;
    updates[`servers/${DEFAULT_SERVER_ID}/updatedAt`] = now;
  } else {
    const isNewMember = !val.members || !val.members[userId];
    if (isNewMember) {
      updates[`servers/${DEFAULT_SERVER_ID}/members/${userId}`] = {
        userId,
        joinedAt: now,
      };
    }

    const needsAutoAssign = !val.autoAssignedUsers || !val.autoAssignedUsers[userId];
    if (needsAutoAssign || isNewMember) {
      const userSnap = await dbGet(dbRef(`users/${userId}`));
      const userEmail = userSnap.exists()
        ? ((userSnap.val() as Partial<UserProfile>).email || '').trim().toLowerCase()
        : '';

      const autoRoleIds = normalized.roles
        .filter((r) => r.autoAssignOnJoin)
        .map((r) => r.id);
      if (
        userEmail === DEFAULT_SERVER_OWNER_EMAIL &&
        normalized.roles.some((r) => r.id === 'role_developer')
      ) {
        autoRoleIds.unshift('role_developer');
      }

      if (autoRoleIds.length > 0) {
        const existingRoleIds = normalized.memberRoles[userId] || [];
        updates[`servers/${DEFAULT_SERVER_ID}/memberRoles/${userId}`] = Array.from(
          new Set([...autoRoleIds, ...existingRoleIds]),
        );
      }
      updates[`servers/${DEFAULT_SERVER_ID}/autoAssignedUsers/${userId}`] = true;
    }

    if (val.items === undefined) {
      updates[`servers/${DEFAULT_SERVER_ID}/items`] = createStarterItems('starter');
    } else {
      const hasMediaChannel = normalized.items.some(
        (item) =>
          item.type === 'channel' &&
          (item.kind === 'media' ||
            item.id === 'ch_starter_media' ||
            item.name.trim().toLowerCase() === 'media'),
      );
      if (!hasMediaChannel) {
        const nextOrder =
          normalized.items.reduce((max, item) => Math.max(max, item.order), -1) + 1;
        updates[`servers/${DEFAULT_SERVER_ID}/items/ch_starter_media`] =
          createDefaultChannelItem(nextOrder, {
            id: 'ch_starter_media',
            name: 'media',
            kind: 'media',
            topic: 'Share pictures, videos, and music',
          });
      }
    }
  }

  if (Object.keys(updates).length > 0) {
    await dbUpdate(dbRef(), updates);
  }
}

export function subscribeToDefaultServer(
  onChange: (server: ServerProfile) => void,
): () => void {
  const serverRef = dbRef(`servers/${DEFAULT_SERVER_ID}`);
  return dbOnValue(serverRef, (snap) => {
    if (!snap.exists()) {
      onChange(createDefaultServerProfile());
      return;
    }
    onChange(normalizeServerProfile(snap.val() as Partial<ServerProfile>, DEFAULT_SERVER_ID));
  });
}

export function subscribeToUserServers(
  user: UserProfile,
  onChange: (servers: ServerProfile[]) => void,
): () => void {
  const serversRef = dbRef('servers');
  return dbOnValue(serversRef, (snap) => {
    if (!snap.exists()) {
      onChange([createDefaultServerProfile()]);
      return;
    }

    const rawMap = snap.val() as Record<
      string,
      Partial<Omit<ServerProfile, 'items'>> & {
        items?: unknown;
        members?: Record<string, unknown>;
      }
    >;

    const visible: ServerProfile[] = [];
    for (const [id, raw] of Object.entries(rawMap)) {
      if (!raw) continue;
      const normalized = normalizeServerProfile({ ...raw, id }, id);

      if (id === DEFAULT_SERVER_ID) {
        visible.push(normalized);
        continue;
      }

      // Personal servers are private: only the owner can access them until invites exist
      const ownerMatch = isServerOwner(user, normalized);
      if (normalized.isPrivate) {
        if (ownerMatch) {
          visible.push(normalized);
        }
        continue;
      }

      const isMember = Boolean(raw.members && raw.members[user.id]);
      if (ownerMatch || isMember) {
        visible.push(normalized);
      }
    }

    if (!visible.some((s) => s.id === DEFAULT_SERVER_ID)) {
      visible.unshift(createDefaultServerProfile());
    }

    visible.sort((a, b) => {
      if (a.id === DEFAULT_SERVER_ID) return -1;
      if (b.id === DEFAULT_SERVER_ID) return 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    onChange(visible);
  });
}

export function subscribeToGlobalServers(
  user: UserProfile,
  onChange: (entries: GlobalServerEntry[]) => void,
): () => void {
  let rawServers: Record<
    string,
    Partial<Omit<ServerProfile, 'items'>> & {
      items?: unknown;
      members?: Record<string, unknown>;
    }
  > | null = null;
  let allUserIds: string[] = [];

  function emit() {
    const entries: GlobalServerEntry[] = [];
    const map = rawServers || {};

    for (const [id, raw] of Object.entries(map)) {
      if (!raw) continue;
      const normalized = normalizeServerProfile({ ...raw, id }, id);
      if (normalized.isPrivate && id !== DEFAULT_SERVER_ID) {
        continue;
      }

      const rawMemberIds = raw.members ? Object.keys(raw.members) : [];
      const memberSet = new Set<string>(rawMemberIds);
      if (id === DEFAULT_SERVER_ID) {
        for (const uid of allUserIds) {
          memberSet.add(uid);
        }
      }
      if (normalized.ownerId) {
        memberSet.add(normalized.ownerId);
      }

      const ownerMatch = isServerOwner(user, normalized);
      const isMember =
        id === DEFAULT_SERVER_ID || ownerMatch || memberSet.has(user.id);

      entries.push({
        server: normalized,
        memberIds: Array.from(memberSet),
        memberCount: memberSet.size,
        isMember,
        isOwner: ownerMatch,
      });
    }

    if (!entries.some((e) => e.server.id === DEFAULT_SERVER_ID)) {
      const def = createDefaultServerProfile();
      const setIds = new Set<string>([...allUserIds, user.id]);
      entries.unshift({
        server: def,
        memberIds: Array.from(setIds),
        memberCount: setIds.size,
        isMember: true,
        isOwner: isServerOwner(user, def),
      });
    }

    entries.sort((a, b) => {
      if (a.server.id === DEFAULT_SERVER_ID) return -1;
      if (b.server.id === DEFAULT_SERVER_ID) return 1;
      if (b.memberCount !== a.memberCount) {
        return b.memberCount - a.memberCount;
      }
      return (a.server.createdAt || 0) - (b.server.createdAt || 0);
    });

    onChange(entries);
  }

  const unsubServers = dbOnValue(dbRef('servers'), (snap) => {
    rawServers = snap.exists()
      ? (snap.val() as Record<
          string,
          Partial<Omit<ServerProfile, 'items'>> & {
            items?: unknown;
            members?: Record<string, unknown>;
          }
        >)
      : null;
    emit();
  });

  const unsubUsers = dbOnValue(dbRef('users'), (snap) => {
    allUserIds = snap.exists()
      ? Object.keys(snap.val() as Record<string, unknown>)
      : [];
    emit();
  });

  return () => {
    unsubServers();
    unsubUsers();
  };
}

export async function joinServer(
  actingUser: UserProfile,
  serverId: string,
): Promise<{ ok: boolean; server?: ServerProfile; error?: string }> {
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in to join a server.' };
  }
  try {
    const serverSnap = await dbGet(dbRef(`servers/${serverId}`));
    if (!serverSnap.exists()) {
      return { ok: false, error: 'Server not found.' };
    }
    const raw = serverSnap.val() as Partial<ServerProfile> & {
      members?: Record<string, unknown>;
    };
    const normalized = normalizeServerProfile({ ...raw, id: serverId }, serverId);
    if (normalized.isPrivate && !isServerOwner(actingUser, normalized)) {
      return { ok: false, error: 'This server is private.' };
    }

    const joinUpdates: Record<string, unknown> = {
      [`servers/${serverId}/members/${actingUser.id}`]: {
        userId: actingUser.id,
        joinedAt: Date.now(),
      },
    };

    const autoRoleIds = normalized.roles
      .filter((r) => r.autoAssignOnJoin)
      .map((r) => r.id);
    if (autoRoleIds.length > 0) {
      const currentRoles = normalized.memberRoles[actingUser.id] || [];
      const mergedRoles = Array.from(new Set([...currentRoles, ...autoRoleIds]));
      joinUpdates[`servers/${serverId}/memberRoles/${actingUser.id}`] = mergedRoles;
      normalized.memberRoles = {
        ...normalized.memberRoles,
        [actingUser.id]: mergedRoles,
      };
    }

    await dbUpdate(dbRef(), joinUpdates);
    return { ok: true, server: normalized };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not join server.';
    return { ok: false, error: msg };
  }
}

export async function leaveServer(
  actingUser: UserProfile,
  server: ServerProfile,
): Promise<{ ok: boolean; error?: string }> {
  if (server.id === DEFAULT_SERVER_ID) {
    return { ok: false, error: 'You cannot leave the default server.' };
  }
  if (isServerOwner(actingUser, server)) {
    return { ok: false, error: 'Owners cannot leave their own server.' };
  }
  try {
    await dbRemove(dbRef(`servers/${server.id}/members/${actingUser.id}`));
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not leave server.';
    return { ok: false, error: msg };
  }
}

export function subscribeToServerMembers(
  serverId: string,
  onChange: (members: UserProfile[]) => void,
): () => void {
  let memberIds: Set<string> | null = null;
  let usersMap: Record<string, Partial<UserProfile>> = {};

  function emit() {
    const list: UserProfile[] = [];
    const targetIds = memberIds
      ? Array.from(memberIds)
      : serverId === DEFAULT_SERVER_ID
        ? Object.keys(usersMap)
        : [];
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

  const unsubMembers = dbOnValue(dbRef(`servers/${serverId}/members`), (snap) => {
    if (!snap.exists()) {
      memberIds = null;
    } else {
      memberIds = new Set(Object.keys(snap.val() as Record<string, unknown>));
    }
    emit();
  });

  const unsubUsers = dbOnValue(dbRef('users'), (snap) => {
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

export function connectUserPresence(
  userId: string,
  getPresenceMeta?: () => {
    status: UserStatus;
    customStatusText: string;
    customStatusEmoji: string | null;
  },
): () => void {
  const connectedRef = dbRef('.info/connected');
  const presenceRef = dbRef(`presence/${userId}`);

  const readMeta = () => {
    const meta = getPresenceMeta?.();
    const status = normalizeUserStatus(meta?.status ?? 'online');
    return {
      status,
      customStatusText: meta?.customStatusText?.trim() || null,
      customStatusEmoji: meta?.customStatusEmoji || null,
    };
  };

  const unsub = dbOnValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;
    const meta = readMeta();
    dbOnDisconnect(presenceRef)
      .set({
        online: false,
        status: meta.status,
        customStatusText: meta.customStatusText,
        customStatusEmoji: meta.customStatusEmoji,
        lastSeen: dbServerTimestamp(),
      })
      .then(() => {
        const latest = readMeta();
        dbSet(presenceRef, {
          online: latest.status !== 'invisible',
          status: latest.status,
          customStatusText: latest.customStatusText,
          customStatusEmoji: latest.customStatusEmoji,
          lastSeen: dbServerTimestamp(),
        }).catch(() => {});
      })
      .catch(() => {});
  });

  return () => {
    unsub();
    const meta = readMeta();
    dbSet(presenceRef, {
      online: false,
      status: meta.status,
      customStatusText: meta.customStatusText,
      customStatusEmoji: meta.customStatusEmoji,
      lastSeen: dbServerTimestamp(),
    }).catch(() => {});
  };
}

export function subscribeToPresence(
  onChange: (presence: Record<string, PresenceRecord>) => void,
): () => void {
  return dbOnValue(dbRef('presence'), (snap) => {
    if (!snap.exists()) {
      onChange({});
      return;
    }
    onChange(snap.val() as Record<string, PresenceRecord>);
  });
}

export async function createPersonalServer(
  actingUser: UserProfile,
  params: {
    name: string;
    description?: string;
    iconUrl?: string | null;
    iconCrop?: MediaCrop;
    isPrivate?: boolean;
  },
): Promise<{ ok: boolean; server?: ServerProfile; error?: string }> {
  const cleanName = params.name.trim();
  if (!cleanName) {
    return { ok: false, error: 'Server name is required.' };
  }

  const now = Date.now();
  const serverId = `srv_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const starterItems = createStarterItems(serverId);
  const cleanIcon = safeMediaUrl(params.iconUrl);
  const iconCrop = params.iconCrop || { ...DEFAULT_CROP };

  const payload = {
    id: serverId,
    name: cleanName.slice(0, 60),
    description: (params.description || '').trim(),
    ownerId: actingUser.id,
    ownerEmail: actingUser.email.trim().toLowerCase(),
    isPrivate: Boolean(params.isPrivate),
    iconUrl: cleanIcon,
    iconCrop,
    bannerUrl: null,
    bannerCrop: { ...DEFAULT_CROP },
    nameStyle: { ...DEFAULT_SERVER_TEXT_STYLE },
    theme: { ...DEFAULT_SERVER_THEME },
    items: starterItems,
    autoMod: { ...DEFAULT_SERVER_AUTOMOD },
    onboarding: { ...DEFAULT_SERVER_ONBOARDING, defaultChannelIds: [], prompts: [] },
    createdAt: now,
    updatedAt: now,
    members: {
      [actingUser.id]: {
        userId: actingUser.id,
        joinedAt: now,
      },
    },
  };

  try {
    await dbSet(dbRef(`servers/${serverId}`), payload);
    return {
      ok: true,
      server: normalizeServerProfile(payload, serverId),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not create server.';
    return { ok: false, error: msg };
  }
}

export async function deletePersonalServer(
  actingUser: UserProfile,
  server: ServerProfile,
): Promise<{ ok: boolean; error?: string }> {
  if (server.id === DEFAULT_SERVER_ID) {
    return { ok: false, error: 'The default server cannot be deleted.' };
  }
  if (!isServerOwner(actingUser, server)) {
    return { ok: false, error: 'Only the server owner can delete this server.' };
  }

  try {
    await Promise.all([
      dbRemove(dbRef(`servers/${server.id}`)),
      dbRemove(dbRef(`messages/${server.id}`)),
    ]);

    if (server.iconUrl) {
      removeMediaFromRegistryAndCloudinary(server.iconUrl).catch(() => {});
    }
    if (server.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(server.bannerUrl).catch(() => {});
    }
    for (const item of server.items) {
      if (item.type === 'channel' && item.emojiUrl) {
        removeMediaFromRegistryAndCloudinary(item.emojiUrl).catch(() => {});
      }
    }
    for (const ce of server.customEmojis || []) {
      if (ce.url) {
        removeMediaFromRegistryAndCloudinary(ce.url).catch(() => {});
      }
    }

    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not delete server.';
    return { ok: false, error: msg };
  }
}

export async function updateServerSettings(
  actingUser: UserProfile,
  updated: ServerProfile,
): Promise<{ ok: boolean; server?: ServerProfile; error?: string }> {
  if (!canManageServer(actingUser, updated)) {
    return { ok: false, error: 'You do not have permission to edit server settings.' };
  }

  const serverId = updated.id || DEFAULT_SERVER_ID;
  const fallbackName = serverId === DEFAULT_SERVER_ID ? 'Talky HQ' : 'My Server';
  const cleanName = updated.name.trim() || fallbackName;
  const cleanDescription = updated.description.trim();
  const cleanStyle = normalizeServerTextStyle(updated.nameStyle);
  const cleanTheme = normalizeServerTheme(updated.theme);
  const cleanAutoMod = normalizeServerAutoMod(updated.autoMod);
  const cleanGuildTag = normalizeGuildTag(updated.guildTag);
  const now = Date.now();

  const nextPayload = {
    id: serverId,
    name: cleanName,
    description: cleanDescription,
    ownerId: updated.ownerId ?? (serverId === DEFAULT_SERVER_ID ? null : actingUser.id),
    ownerEmail:
      updated.ownerEmail?.trim().toLowerCase() ||
      (serverId === DEFAULT_SERVER_ID
        ? DEFAULT_SERVER_OWNER_EMAIL
        : actingUser.email.trim().toLowerCase()),
    isPrivate: serverId === DEFAULT_SERVER_ID ? false : Boolean(updated.isPrivate),
    iconUrl: safeMediaUrl(updated.iconUrl),
    iconCrop: updated.iconCrop,
    bannerUrl: safeMediaUrl(updated.bannerUrl),
    bannerCrop: updated.bannerCrop,
    guildTag: cleanGuildTag,
    nameStyle: cleanStyle,
    theme: cleanTheme,
    autoMod: cleanAutoMod,
    updatedAt: now,
  };

  try {
    const prevSnap = await dbGet(dbRef(`servers/${serverId}`));
    const prevVal = prevSnap.exists()
      ? (prevSnap.val() as {
          iconUrl?: string | null;
          bannerUrl?: string | null;
          guildTag?: { iconUrl?: string | null } | null;
        })
      : null;

    await dbUpdate(dbRef(`servers/${serverId}`), nextPayload);

    if (prevVal?.iconUrl && prevVal.iconUrl !== nextPayload.iconUrl) {
      removeMediaFromRegistryAndCloudinary(prevVal.iconUrl).catch(() => {});
    }
    if (prevVal?.bannerUrl && prevVal.bannerUrl !== nextPayload.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(prevVal.bannerUrl).catch(() => {});
    }
    if (
      prevVal?.guildTag?.iconUrl &&
      prevVal.guildTag.iconUrl !== nextPayload.guildTag?.iconUrl &&
      prevVal.guildTag.iconUrl.includes('res.cloudinary.com')
    ) {
      removeMediaFromRegistryAndCloudinary(prevVal.guildTag.iconUrl).catch(() => {});
    }

    return {
      ok: true,
      server: normalizeServerProfile(
        {
          ...updated,
          ...nextPayload,
        },
        serverId,
      ),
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
  if (!canManageChannels(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to customize channels and dividers.' };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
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
    await dbUpdate(dbRef(`servers/${serverId}`), {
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

export async function saveServerRoles(
  actingUser: UserProfile,
  server: ServerProfile,
  roles: ServerRole[],
  memberRoles?: Record<string, string[]>,
): Promise<{
  ok: boolean;
  roles?: ServerRole[];
  memberRoles?: Record<string, string[]>;
  error?: string;
}> {
  if (!canManageRoles(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to manage roles.' };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
  const actorIsOwner = checkIsOwner(actingUser, server);
  const actorHighestPos = getUserHighestRolePosition(actingUser, server);
  const actorPerms = getUserServerPermissions(actingUser, server);

  // Enforce strict Discord Role Hierarchy: non-owners CANNOT edit, move, delete,
  // or insert roles at or above their own highest role position, nor grant permissions they lack.
  let finalRoleList: ServerRole[];
  if (actorIsOwner) {
    finalRoleList = roles.map((role, idx) =>
      createDefaultRole(idx, { ...role, position: idx }),
    );
  } else {
    if (!Number.isFinite(actorHighestPos)) {
      return { ok: false, error: 'You do not hold a role high enough to manage server roles.' };
    }
    const existingRoles = normalizeServerRoles(server.roles);
    const lockedTopRoles = existingRoles.filter((r) => r.position <= actorHighestPos);
    const lockedTopIds = new Set(lockedTopRoles.map((r) => r.id));

    const editableRoles = roles
      .filter((r) => !lockedTopIds.has(r.id))
      .map((role, offset) => {
        const clean = createDefaultRole(lockedTopRoles.length + offset, {
          ...role,
          position: lockedTopRoles.length + offset,
        });
        // Non-owners cannot grant administrator or permissions they do not possess
        const clampedPerms = { ...clean.permissions, administrator: false };
        (Object.keys(clampedPerms) as Array<keyof typeof clampedPerms>).forEach((k) => {
          if (!actorPerms[k]) {
            clampedPerms[k] = false;
          }
        });
        return { ...clean, permissions: clampedPerms };
      });

    finalRoleList = [...lockedTopRoles, ...editableRoles].map((r, idx) => ({
      ...r,
      position: idx,
    }));
  }

  const indexedRoles: Record<string, ServerRole> = {};
  for (const clean of finalRoleList) {
    indexedRoles[clean.id] = clean;
  }

  const roleById = new Map(finalRoleList.map((r) => [r.id, r]));
  const existingMemberRoles = server.memberRoles || {};
  const rawMemberMap = memberRoles !== undefined ? memberRoles : existingMemberRoles;
  const cleanedMemberRoles: Record<string, string[]> = {};

  const allUserIds = new Set([
    ...Object.keys(existingMemberRoles),
    ...Object.keys(rawMemberMap),
  ]);

  for (const uid of allUserIds) {
    const prevIds = (existingMemberRoles[uid] || []).filter((rid) => roleById.has(rid));
    const proposedIds = Array.from(new Set(rawMemberMap[uid] || [])).filter((rid) =>
      roleById.has(rid),
    );

    if (actorIsOwner) {
      if (proposedIds.length > 0) cleanedMemberRoles[uid] = proposedIds;
      continue;
    }

    // Non-owners: preserve all locked (>= actor rank) roles on every user and block editing higher/equal members
    const canModifyTarget = canActOnMemberHierarchy(actingUser, server, uid);
    const lockedPrev = prevIds.filter((rid) => {
      const role = roleById.get(rid);
      return role ? role.position <= actorHighestPos : false;
    });
    const editableProposed = canModifyTarget
      ? proposedIds.filter((rid) => {
          const role = roleById.get(rid);
          return role ? role.position > actorHighestPos : false;
        })
      : prevIds.filter((rid) => {
          const role = roleById.get(rid);
          return role ? role.position > actorHighestPos : false;
        });

    const merged = Array.from(new Set([...lockedPrev, ...editableProposed]));
    if (merged.length > 0) {
      cleanedMemberRoles[uid] = merged;
    }
  }

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      roles: Object.keys(indexedRoles).length > 0 ? indexedRoles : null,
      memberRoles: Object.keys(cleanedMemberRoles).length > 0 ? cleanedMemberRoles : null,
      updatedAt: Date.now(),
    });
    return {
      ok: true,
      roles: finalRoleList,
      memberRoles: cleanedMemberRoles,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save server roles.';
    return { ok: false, error: msg };
  }
}

export async function updateMemberRoles(
  actingUser: UserProfile,
  server: ServerProfile,
  targetUserId: string,
  nextRoleIds: string[],
): Promise<{ ok: boolean; memberRoles?: Record<string, string[]>; error?: string }> {
  if (!canAssignRoles(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to assign roles.' };
  }

  const actorIsOwner = checkIsOwner(actingUser, server);
  if (!actorIsOwner && !canActOnMemberHierarchy(actingUser, server, targetUserId)) {
    return {
      ok: false,
      error: 'You cannot change roles for a member ranked equal to or higher than you.',
    };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
  const roleById = new Map((server.roles || []).map((r) => [r.id, r]));
  const currentIds = (server.memberRoles?.[targetUserId] || []).filter((id) =>
    roleById.has(id),
  );
  const requestedSet = new Set(
    Array.from(new Set(nextRoleIds)).filter((id) => roleById.has(id)),
  );
  const currentSet = new Set(currentIds);

  if (!actorIsOwner) {
    for (const rid of requestedSet) {
      if (!currentSet.has(rid)) {
        const role = roleById.get(rid);
        if (!role || !canAssignSpecificRole(actingUser, server, role)) {
          return {
            ok: false,
            error: `You cannot assign "${role?.name || 'that role'}" because it is ranked at or above your highest role.`,
          };
        }
      }
    }
    for (const rid of currentSet) {
      if (!requestedSet.has(rid)) {
        const role = roleById.get(rid);
        if (!role || !canAssignSpecificRole(actingUser, server, role)) {
          return {
            ok: false,
            error: `You cannot remove "${role?.name || 'that role'}" because it is ranked at or above your highest role.`,
          };
        }
      }
    }
  }

  const cleanIds = Array.from(requestedSet);
  const nextMap: Record<string, string[]> = { ...(server.memberRoles || {}) };
  if (cleanIds.length > 0) {
    nextMap[targetUserId] = cleanIds;
  } else {
    delete nextMap[targetUserId];
  }

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      [`memberRoles/${targetUserId}`]: cleanIds.length > 0 ? cleanIds : null,
      updatedAt: Date.now(),
    });
    return { ok: true, memberRoles: nextMap };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update member roles.';
    return { ok: false, error: msg };
  }
}

export async function kickServerMember(
  actingUser: UserProfile,
  server: ServerProfile,
  targetMember: UserProfile,
): Promise<{ ok: boolean; error?: string }> {
  if (server.id === DEFAULT_SERVER_ID) {
    return { ok: false, error: 'Members cannot be kicked from Talky HQ.' };
  }
  if (!canKickMembers(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to kick members.' };
  }
  if (targetMember.id === actingUser.id) {
    return { ok: false, error: 'You cannot kick yourself.' };
  }
  const hasGlobalAuthority =
    isAdminUser(actingUser) || getUserGlobalHierarchyLevel(actingUser) > 0;
  if (
    (!hasGlobalAuthority && checkIsOwner(targetMember, server)) ||
    !canActOnMemberHierarchy(actingUser, server, targetMember.id, targetMember)
  ) {
    return {
      ok: false,
      error: 'You cannot kick a member whose authority is equal to or higher than yours.',
    };
  }

  try {
    await dbUpdate(dbRef(`servers/${server.id}`), {
      [`members/${targetMember.id}`]: null,
      [`memberRoles/${targetMember.id}`]: null,
      updatedAt: Date.now(),
    });
    await recordAdminLog({
      category: 'moderation',
      action: `Kicked @${targetMember.username} from "${server.name}"`,
      actor: actingUser,
      targetId: targetMember.id,
      targetName: `${targetMember.displayName || targetMember.username} (@${targetMember.username})`,
      serverId: server.id,
      serverName: server.name,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not kick member.';
    return { ok: false, error: msg };
  }
}

export async function saveServerAutoMod(
  actingUser: UserProfile,
  server: ServerProfile,
  autoMod: ServerAutoModConfig,
): Promise<{ ok: boolean; autoMod?: ServerAutoModConfig; error?: string }> {
  if (!canManageAutoMod(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to configure AutoMod.' };
  }
  const serverId = server.id || DEFAULT_SERVER_ID;
  const cleanAutoMod = normalizeServerAutoMod(autoMod);
  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      autoMod: cleanAutoMod,
      updatedAt: Date.now(),
    });
    return { ok: true, autoMod: cleanAutoMod };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save AutoMod configuration.';
    return { ok: false, error: msg };
  }
}

export async function timeoutServerMember(
  actingUser: UserProfile,
  server: ServerProfile,
  targetMember: UserProfile,
  durationMs: number,
): Promise<{ ok: boolean; expiresAt?: number | null; error?: string }> {
  if (!canTimeoutMembers(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to time out members.' };
  }
  if (targetMember.id === actingUser.id) {
    return { ok: false, error: 'You cannot time out yourself.' };
  }
  const hasGlobalAuthority =
    isAdminUser(actingUser) || getUserGlobalHierarchyLevel(actingUser) > 0;
  if (
    (!hasGlobalAuthority && checkIsOwner(targetMember, server)) ||
    !canActOnMemberHierarchy(actingUser, server, targetMember.id, targetMember)
  ) {
    return {
      ok: false,
      error: 'You cannot time out a member whose authority is equal to or higher than yours.',
    };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
  const expiresAt = durationMs > 0 ? Date.now() + durationMs : null;

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      [`memberTimeouts/${targetMember.id}`]: expiresAt,
      updatedAt: Date.now(),
    });
    const mins = durationMs > 0 ? Math.round(durationMs / 60000) : 0;
    await recordAdminLog({
      category: 'moderation',
      action:
        durationMs > 0
          ? `Muted/timed out @${targetMember.username} for ${mins >= 60 ? `${Math.round(mins / 60)}h` : `${Math.max(1, mins)}m`}`
          : `Cleared mute/timeout for @${targetMember.username}`,
      actor: actingUser,
      targetId: targetMember.id,
      targetName: `${targetMember.displayName || targetMember.username} (@${targetMember.username})`,
      serverId,
      serverName: server.name,
    });
    return { ok: true, expiresAt };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update member timeout.';
    return { ok: false, error: msg };
  }
}

export async function saveServerOnboarding(
  actingUser: UserProfile,
  server: ServerProfile,
  onboarding: ServerOnboardingConfig,
): Promise<{ ok: boolean; onboarding?: ServerOnboardingConfig; error?: string }> {
  if (!canManageOnboarding(actingUser, server)) {
    return { ok: false, error: 'You do not have permission to manage onboarding.' };
  }
  const serverId = server.id || DEFAULT_SERVER_ID;
  const normalized = normalizeServerOnboarding(onboarding);

  // Strip any privileged staff roles from onboarding options for safety
  const safeRoleIds = new Set(
    (server.roles || []).filter((r) => !isPrivilegedStaffRole(r)).map((r) => r.id),
  );
  const sanitized: ServerOnboardingConfig = {
    ...normalized,
    prompts: normalized.prompts.map((p) => ({
      ...p,
      options: p.options.map((o) => ({
        ...o,
        roleIds: o.roleIds.filter((rid) => safeRoleIds.has(rid)),
      })),
    })),
  };

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      onboarding: sanitized,
      updatedAt: Date.now(),
    });
    return { ok: true, onboarding: sanitized };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save onboarding setup.';
    return { ok: false, error: msg };
  }
}

export async function completeServerOnboarding(
  actingUser: UserProfile,
  server: ServerProfile,
  selectedOptionIds: string[],
  selectedChannelIds?: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (!actingUser?.id) {
    return { ok: false, error: 'Sign in required.' };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
  const onboarding = normalizeServerOnboarding(server.onboarding);
  const managedRoleIds = getOnboardingManagedRoleIds(onboarding, server.roles || []);

  const selectedSet = new Set(selectedOptionIds);
  const chosenRoleIds = new Set<string>();
  for (const prompt of onboarding.prompts) {
    for (const opt of prompt.options) {
      if (!selectedSet.has(opt.id)) continue;
      for (const rid of opt.roleIds) {
        if (managedRoleIds.has(rid)) {
          chosenRoleIds.add(rid);
        }
      }
    }
  }

  const existingRoles = getMemberRoles(server, actingUser.id).map((r) => r.id);
  const preservedNonOnboardingRoles = existingRoles.filter(
    (rid) => !managedRoleIds.has(rid),
  );
  const nextMemberRoles = Array.from(
    new Set([...preservedNonOnboardingRoles, ...chosenRoleIds]),
  );

  const cleanChannelIds = Array.isArray(selectedChannelIds)
    ? Array.from(new Set(selectedChannelIds.filter((id) => typeof id === 'string' && id.trim().length > 0)))
    : undefined;

  const progress: UserOnboardingProgress = {
    completedAt: Date.now(),
    selectedOptionIds: Array.from(selectedSet),
    ...(cleanChannelIds !== undefined
      ? {
          selectedChannelIds: cleanChannelIds,
          customChannelsInitialized: true,
        }
      : {}),
  };
  saveLocalOnboardingProgress(serverId, actingUser.id, progress);

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      [`memberRoles/${actingUser.id}`]:
        nextMemberRoles.length > 0 ? nextMemberRoles : null,
      [`onboardingProgress/${actingUser.id}`]: progress,
      updatedAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save onboarding choices.';
    return { ok: false, error: msg };
  }
}

export async function saveServerCustomEmojis(
  actingUser: UserProfile,
  server: ServerProfile,
  emojis: ServerCustomEmoji[],
): Promise<{ ok: boolean; customEmojis?: ServerCustomEmoji[]; error?: string }> {
  if (!isServerOwner(actingUser, server)) {
    return { ok: false, error: 'Only the server owner can manage custom server emojis.' };
  }
  if (emojis.length > MAX_SERVER_EMOJIS) {
    return {
      ok: false,
      error: `Servers can have at most ${MAX_SERVER_EMOJIS} custom emojis.`,
    };
  }

  const serverId = server.id || DEFAULT_SERVER_ID;
  const cleanList = normalizeServerCustomEmojis(emojis);
  const indexed: Record<string, ServerCustomEmoji> = {};
  const nextUrls = new Set<string>();
  for (const ce of cleanList) {
    indexed[ce.id] = ce;
    nextUrls.add(ce.url);
  }

  try {
    await dbUpdate(dbRef(`servers/${serverId}`), {
      customEmojis: Object.keys(indexed).length > 0 ? indexed : null,
      updatedAt: Date.now(),
    });

    for (const prevEmoji of server.customEmojis || []) {
      if (prevEmoji.url && !nextUrls.has(prevEmoji.url)) {
        removeMediaFromRegistryAndCloudinary(prevEmoji.url).catch(() => {});
      }
    }

    return { ok: true, customEmojis: cleanList };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save server emojis.';
    return { ok: false, error: msg };
  }
}

