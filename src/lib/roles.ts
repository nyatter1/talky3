import type { CSSProperties } from 'react';
import { isAdminUser, isSuperAdmin } from './badges';
import { getUserGlobalHierarchyLevel, getUserGlobalRankPermissions } from './ranks';
import {
  buildServerNameTextPresentation,
  type ChannelPermissionKey,
  type ServerChannelItem,
  type ServerTextStyle,
} from './serverStyles';
import { type UserProfile } from './storage';

export type RoleIconId =
  | 'none'
  | 'crown'
  | 'shield'
  | 'sparkles'
  | 'star'
  | 'bolt'
  | 'flame'
  | 'terminal'
  | 'heart'
  | 'gem';

export interface ServerRolePermissions {
  viewChannels: boolean;
  readMessageHistory: boolean;
  sendMessages: boolean;
  replyMessages: boolean;
  editOwnMessages: boolean;
  deleteOwnMessages: boolean;
  addReactions: boolean;
  useExternalEmojis: boolean;
  attachFiles: boolean;
  sendGifsAndStickers: boolean;
  sendVoiceMessages: boolean;
  embedLinks: boolean;
  useRichFormatting: boolean;
  createPolls: boolean;
  useSlashCommands: boolean;
  useBotComponents: boolean;
  startDuels: boolean;
  giftStars: boolean;
  mentionEveryone: boolean;
  mentionRoles: boolean;
  createInvites: boolean;
  connectVoice: boolean;
  speakVoice: boolean;
  videoVoice: boolean;
  screenShareVoice: boolean;
  useSoundboard: boolean;
  prioritySpeaker: boolean;
  muteVoiceMembers: boolean;
  deafenVoiceMembers: boolean;
  disconnectVoiceMembers: boolean;
  moveVoiceMembers: boolean;
  administrator: boolean;
  manageServer: boolean;
  manageServerTheme: boolean;
  manageRoles: boolean;
  manageAutoMod: boolean;
  manageChannels: boolean;
  manageChannelLocks: boolean;
  createTempChannels: boolean;
  manageEmojis: boolean;
  manageBots: boolean;
  manageWebhooksAndIntegrations: boolean;
  manageMessages: boolean;
  pruneMessages: boolean;
  pinMessages: boolean;
  sendInLocked: boolean;
  assignRoles: boolean;
  kickMembers: boolean;
  banMembers: boolean;
  timeoutMembers: boolean;
  manageNicknames: boolean;
  changeOwnNickname: boolean;
  manageOnboarding: boolean;
  viewAuditLogs: boolean;
  viewServerInsights: boolean;
  bypassSlowmode: boolean;
  bypassAutoMod: boolean;
}

export interface ServerRole {
  id: string;
  name: string;
  icon: RoleIconId;
  font: string;
  fillMode: 'solid' | 'gradient';
  colorStart: string;
  colorMid?: string;
  colorEnd: string;
  gradientAngle: number;
  animated: boolean;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  italic?: boolean;
  hoist: boolean;
  showTag: boolean;
  autoAssignOnJoin?: boolean;
  position: number;
  permissions: ServerRolePermissions;
}

export const ROLE_ICONS: { id: RoleIconId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'crown', label: 'Crown' },
  { id: 'shield', label: 'Shield' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'star', label: 'Star' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'flame', label: 'Flame' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'heart', label: 'Heart' },
  { id: 'gem', label: 'Gem' },
];

export const ROLE_PERMISSION_ITEMS: {
  key: keyof ServerRolePermissions;
  label: string;
  description: string;
  category: 'basic' | 'voice' | 'moderation' | 'admin';
}[] = [
  {
    key: 'viewChannels',
    label: 'View Channels',
    description: 'See standard channels in this server (unless hidden for this role).',
    category: 'basic',
  },
  {
    key: 'readMessageHistory',
    label: 'Read Message History',
    description: 'View previous messages posted before joining the channel.',
    category: 'basic',
  },
  {
    key: 'sendMessages',
    label: 'Send Messages',
    description: 'Post messages in unlocked text channels.',
    category: 'basic',
  },
  {
    key: 'replyMessages',
    label: 'Reply to Messages',
    description: 'Quote and reply to messages posted by other members.',
    category: 'basic',
  },
  {
    key: 'editOwnMessages',
    label: 'Edit Own Messages',
    description: 'Modify messages posted by yourself in text channels.',
    category: 'basic',
  },
  {
    key: 'deleteOwnMessages',
    label: 'Delete Own Messages',
    description: 'Remove your own messages from text channels.',
    category: 'basic',
  },
  {
    key: 'addReactions',
    label: 'Add Reactions',
    description: 'React to messages with emojis.',
    category: 'basic',
  },
  {
    key: 'useExternalEmojis',
    label: 'Use Custom & External Emojis',
    description: 'Use custom server emojis and animated packs in messages and reactions.',
    category: 'basic',
  },
  {
    key: 'attachFiles',
    label: 'Attach Images & Videos',
    description: 'Upload images, photos, and video clips directly into chat.',
    category: 'basic',
  },
  {
    key: 'sendGifsAndStickers',
    label: 'Send GIFs & Web Media',
    description: 'Use the GIF picker and Google image search inside channels.',
    category: 'basic',
  },
  {
    key: 'sendVoiceMessages',
    label: 'Send Voice Notes',
    description: 'Record and post audio voice messages directly in text channels.',
    category: 'basic',
  },
  {
    key: 'embedLinks',
    label: 'Embed & Clickable Links',
    description: 'Post formatted clickable URLs in messages.',
    category: 'basic',
  },
  {
    key: 'useRichFormatting',
    label: 'Use Markdown & Spoilers',
    description: 'Format text with bold, code blocks, quotes, and spoiler tags.',
    category: 'basic',
  },
  {
    key: 'createPolls',
    label: 'Create Polls',
    description: 'Create interactive polls in channels via the composer or /poll.',
    category: 'basic',
  },
  {
    key: 'useSlashCommands',
    label: 'Use Slash Commands',
    description: 'Run slash commands such as /ticket, /poll, /shrug, and bot commands.',
    category: 'basic',
  },
  {
    key: 'useBotComponents',
    label: 'Interact With Bot UI (Buttons & Menus)',
    description: 'Click interactive buttons and dropdown select menus posted by bots.',
    category: 'basic',
  },
  {
    key: 'startDuels',
    label: 'Start 1v1 Chat Duels & Games',
    description: 'Challenge members to interactive in-chat minigame duels.',
    category: 'basic',
  },
  {
    key: 'giftStars',
    label: 'Gift Profile Stars',
    description: 'Send stars and appreciation gifts to other server members.',
    category: 'basic',
  },
  {
    key: 'mentionEveryone',
    label: 'Mention @everyone & @here',
    description: 'Ping all or active members in a channel using @everyone and @here.',
    category: 'basic',
  },
  {
    key: 'mentionRoles',
    label: 'Mention Roles',
    description: 'Ping specific server roles inside text channels.',
    category: 'basic',
  },
  {
    key: 'createInvites',
    label: 'Create Server Invites',
    description: 'Generate and share server invite links with other users.',
    category: 'basic',
  },
  {
    key: 'connectVoice',
    label: 'Connect to Voice Channels',
    description: 'Join voice channels and listen to voice conversations.',
    category: 'voice',
  },
  {
    key: 'speakVoice',
    label: 'Speak in Voice Channels',
    description: 'Unmute and transmit voice audio inside voice channels.',
    category: 'voice',
  },
  {
    key: 'videoVoice',
    label: 'Camera Video',
    description: 'Turn on webcam video in voice channels.',
    category: 'voice',
  },
  {
    key: 'screenShareVoice',
    label: 'Share Screen & Stream',
    description: 'Share your screen or stream video up to 4K inside voice channels.',
    category: 'voice',
  },
  {
    key: 'useSoundboard',
    label: 'Use Voice Soundboard',
    description: 'Trigger soundboard audio clips inside active voice rooms.',
    category: 'voice',
  },
  {
    key: 'prioritySpeaker',
    label: 'Priority Speaker',
    description: 'Highlight and prioritize your voice audio in busy voice channels.',
    category: 'voice',
  },
  {
    key: 'muteVoiceMembers',
    label: 'Mute Members in Voice',
    description: 'Force-mute lower-ranked members in voice channels.',
    category: 'voice',
  },
  {
    key: 'deafenVoiceMembers',
    label: 'Deafen Members in Voice',
    description: 'Server-deafen lower-ranked members inside voice rooms.',
    category: 'voice',
  },
  {
    key: 'disconnectVoiceMembers',
    label: 'Disconnect Members from Voice',
    description: 'Disconnect lower-ranked members from active voice channels.',
    category: 'voice',
  },
  {
    key: 'moveVoiceMembers',
    label: 'Move Members Between Voice Channels',
    description: 'Drag or move members from one voice room to another.',
    category: 'voice',
  },
  {
    key: 'sendInLocked',
    label: 'Speak in Read-Only Channels',
    description: 'Post messages even when a channel is marked read-only.',
    category: 'moderation',
  },
  {
    key: 'manageMessages',
    label: 'Manage Messages',
    description: 'Delete messages posted by any member in text channels.',
    category: 'moderation',
  },
  {
    key: 'pruneMessages',
    label: 'Bulk Purge Messages',
    description: 'Mass-clear message history via purge tools or moderation bots.',
    category: 'moderation',
  },
  {
    key: 'pinMessages',
    label: 'Pin & Unpin Messages',
    description: 'Pin important messages and polls to channels or unpin them.',
    category: 'moderation',
  },
  {
    key: 'manageChannelLocks',
    label: 'Lock & Unlock Channels',
    description: 'Toggle read-only mode and slowmode cooldowns on existing channels.',
    category: 'moderation',
  },
  {
    key: 'createTempChannels',
    label: 'Create Temporary Private Channels',
    description: 'Spin up expiring temporary private rooms for selected roles or members.',
    category: 'moderation',
  },
  {
    key: 'timeoutMembers',
    label: 'Timeout Members',
    description: 'Temporarily mute lower-ranked members from sending messages or polls.',
    category: 'moderation',
  },
  {
    key: 'kickMembers',
    label: 'Kick Members',
    description: 'Remove members with lower roles from this server.',
    category: 'moderation',
  },
  {
    key: 'banMembers',
    label: 'Ban & Unban Members',
    description: 'Permanently ban lower-ranked members from rejoining this server.',
    category: 'moderation',
  },
  {
    key: 'manageNicknames',
    label: 'Manage Member Nicknames',
    description: 'Update or reset display nicknames of lower-ranked members.',
    category: 'moderation',
  },
  {
    key: 'changeOwnNickname',
    label: 'Change Own Nickname',
    description: 'Customize your own server display nickname.',
    category: 'moderation',
  },
  {
    key: 'bypassSlowmode',
    label: 'Bypass Message Cooldown',
    description: 'Send messages without waiting for message cooldown timers.',
    category: 'moderation',
  },
  {
    key: 'bypassAutoMod',
    label: 'Bypass AutoMod',
    description: 'Exempt from banned word filters and anti-spam limits.',
    category: 'moderation',
  },
  {
    key: 'manageChannels',
    label: 'Manage Channels & Dividers',
    description: 'Create, edit, duplicate, reorder, and delete channels or dividers.',
    category: 'admin',
  },
  {
    key: 'manageRoles',
    label: 'Manage Roles',
    description: 'Create, edit, and reorder roles strictly below your highest role.',
    category: 'admin',
  },
  {
    key: 'assignRoles',
    label: 'Assign Lower Member Roles',
    description: 'Add or remove roles strictly below your highest role on members.',
    category: 'admin',
  },
  {
    key: 'manageEmojis',
    label: 'Manage Custom Emojis & Guild Tag',
    description: 'Upload, rename, and remove server custom emojis and guild badges.',
    category: 'admin',
  },
  {
    key: 'manageBots',
    label: 'Manage Server Bots & Slash Commands',
    description: 'Add, authorize, configure, and remove automated bots in this server.',
    category: 'admin',
  },
  {
    key: 'manageWebhooksAndIntegrations',
    label: 'Manage Integrations & Webhooks',
    description: 'Configure external webhooks and automated channel bridges.',
    category: 'admin',
  },
  {
    key: 'manageAutoMod',
    label: 'Manage AutoMod',
    description: 'Configure banned word filters, link blocking, and anti-spam rules.',
    category: 'admin',
  },
  {
    key: 'manageOnboarding',
    label: 'Manage Onboarding',
    description: 'Configure welcome prompts, selectable roles, and starter channels.',
    category: 'admin',
  },
  {
    key: 'manageServerTheme',
    label: 'Manage Server Appearance & Lobby',
    description: 'Edit themes, banners, name styles, and the interactive lobby layout.',
    category: 'admin',
  },
  {
    key: 'viewAuditLogs',
    label: 'View Audit Logs',
    description: 'Inspect moderation actions, channel edits, and bot activity logs.',
    category: 'admin',
  },
  {
    key: 'viewServerInsights',
    label: 'View Server Analytics & Boosts',
    description: 'Access server boost tier metrics and member growth summaries.',
    category: 'admin',
  },
  {
    key: 'manageServer',
    label: 'Manage Server',
    description: 'Customize server overview, branding, privacy, and core settings.',
    category: 'admin',
  },
  {
    key: 'administrator',
    label: 'Administrator',
    description: 'Grants all server, channel, message, AutoMod, bot, and role permissions.',
    category: 'admin',
  },
];

export const DEFAULT_ROLE_PERMISSIONS: ServerRolePermissions = {
  viewChannels: true,
  readMessageHistory: true,
  sendMessages: true,
  replyMessages: true,
  editOwnMessages: true,
  deleteOwnMessages: true,
  addReactions: true,
  useExternalEmojis: true,
  attachFiles: true,
  sendGifsAndStickers: true,
  sendVoiceMessages: true,
  embedLinks: true,
  useRichFormatting: true,
  createPolls: true,
  useSlashCommands: true,
  useBotComponents: true,
  startDuels: true,
  giftStars: true,
  mentionEveryone: false,
  mentionRoles: true,
  createInvites: true,
  connectVoice: true,
  speakVoice: true,
  videoVoice: true,
  screenShareVoice: true,
  useSoundboard: true,
  prioritySpeaker: false,
  muteVoiceMembers: false,
  deafenVoiceMembers: false,
  disconnectVoiceMembers: false,
  moveVoiceMembers: false,
  administrator: false,
  manageServer: false,
  manageServerTheme: false,
  manageRoles: false,
  manageAutoMod: false,
  manageChannels: false,
  manageChannelLocks: false,
  createTempChannels: false,
  manageEmojis: false,
  manageBots: false,
  manageWebhooksAndIntegrations: false,
  manageMessages: false,
  pruneMessages: false,
  pinMessages: false,
  sendInLocked: false,
  assignRoles: false,
  kickMembers: false,
  banMembers: false,
  timeoutMembers: false,
  manageNicknames: false,
  changeOwnNickname: true,
  manageOnboarding: false,
  viewAuditLogs: false,
  viewServerInsights: false,
  bypassSlowmode: false,
  bypassAutoMod: false,
};

export const ALL_TRUE_PERMISSIONS: ServerRolePermissions = {
  viewChannels: true,
  readMessageHistory: true,
  sendMessages: true,
  replyMessages: true,
  editOwnMessages: true,
  deleteOwnMessages: true,
  addReactions: true,
  useExternalEmojis: true,
  attachFiles: true,
  sendGifsAndStickers: true,
  sendVoiceMessages: true,
  embedLinks: true,
  useRichFormatting: true,
  createPolls: true,
  useSlashCommands: true,
  useBotComponents: true,
  startDuels: true,
  giftStars: true,
  mentionEveryone: true,
  mentionRoles: true,
  createInvites: true,
  connectVoice: true,
  speakVoice: true,
  videoVoice: true,
  screenShareVoice: true,
  useSoundboard: true,
  prioritySpeaker: true,
  muteVoiceMembers: true,
  deafenVoiceMembers: true,
  disconnectVoiceMembers: true,
  moveVoiceMembers: true,
  administrator: true,
  manageServer: true,
  manageServerTheme: true,
  manageRoles: true,
  manageAutoMod: true,
  manageChannels: true,
  manageChannelLocks: true,
  createTempChannels: true,
  manageEmojis: true,
  manageBots: true,
  manageWebhooksAndIntegrations: true,
  manageMessages: true,
  pruneMessages: true,
  pinMessages: true,
  sendInLocked: true,
  assignRoles: true,
  kickMembers: true,
  banMembers: true,
  timeoutMembers: true,
  manageNicknames: true,
  changeOwnNickname: true,
  manageOnboarding: true,
  viewAuditLogs: true,
  viewServerInsights: true,
  bypassSlowmode: true,
  bypassAutoMod: true,
};

export const ALL_FALSE_PERMISSIONS: ServerRolePermissions = {
  viewChannels: false,
  readMessageHistory: false,
  sendMessages: false,
  replyMessages: false,
  editOwnMessages: false,
  deleteOwnMessages: false,
  addReactions: false,
  useExternalEmojis: false,
  attachFiles: false,
  sendGifsAndStickers: false,
  sendVoiceMessages: false,
  embedLinks: false,
  useRichFormatting: false,
  createPolls: false,
  useSlashCommands: false,
  useBotComponents: false,
  startDuels: false,
  giftStars: false,
  mentionEveryone: false,
  mentionRoles: false,
  createInvites: false,
  connectVoice: false,
  speakVoice: false,
  videoVoice: false,
  screenShareVoice: false,
  useSoundboard: false,
  prioritySpeaker: false,
  muteVoiceMembers: false,
  deafenVoiceMembers: false,
  disconnectVoiceMembers: false,
  moveVoiceMembers: false,
  administrator: false,
  manageServer: false,
  manageServerTheme: false,
  manageRoles: false,
  manageAutoMod: false,
  manageChannels: false,
  manageChannelLocks: false,
  createTempChannels: false,
  manageEmojis: false,
  manageBots: false,
  manageWebhooksAndIntegrations: false,
  manageMessages: false,
  pruneMessages: false,
  pinMessages: false,
  sendInLocked: false,
  assignRoles: false,
  kickMembers: false,
  banMembers: false,
  timeoutMembers: false,
  manageNicknames: false,
  changeOwnNickname: false,
  manageOnboarding: false,
  viewAuditLogs: false,
  viewServerInsights: false,
  bypassSlowmode: false,
  bypassAutoMod: false,
};

const ALL_PERMISSION_KEYS = Object.keys(
  DEFAULT_ROLE_PERMISSIONS,
) as (keyof ServerRolePermissions)[];

const VALID_ROLE_ICONS: RoleIconId[] = ROLE_ICONS.map((i) => i.id);

export function createDefaultRole(
  position = 0,
  overrides?: Partial<ServerRole>,
): ServerRole {
  const perms: ServerRolePermissions = {
    ...DEFAULT_ROLE_PERMISSIONS,
    ...(overrides?.permissions || {}),
  };

  return {
    id: overrides?.id || `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: overrides?.name?.trim() ? overrides.name.trim().slice(0, 40) : 'New Role',
    icon: VALID_ROLE_ICONS.includes(overrides?.icon as RoleIconId)
      ? (overrides?.icon as RoleIconId)
      : 'none',
    font: overrides?.font || 'sans',
    fillMode: overrides?.fillMode === 'gradient' ? 'gradient' : 'solid',
    colorStart: overrides?.colorStart || '#60a5fa',
    colorMid: overrides?.colorMid || '',
    colorEnd: overrides?.colorEnd || '#a855f7',
    gradientAngle:
      typeof overrides?.gradientAngle === 'number' && !Number.isNaN(overrides.gradientAngle)
        ? overrides.gradientAngle
        : 90,
    animated: Boolean(overrides?.animated),
    glowEnabled: Boolean(overrides?.glowEnabled),
    glowColor: overrides?.glowColor || overrides?.colorStart || '#60a5fa',
    glowIntensity:
      typeof overrides?.glowIntensity === 'number' && !Number.isNaN(overrides.glowIntensity)
        ? Math.max(0, Math.min(32, overrides.glowIntensity))
        : 10,
    letterSpacing:
      typeof overrides?.letterSpacing === 'number' && !Number.isNaN(overrides.letterSpacing)
        ? Math.max(-2, Math.min(6, overrides.letterSpacing))
        : 0,
    textTransform: overrides?.textTransform || 'uppercase',
    italic: Boolean(overrides?.italic),
    hoist: overrides?.hoist !== undefined ? Boolean(overrides.hoist) : true,
    showTag: Boolean(overrides?.showTag),
    autoAssignOnJoin: Boolean(overrides?.autoAssignOnJoin),
    position:
      typeof overrides?.position === 'number' && !Number.isNaN(overrides.position)
        ? overrides.position
        : position,
    permissions: perms,
  };
}

export function normalizeServerRoles(rawRoles: unknown): ServerRole[] {
  if (!rawRoles) return [];
  const rawList = Array.isArray(rawRoles)
    ? rawRoles
    : typeof rawRoles === 'object'
      ? Object.values(rawRoles as Record<string, unknown>)
      : [];

  const list: ServerRole[] = [];
  rawList.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const obj = entry as Partial<ServerRole>;
    list.push(
      createDefaultRole(
        typeof obj.position === 'number' ? obj.position : index,
        obj,
      ),
    );
  });

  list.sort((a, b) => a.position - b.position);
  return list.map((role, idx) => ({ ...role, position: idx }));
}

export function normalizeMemberRoles(rawMap: unknown): Record<string, string[]> {
  if (!rawMap || typeof rawMap !== 'object') return {};
  const result: Record<string, string[]> = {};
  for (const [userId, val] of Object.entries(rawMap as Record<string, unknown>)) {
    if (Array.isArray(val)) {
      const ids = val.filter((v): v is string => typeof v === 'string' && v.length > 0);
      if (ids.length > 0) result[userId] = Array.from(new Set(ids));
    } else if (val && typeof val === 'object') {
      const ids = Object.entries(val as Record<string, unknown>)
        .filter(([, enabled]) => Boolean(enabled))
        .map(([roleId]) => roleId);
      if (ids.length > 0) result[userId] = Array.from(new Set(ids));
    }
  }
  return result;
}

export function buildRoleNamePresentation(role: ServerRole): {
  className: string;
  style: CSSProperties;
} {
  const styleCfg: Partial<ServerTextStyle> = {
    font: role.font,
    fillMode: role.fillMode,
    colorStart: role.colorStart,
    colorMid: role.colorMid,
    colorEnd: role.colorEnd,
    gradientAngle: role.gradientAngle,
    animated: role.animated,
    glowEnabled: role.glowEnabled,
    glowColor: role.glowColor,
    glowIntensity: role.glowIntensity,
    letterSpacing: role.letterSpacing,
    textTransform: role.textTransform || 'uppercase',
    italic: role.italic,
  };
  return buildServerNameTextPresentation(styleCfg);
}

export interface RoleOwnerCheckTarget {
  id: string;
  ownerId?: string | null;
  ownerEmail?: string;
  roles?: ServerRole[];
  memberRoles?: Record<string, string[]>;
}

export function checkIsOwner(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  if (!user || !server) return false;
  if (server.ownerId && user.id === server.ownerId) return true;
  if (!user.email) return false;
  const ownerEmail = (server.ownerEmail || '').trim().toLowerCase();
  if (!ownerEmail) return false;
  return user.email.trim().toLowerCase() === ownerEmail;
}

export function getMemberRoles(
  server: { roles?: ServerRole[]; memberRoles?: Record<string, string[]> } | null | undefined,
  userId: string,
): ServerRole[] {
  if (!server?.roles?.length || !server?.memberRoles) return [];
  const assignedIds = server.memberRoles[userId];
  if (!assignedIds?.length) return [];
  const idSet = new Set(assignedIds);
  return server.roles
    .filter((r) => idSet.has(r.id))
    .sort((a, b) => a.position - b.position);
}

export function getMemberHoistedRole(
  server: { roles?: ServerRole[]; memberRoles?: Record<string, string[]> } | null | undefined,
  userId: string,
): ServerRole | null {
  const roles = getMemberRoles(server, userId);
  return roles.find((r) => r.hoist) ?? null;
}

/**
 * Returns the actor's highest role position index (lower number = higher rank).
 * Server owners have -1 (strictly above position 0). Users with no roles have Infinity.
 */
export function getUserHighestRolePosition(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): number {
  if (!user || !server) return Infinity;
  if (checkIsOwner(user, server)) return -1;
  const roles = getMemberRoles(server, user.id);
  if (roles.length === 0) return Infinity;
  return roles[0].position;
}

/**
 * Returns the highest role position index (lower number = higher rank) held by any target userId.
 */
export function getMemberHighestRolePosition(
  server: RoleOwnerCheckTarget | null | undefined,
  userId: string,
  targetUser?: UserProfile | null,
): number {
  if (!server || !userId) return Infinity;
  if (server.ownerId && userId === server.ownerId) return -1;
  if (targetUser && checkIsOwner(targetUser, server)) return -1;
  const roles = getMemberRoles(server, userId);
  if (roles.length === 0) return Infinity;
  return roles[0].position;
}

/**
 * True if actingUser can edit/assign/remove a role at `role.position` under Discord hierarchy.
 * Non-owners can ONLY manage roles strictly BELOW their own highest role (`role.position > actorHighestPos`).
 */
export function isRoleBelowActor(
  actingUser: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  rolePosition: number,
): boolean {
  if (!actingUser || !server) return false;
  if (checkIsOwner(actingUser, server) || isAdminUser(actingUser)) return true;
  const rankPerms = getUserGlobalRankPermissions(actingUser);
  if (rankPerms.fullAccessAnyServer || rankPerms.manageRolesAnyServer) return true;
  const actorPos = getUserHighestRolePosition(actingUser, server);
  if (!Number.isFinite(actorPos)) return false;
  return rolePosition > actorPos;
}

export function canAssignSpecificRole(
  actingUser: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  role: Pick<ServerRole, 'position'> | null | undefined,
): boolean {
  if (!actingUser || !server || !role) return false;
  if (checkIsOwner(actingUser, server) || isAdminUser(actingUser)) return true;
  const rankPerms = getUserGlobalRankPermissions(actingUser);
  if (rankPerms.fullAccessAnyServer || rankPerms.manageRolesAnyServer) return true;
  if (!canAssignRoles(actingUser, server)) return false;
  return isRoleBelowActor(actingUser, server, role.position);
}

export function canManageSpecificRoleDefinition(
  actingUser: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  role: Pick<ServerRole, 'position'> | null | undefined,
): boolean {
  if (!actingUser || !server || !role) return false;
  if (checkIsOwner(actingUser, server) || isAdminUser(actingUser)) return true;
  const rankPerms = getUserGlobalRankPermissions(actingUser);
  if (rankPerms.fullAccessAnyServer || rankPerms.manageRolesAnyServer) return true;
  if (!canManageRoles(actingUser, server)) return false;
  return isRoleBelowActor(actingUser, server, role.position);
}

export function canActOnMemberHierarchy(
  actingUser: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  targetUserId: string,
  targetUser?: UserProfile | null,
): boolean {
  if (!actingUser || !server || !targetUserId) return false;
  if (targetUser && isSuperAdmin(targetUser) && !isSuperAdmin(actingUser)) return false;
  if (isSuperAdmin(actingUser)) return true;
  if (actingUser.id === targetUserId) return true;

  if (isAdminUser(actingUser)) {
    return targetUser ? !isAdminUser(targetUser) : true;
  }

  const actorGlobal = getUserGlobalHierarchyLevel(actingUser);
  const targetGlobal = getUserGlobalHierarchyLevel(targetUser);
  if (actorGlobal > 0) {
    return actorGlobal > targetGlobal;
  }

  if (checkIsOwner(actingUser, server)) return targetGlobal === 0;
  if (targetGlobal > 0 || (targetUser && isAdminUser(targetUser))) return false;
  if (server.ownerId && targetUserId === server.ownerId) return false;
  if (targetUser && checkIsOwner(targetUser, server)) return false;

  const actorPos = getUserHighestRolePosition(actingUser, server);
  if (!Number.isFinite(actorPos)) return false;
  const targetPos = getMemberHighestRolePosition(server, targetUserId, targetUser);
  return actorPos < targetPos;
}

export const STAFF_ROLE_PERMISSION_KEYS: (keyof ServerRolePermissions)[] = [
  'administrator',
  'manageServer',
  'manageServerTheme',
  'manageRoles',
  'manageAutoMod',
  'manageChannels',
  'manageChannelLocks',
  'createTempChannels',
  'manageEmojis',
  'manageBots',
  'manageWebhooksAndIntegrations',
  'manageMessages',
  'pruneMessages',
  'pinMessages',
  'sendInLocked',
  'assignRoles',
  'kickMembers',
  'banMembers',
  'timeoutMembers',
  'manageNicknames',
  'manageOnboarding',
  'viewAuditLogs',
  'viewServerInsights',
  'bypassAutoMod',
  'bypassSlowmode',
  'mentionEveryone',
  'prioritySpeaker',
  'muteVoiceMembers',
  'deafenVoiceMembers',
  'disconnectVoiceMembers',
  'moveVoiceMembers',
];

export const RESERVED_STAFF_ROLE_NAMES = new Set([
  'owner',
  'co-owner',
  'coowner',
  'co owner',
  'founder',
  'admin',
  'administrator',
  'super admin',
  'superadmin',
  'staff',
  'moderator',
  'mod',
  'sr mod',
  'head mod',
  'head admin',
  'trial mod',
  'helper',
]);

export function isReservedStaffRoleName(name: string | null | undefined): boolean {
  if (!name) return false;
  const clean = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return RESERVED_STAFF_ROLE_NAMES.has(clean);
}

/**
 * Roles containing moderation/admin privileges cannot be self-assigned via Onboarding or granted by Bots.
 */
export function isPrivilegedStaffRole(role: ServerRole | null | undefined): boolean {
  if (!role) return false;
  const p = role.permissions;
  return STAFF_ROLE_PERMISSION_KEYS.some((key) => Boolean(p?.[key]));
}

export function isBotRestrictedStaffRole(role: ServerRole | null | undefined): boolean {
  if (!role) return false;
  return isPrivilegedStaffRole(role) || isReservedStaffRoleName(role.name);
}

export function sanitizeBotCreatedRolePermissions(
  raw?: Partial<ServerRolePermissions> | null,
): ServerRolePermissions {
  const merged: ServerRolePermissions = {
    ...DEFAULT_ROLE_PERMISSIONS,
    ...(raw || {}),
  };
  for (const key of STAFF_ROLE_PERMISSION_KEYS) {
    merged[key] = false;
  }
  return merged;
}

export function getUserServerPermissions(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): ServerRolePermissions {
  if (!user || !server) {
    return { ...ALL_FALSE_PERMISSIONS };
  }
  if (checkIsOwner(user, server) || isAdminUser(user)) {
    return { ...ALL_TRUE_PERMISSIONS };
  }
  const rankPerms = getUserGlobalRankPermissions(user);
  if (rankPerms.fullAccessAnyServer) {
    return { ...ALL_TRUE_PERMISSIONS };
  }

  const roles = getMemberRoles(server, user.id);
  const merged: ServerRolePermissions =
    roles.length === 0 ? { ...DEFAULT_ROLE_PERMISSIONS } : { ...ALL_FALSE_PERMISSIONS };

  for (const role of roles) {
    if (role.permissions.administrator) {
      return { ...ALL_TRUE_PERMISSIONS };
    }
    for (const k of ALL_PERMISSION_KEYS) {
      if (role.permissions[k]) {
        merged[k] = true;
      }
    }
  }

  if (rankPerms.muteAnyServer) merged.timeoutMembers = true;
  if (rankPerms.deleteAnyMessage) merged.manageMessages = true;
  if (rankPerms.pinAnyMessage) merged.pinMessages = true;
  if (rankPerms.kickAnyServer) merged.kickMembers = true;
  if (rankPerms.manageChannelsAnyServer) merged.manageChannels = true;
  if (rankPerms.manageServerAnyServer) merged.manageServer = true;
  if (rankPerms.manageRolesAnyServer) {
    merged.manageRoles = true;
    merged.assignRoles = true;
  }
  if (rankPerms.manageAutoModAnyServer) merged.manageAutoMod = true;
  if (rankPerms.speakInLockedAnyServer) merged.sendInLocked = true;
  if (rankPerms.bypassSlowmodeAnyServer) merged.bypassSlowmode = true;
  if (rankPerms.bypassAutoModAnyServer) merged.bypassAutoMod = true;
  if (rankPerms.viewPrivateChannelsAnyServer) merged.viewChannels = true;

  return merged;
}

export function canViewChannels(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.viewChannels;
}

export function canSendMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.sendMessages;
}

export function canReplyMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.replyMessages;
}

export function canAddReactions(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.addReactions;
}

export function canAttachFiles(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.attachFiles;
}

export function canEmbedLinks(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.embedLinks;
}

export function canCreatePolls(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.createPolls;
}

export function canUseSlashCommands(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.useSlashCommands;
}

export function canMentionEveryone(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.mentionEveryone;
}

export function canBypassSlowmode(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.bypassSlowmode;
}

export function canBypassAutoMod(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.bypassAutoMod;
}

export interface ChannelOverwriteOption {
  key: ChannelPermissionKey;
  label: string;
  description: string;
}

export const TEXT_CHANNEL_OVERWRITE_ITEMS: ChannelOverwriteOption[] = [
  {
    key: 'viewChannel',
    label: 'View Channel',
    description: 'Allow or deny seeing this channel in the sidebar.',
  },
  {
    key: 'readMessageHistory',
    label: 'Read Message History',
    description: 'Allow or deny viewing older messages in this channel.',
  },
  {
    key: 'sendMessages',
    label: 'Send Messages',
    description: 'Allow or deny sending messages in this channel.',
  },
  {
    key: 'replyMessages',
    label: 'Reply to Messages',
    description: 'Allow or deny replying to messages here.',
  },
  {
    key: 'editOwnMessages',
    label: 'Edit Own Messages',
    description: 'Allow or deny editing your own messages here.',
  },
  {
    key: 'deleteOwnMessages',
    label: 'Delete Own Messages',
    description: 'Allow or deny deleting your own messages here.',
  },
  {
    key: 'addReactions',
    label: 'Add Reactions',
    description: 'Allow or deny reacting to messages with emojis.',
  },
  {
    key: 'useExternalEmojis',
    label: 'Use Custom Emojis',
    description: 'Allow or deny using custom emojis in this channel.',
  },
  {
    key: 'attachFiles',
    label: 'Attach Images & Videos',
    description: 'Allow or deny uploading media files here.',
  },
  {
    key: 'sendGifsAndStickers',
    label: 'Send GIFs & Web Images',
    description: 'Allow or deny sending GIFs and image search results here.',
  },
  {
    key: 'sendVoiceMessages',
    label: 'Send Voice Notes',
    description: 'Allow or deny recording and posting voice notes here.',
  },
  {
    key: 'embedLinks',
    label: 'Embed Links',
    description: 'Allow or deny posting clickable rich links here.',
  },
  {
    key: 'useRichFormatting',
    label: 'Rich Formatting & Spoilers',
    description: 'Allow or deny markdown formatting, code blocks, and spoilers.',
  },
  {
    key: 'createPolls',
    label: 'Create Polls',
    description: 'Allow or deny creating interactive polls here.',
  },
  {
    key: 'useSlashCommands',
    label: 'Use Slash Commands',
    description: 'Allow or deny running slash commands here.',
  },
  {
    key: 'useBotComponents',
    label: 'Interact With Bot Buttons & Menus',
    description: 'Allow or deny clicking bot UI buttons and dropdowns here.',
  },
  {
    key: 'startDuels',
    label: 'Start 1v1 Chat Duels',
    description: 'Allow or deny challenging members to 1v1 minigame duels here.',
  },
  {
    key: 'mentionEveryone',
    label: 'Mention @everyone & @here',
    description: 'Allow or deny pinging @everyone and @here in this channel.',
  },
  {
    key: 'mentionRoles',
    label: 'Mention Roles',
    description: 'Allow or deny pinging server roles in this channel.',
  },
  {
    key: 'sendInLocked',
    label: 'Speak When Read-Only',
    description: 'Bypass read-only lock specifically in this channel.',
  },
  {
    key: 'manageMessages',
    label: 'Manage Messages',
    description: 'Allow or deny deleting others’ messages in this channel.',
  },
  {
    key: 'pinMessages',
    label: 'Pin & Unpin Messages',
    description: 'Allow or deny pinning messages in this channel.',
  },
  {
    key: 'manageChannel',
    label: 'Manage This Channel',
    description: 'Allow or deny editing channel topic, slowmode, or lock status.',
  },
];

export const VOICE_CHANNEL_OVERWRITE_ITEMS: ChannelOverwriteOption[] = [
  {
    key: 'viewChannel',
    label: 'View Voice Channel',
    description: 'Allow or deny seeing this voice channel in the sidebar.',
  },
  {
    key: 'connectVoice',
    label: 'Connect',
    description: 'Allow or deny joining this voice channel.',
  },
  {
    key: 'speakVoice',
    label: 'Speak',
    description: 'Allow or deny speaking with a microphone here.',
  },
  {
    key: 'videoVoice',
    label: 'Camera Video',
    description: 'Allow or deny turning on camera video here.',
  },
  {
    key: 'screenShareVoice',
    label: 'Share Screen',
    description: 'Allow or deny sharing screen or streaming here.',
  },
  {
    key: 'useSoundboard',
    label: 'Use Soundboard',
    description: 'Allow or deny triggering soundboard clips in this voice room.',
  },
  {
    key: 'prioritySpeaker',
    label: 'Priority Speaker',
    description: 'Prioritize voice volume when speaking in this room.',
  },
  {
    key: 'muteVoiceMembers',
    label: 'Mute Members',
    description: 'Allow or deny force-muting other members in this voice room.',
  },
  {
    key: 'deafenVoiceMembers',
    label: 'Deafen Members',
    description: 'Allow or deny server-deafening members in this voice room.',
  },
  {
    key: 'disconnectVoiceMembers',
    label: 'Disconnect Members',
    description: 'Allow or deny disconnecting members from this voice room.',
  },
  {
    key: 'moveVoiceMembers',
    label: 'Move Members',
    description: 'Allow or deny moving members out of this voice room.',
  },
  {
    key: 'sendMessages',
    label: 'Send Voice Chat Messages',
    description: 'Allow or deny typing in the integrated voice chat pane.',
  },
  {
    key: 'attachFiles',
    label: 'Attach Files in Voice Chat',
    description: 'Allow or deny uploading images/videos in voice chat.',
  },
  {
    key: 'sendGifsAndStickers',
    label: 'Send GIFs in Voice Chat',
    description: 'Allow or deny sending GIFs in the voice chat pane.',
  },
  {
    key: 'addReactions',
    label: 'Add Reactions in Voice Chat',
    description: 'Allow or deny reacting to messages in voice chat.',
  },
  {
    key: 'useBotComponents',
    label: 'Use Bot UI in Voice Chat',
    description: 'Allow or deny clicking bot buttons and menus in voice chat.',
  },
  {
    key: 'manageMessages',
    label: 'Manage Voice Chat Messages',
    description: 'Allow or deny deleting others’ messages in voice chat.',
  },
];

type ChannelWithOverwrites = Pick<
  ServerChannelItem,
  | 'locked'
  | 'isPrivate'
  | 'isTemporary'
  | 'expiresAt'
  | 'allowedRoleIds'
  | 'allowedUserIds'
  | 'deniedRoleIds'
  | 'roleOverwrites'
  | 'userOverwrites'
>;

export function isTempChannelExpired(
  channel: Pick<ServerChannelItem, 'isTemporary' | 'expiresAt'> | null | undefined,
): boolean {
  return Boolean(
    channel?.isTemporary &&
      typeof channel.expiresAt === 'number' &&
      channel.expiresAt > 0 &&
      channel.expiresAt <= Date.now(),
  );
}

export function resolveChannelPermission(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
  key: ChannelPermissionKey,
  basePermValue: boolean,
): boolean {
  if (!user || !server || !channel) return false;
  if (checkIsOwner(user, server) || isAdminUser(user)) return true;

  const rankPerms = getUserGlobalRankPermissions(user);
  if (rankPerms.fullAccessAnyServer) return true;

  const perms = getUserServerPermissions(user, server);
  if (perms.administrator) return true;

  const userOverride = channel.userOverwrites?.[user.id]?.[key];
  if (typeof userOverride === 'boolean') {
    return userOverride;
  }

  const userRoleIds = server.memberRoles?.[user.id] || [];
  let roleAllows = false;
  let roleDenies = false;
  for (const rid of userRoleIds) {
    const val = channel.roleOverwrites?.[rid]?.[key];
    if (val === true) roleAllows = true;
    else if (val === false) roleDenies = true;
  }
  if (roleAllows) return true;
  if (roleDenies) return false;

  return basePermValue;
}

export function canUserViewChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!user || !server || !channel) return false;
  if (isTempChannelExpired(channel)) return false;
  if (checkIsOwner(user, server) || isAdminUser(user)) return true;

  const rankPerms = getUserGlobalRankPermissions(user);
  if (rankPerms.fullAccessAnyServer || rankPerms.viewPrivateChannelsAnyServer) {
    return true;
  }

  const perms = getUserServerPermissions(user, server);
  if (perms.administrator) return true;

  const userViewOverwrite = channel.userOverwrites?.[user.id]?.viewChannel;
  if (typeof userViewOverwrite === 'boolean') {
    return userViewOverwrite;
  }

  const userRoleIds = server.memberRoles?.[user.id] || [];
  let roleViewAllow = false;
  let roleViewDeny = false;
  for (const rid of userRoleIds) {
    const ov = channel.roleOverwrites?.[rid]?.viewChannel;
    if (ov === true) roleViewAllow = true;
    else if (ov === false) roleViewDeny = true;
  }

  if (
    !roleViewAllow &&
    channel.deniedRoleIds &&
    channel.deniedRoleIds.length > 0 &&
    userRoleIds.some((rid) => channel.deniedRoleIds!.includes(rid))
  ) {
    return false;
  }

  if (roleViewAllow) return true;
  if (roleViewDeny) return false;

  if (!perms.viewChannels) return false;

  if (channel.isPrivate) {
    const allowedByUser = Boolean(channel.allowedUserIds?.includes(user.id));
    const allowedByRole = Boolean(
      channel.allowedRoleIds &&
        channel.allowedRoleIds.length > 0 &&
        userRoleIds.some((rid) => channel.allowedRoleIds!.includes(rid)),
    );
    return allowedByUser || allowedByRole;
  }

  return true;
}

export function canUserSendInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canSendMessages(user, server);
  const p = getUserServerPermissions(user, server);
  const canSendBase = resolveChannelPermission(
    user,
    server,
    channel,
    'sendMessages',
    p.administrator || p.sendMessages,
  );
  if (!canSendBase) return false;
  if (!channel.locked) return true;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'sendInLocked',
    p.administrator || p.sendInLocked,
  );
}

export function canUserReplyInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canReplyMessages(user, server);
  if (!canUserSendInChannel(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'replyMessages',
    p.administrator || p.replyMessages,
  );
}

export function canUserReactInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canAddReactions(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'addReactions',
    p.administrator || p.addReactions,
  );
}

export function canUserAttachInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canAttachFiles(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'attachFiles',
    p.administrator || p.attachFiles,
  );
}

export function canUserEmbedLinksInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canEmbedLinks(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'embedLinks',
    p.administrator || p.embedLinks,
  );
}

export function canUserCreatePollsInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canCreatePolls(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'createPolls',
    p.administrator || p.createPolls,
  );
}

export function canUserUseSlashInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canUseSlashCommands(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'useSlashCommands',
    p.administrator || p.useSlashCommands,
  );
}

export function canUserMentionEveryoneInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canMentionEveryone(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'mentionEveryone',
    p.administrator || p.mentionEveryone,
  );
}

export function canUserManageMessagesInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canManageMessages(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'manageMessages',
    p.administrator || p.manageMessages,
  );
}

export function canUserPinMessagesInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!channel) return canPinMessages(user, server);
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'pinMessages',
    p.administrator || p.pinMessages,
  );
}

export function canUserConnectVoice(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!canUserViewChannel(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'connectVoice',
    p.administrator || p.connectVoice,
  );
}

export function canUserSpeakInVoice(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!canUserConnectVoice(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'speakVoice',
    p.administrator || p.speakVoice,
  );
}

export function canUserVideoInVoice(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!canUserConnectVoice(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'videoVoice',
    p.administrator || p.videoVoice,
  );
}

export function canUserScreenShareInVoice(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!canUserConnectVoice(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'screenShareVoice',
    p.administrator || p.screenShareVoice,
  );
}

export function canUserMuteVoiceMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'muteVoiceMembers',
    p.administrator || p.muteVoiceMembers,
  );
}

export function canUserDisconnectVoiceMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'disconnectVoiceMembers',
    p.administrator || p.disconnectVoiceMembers,
  );
}

export function canEditOwnMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.editOwnMessages;
}

export function canDeleteOwnMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.deleteOwnMessages;
}

export function canManageServer(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageServer;
}

export function canManageRoles(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageRoles || p.manageServer;
}

export function canManageAutoMod(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageAutoMod || p.manageServer;
}

export function canAccessServerSettings(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return (
    p.administrator ||
    p.manageServer ||
    p.manageServerTheme ||
    p.manageRoles ||
    p.manageChannels ||
    p.manageEmojis ||
    p.manageBots ||
    p.manageOnboarding ||
    p.manageAutoMod
  );
}

export function canManageOnboarding(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageOnboarding || p.manageServer;
}

export function canManageChannels(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageChannels;
}

export function canManageMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageMessages;
}

export function canPinMessages(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.pinMessages;
}

export function canSendInLocked(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.sendInLocked;
}

export function canAssignRoles(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.assignRoles || p.manageRoles || p.manageServer;
}

export function canKickMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.kickMembers;
}

export function canBanMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.banMembers;
}

export function canTimeoutMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.timeoutMembers;
}

export function canUserReadHistoryInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.readMessageHistory;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'readMessageHistory',
    p.administrator || p.readMessageHistory,
  );
}

export function canUserSendGifsInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.sendGifsAndStickers;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'sendGifsAndStickers',
    p.administrator || p.sendGifsAndStickers,
  );
}

export function canUserSendVoiceInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.sendVoiceMessages;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'sendVoiceMessages',
    p.administrator || p.sendVoiceMessages,
  );
}

export function canUserUseExternalEmojisInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.useExternalEmojis;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'useExternalEmojis',
    p.administrator || p.useExternalEmojis,
  );
}

export function canUserUseBotComponentsInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.useBotComponents;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'useBotComponents',
    p.administrator || p.useBotComponents,
  );
}

export function canUserStartDuelsInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.startDuels;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'startDuels',
    p.administrator || p.startDuels,
  );
}

export function canUserUseRichFormattingInChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.useRichFormatting;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'useRichFormatting',
    p.administrator || p.useRichFormatting,
  );
}

export function canUserUseSoundboardInVoice(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  if (!canUserConnectVoice(user, server, channel)) return false;
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'useSoundboard',
    p.administrator || p.useSoundboard,
  );
}

export function canUserDeafenVoiceMembers(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return resolveChannelPermission(
    user,
    server,
    channel,
    'deafenVoiceMembers',
    p.administrator || p.deafenVoiceMembers,
  );
}

export function canManageEmojis(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageEmojis || p.manageServer;
}

export function canManageBots(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageBots || p.manageServer;
}

export function canManageServerTheme(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.manageServerTheme || p.manageServer;
}

export function canCreateTempChannels(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  return p.administrator || p.createTempChannels || p.manageChannels;
}

export function canUserManageSingleChannel(
  user: UserProfile | null | undefined,
  server: RoleOwnerCheckTarget | null | undefined,
  channel: ChannelWithOverwrites | null | undefined,
): boolean {
  const p = getUserServerPermissions(user, server);
  if (!channel) return p.administrator || p.manageChannels;
  return resolveChannelPermission(
    user,
    server,
    channel,
    'manageChannel',
    p.administrator || p.manageChannels || p.manageChannelLocks,
  );
}
