import {
  dbGet,
  dbLimitToLast,
  dbOnValue,
  dbQuery,
  dbRef,
  dbRemove,
  dbRunTransaction,
  dbSet,
  dbUpdate,
} from './rtdb';
import { normalizeUserProfile, type UserProfile } from './storage';
import {
  createDefaultChannelItem,
  createDefaultDividerItem,
  isServerOwner,
  isTalkyHqName,
  normalizeServerProfile,
  type PresenceRecord,
  type ServerProfile,
} from './servers';
import {
  DEFAULT_ROLE_PERMISSIONS,
  STAFF_ROLE_PERMISSION_KEYS,
  checkIsOwner,
  createDefaultRole,
  isBotRestrictedStaffRole,
  isReservedStaffRoleName,
  isTempChannelExpired,
  sanitizeBotCreatedRolePermissions,
  type ServerRole,
  type ServerRolePermissions,
} from './roles';
import {
  type ChannelKind,
  type ChannelPermissionKey,
  type ChannelPermissionOverwrite,
  type ServerChannelItem,
  type ServerDividerItem,
} from './serverStyles';
import {
  sendChannelMessage,
  updateChannelMessagePayload,
  type BotComponentRow,
  type BotEmbedFooter,
  type BotMessageButton,
  type BotMessageEmbed,
  type BotMessageSelect,
  type BotMessageSelectOption,
  type ChannelMessage,
  type MessageAttachment,
  type MessageMentions,
  type MessagePoll,
  type MessageReplyRef,
} from './messages';
import {
  DM_SERVER_ID,
  openOrCreateDmThread,
  recordDmMessageActivity,
} from './social';
import {
  searchGifs,
  searchWebImages,
  type GifSearchItem,
  type WebImageSearchResult,
} from './mediaSearch';
import {
  buildCustomReactionKey,
  getCustomEmojiByShortcode,
  parseCustomReactionKey,
} from './emojis';
import { awardUserXp } from './xp';
import { DEFAULT_STARTING_STARS } from './storage';

export type BotCommandOptionType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'choice'
  | 'user'
  | 'channel'
  | 'role';

export type BotCommandOptionChoice = string | { name: string; value: string };

export interface BotCommandOption {
  name: string;
  description?: string;
  type?: BotCommandOptionType;
  required?: boolean;
  choices?: BotCommandOptionChoice[];
  placeholder?: string;
  defaultValue?: string;
}

export interface BotReactionRoleRule {
  id: string;
  emoji: string;
  roleId?: string;
  roleName: string;
}

export interface BotReactionRoleConfig {
  botId: string;
  ownerId: string;
  enabled: boolean;
  mode: 'panels' | 'all';
  panelMessageIds?: Record<string, boolean>;
  rules: BotReactionRoleRule[];
  updatedAt: number;
}

export interface BotCommandMeta {
  name: string;
  description: string;
  usage?: string;
  aliases?: string[];
  options?: BotCommandOption[];
}

export interface BotScriptRecord {
  botId: string;
  ownerId: string;
  enabled: boolean;
  prefix: string;
  code: string;
  commands: BotCommandMeta[];
  events: string[];
  updatedAt: number;
  lastRunAt?: number;
  lastError?: string | null;
}

export interface BotLogEntry {
  id: string;
  botId: string;
  level: 'info' | 'warn' | 'error';
  message: string;
  timestamp: number;
}

export interface ServerBotSlashCommand {
  botId: string;
  botName: string;
  botUsername: string;
  botAvatarUrl: string | null;
  botAvatarColor: string;
  prefix: string;
  name: string;
  description: string;
  usage?: string;
  options?: BotCommandOption[];
}

export type BotEventName =
  | 'ready'
  | 'message'
  | 'messageCreate'
  | 'messageDelete'
  | 'reactionAdd'
  | 'reactionRemove'
  | 'memberJoin'
  | 'memberLeave'
  | 'command'
  | 'buttonClick'
  | 'selectMenu'
  | 'interaction'
  | 'channelCreate'
  | 'channelDelete'
  | 'channelExpire'
  | 'error';

export interface BotMessageSendOptions {
  content?: string;
  reply?: boolean;
  replyTo?: MessageReplyRef | string | null;
  attachments?: MessageAttachment[];
  mentions?: MessageMentions;
  poll?: MessagePoll;
  embeds?: BotMessageEmbed[];
  components?: BotComponentRow[];
  pin?: boolean;
}

export type BotSelectOption = BotMessageSelectOption;

export interface BotUiEmbedInput extends Omit<BotMessageEmbed, 'footer'> {
  imageUrl?: string;
  thumbnailUrl?: string;
  footer?: string | BotEmbedFooter;
}

export interface BotUiButtonInput extends Partial<BotMessageButton> {
  id?: string;
}

export interface BotUiSelectInput extends Partial<BotMessageSelect> {
  id?: string;
}

export interface BotUiBuilders {
  embed: (input?: BotUiEmbedInput) => BotMessageEmbed;
  button: (
    idOrInput: string | BotUiButtonInput,
    label?: string,
    style?: BotMessageButton['style'],
    extra?: Partial<BotMessageButton>,
  ) => BotMessageButton;
  select: (
    idOrInput: string | BotUiSelectInput,
    placeholderOrOptions?: string | BotSelectOption[],
    maybeOptions?: BotSelectOption[],
  ) => BotMessageSelect;
  option: (
    label: string,
    value?: string,
    extra?: { description?: string; emoji?: string; default?: boolean },
  ) => BotSelectOption;
  row: (...items: Array<BotMessageButton | BotMessageSelect>) => BotComponentRow;
  actionRow: (...items: Array<BotMessageButton | BotMessageSelect>) => BotComponentRow;
}

export interface BotContextDb {
  get: <T = unknown>(key: string, defaultValue?: T) => Promise<T>;
  set: (key: string, value: unknown) => Promise<void>;
  incr: (key: string, delta?: number) => Promise<number>;
  delete: (key: string) => Promise<void>;
  has: (key: string) => Promise<boolean>;
  keys: (prefix?: string) => Promise<string[]>;
  push: <T = unknown>(key: string, item: T, maxItems?: number) => Promise<T[]>;
  add: <T = unknown>(key: string, item: T, maxItems?: number) => Promise<T[]>;
  deletePrefix: (prefix: string) => Promise<number>;
  all: () => Promise<Record<string, unknown>>;
}

export interface BotTempChannelInput {
  name: string;
  duration?: number | string;
  ttlSeconds?: number;
  tempSeconds?: number;
  expiresIn?: number | string;
  expiresAt?: number;
  kind?: ChannelKind;
  type?: ChannelKind;
  topic?: string;
  welcomeMessage?: string;
  private?: boolean;
  isPrivate?: boolean;
  includeInvokingUser?: boolean;
  allowedUsers?: Array<string | UserProfile>;
  allowedRoles?: Array<string | ServerRole>;
  deniedRoles?: Array<string | ServerRole>;
  roleOverwrites?: Record<string, ChannelPermissionOverwrite>;
  userOverwrites?: Record<string, ChannelPermissionOverwrite>;
  reason?: string;
  badgeText?: string;
  badgeColor?: string;
  afterSection?: string;
  categoryName?: string;
  slowmodeSeconds?: number;
  locked?: boolean;
  initialMessage?: string | BotMessageSendOptions;
}

export interface BotChannelAccessInput {
  private?: boolean;
  isPrivate?: boolean;
  allowedUsers?: Array<string | UserProfile>;
  allowedRoles?: Array<string | ServerRole>;
  deniedRoles?: Array<string | ServerRole>;
  roleOverwrites?: Record<string, ChannelPermissionOverwrite>;
  userOverwrites?: Record<string, ChannelPermissionOverwrite>;
}

export interface BotChannelPermsInput {
  channel?: string;
  role?: string | ServerRole;
  user?: string | UserProfile;
  everyone?: boolean;
  permissions: ChannelPermissionOverwrite;
  merge?: boolean;
}

export interface BotRolePatchInput
  extends Omit<Partial<ServerRole>, 'permissions'> {
  color?: string;
  permissions?: Partial<ServerRolePermissions>;
  perms?: Partial<ServerRolePermissions>;
  mergePermissions?: boolean;
}

export interface BotContext {
  event: BotEventName;
  bot: UserProfile;
  server: ServerProfile | null;
  channel: ServerChannelItem | null;
  message: ChannelMessage | null;
  user: UserProfile | null;
  author: UserProfile | null;
  member: UserProfile | null;
  emoji: string | null;
  emojiMatches: (...candidates: string[]) => boolean;
  command: string | null;
  prefix: string;
  args: string[];
  rawArgs: string;
  options: Record<string, string>;
  fields: Record<string, string>;
  customId: string | null;
  interactionType: 'button' | 'select' | null;
  values: string[];
  value: string | null;
  ui: BotUiBuilders;
  mentions: {
    everyone: boolean;
    userIds: string[];
    users: UserProfile[];
    firstUser: UserProfile | null;
  };
  isBot: boolean;
  isOwner: boolean;
  db: BotContextDb;
  getOption: (name: string, fallback?: string) => string;
  getString: (name: string, fallback?: string) => string;
  getNumber: (name: string, fallback?: number) => number | null;
  getBoolean: (name: string, fallback?: boolean) => boolean;
  getUser: (name?: string) => Promise<UserProfile | null>;
  getChannel: (name?: string) => ServerChannelItem | null;
  getRole: (name?: string) => ServerRole | null;
  reply: (textOrOpts: string | BotMessageSendOptions) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  send: (textOrOpts: string | BotMessageSendOptions) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendTo: (
    channelIdOrName: string,
    textOrOpts: string | BotMessageSendOptions,
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendEmbed: (
    embed: BotMessageEmbed | BotMessageEmbed[],
    contentOrOpts?: string | (Omit<BotMessageSendOptions, 'embeds'> & { channel?: string }),
    maybeOpts?: Omit<BotMessageSendOptions, 'embeds'> & { channel?: string },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendUI: (
    opts: BotMessageSendOptions & { channel?: string },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  replyUI: (
    opts: BotMessageSendOptions,
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  updateMessage: (
    patch: string | Partial<Pick<ChannelMessage, 'content' | 'embeds' | 'components' | 'attachments'>>,
    messageId?: string,
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  deferUpdate: () => Promise<{ ok: boolean }>;
  sendPoll: (
    question: string,
    options: Array<string | { text: string; emoji?: string }>,
    opts?: { allowMultiple?: boolean; durationHours?: number; content?: string; pin?: boolean; channel?: string },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  searchGifs: (query?: string, limit?: number) => Promise<GifSearchItem[]>;
  sendGif: (
    query?: string,
    caption?: string,
    opts?: { channel?: string; reply?: boolean; embeds?: BotMessageEmbed[]; components?: BotComponentRow[] },
  ) => Promise<{ ok: boolean; messageId?: string; gifUrl?: string; error?: string }>;
  searchImages: (query: string, limit?: number) => Promise<WebImageSearchResult[]>;
  sendWebImage: (
    query: string,
    caption?: string,
    opts?: { channel?: string; reply?: boolean; embeds?: BotMessageEmbed[]; components?: BotComponentRow[] },
  ) => Promise<{ ok: boolean; messageId?: string; imageUrl?: string; error?: string }>;
  sendImage: (
    imageUrl: string | string[],
    caption?: string,
    opts?: { channel?: string; reply?: boolean; embeds?: BotMessageEmbed[]; components?: BotComponentRow[] },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendImages: (
    imageUrls: string[],
    caption?: string,
    opts?: { channel?: string; reply?: boolean; embeds?: BotMessageEmbed[]; components?: BotComponentRow[] },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  edit: (newContent: string, messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  delete: (messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  bulkDelete: (count?: number, channelIdOrName?: string) => Promise<{ ok: boolean; deleted: number; error?: string }>;
  fetchMessages: (limit?: number, channelIdOrName?: string) => Promise<ChannelMessage[]>;
  pin: (messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; pinned?: boolean; error?: string }>;
  react: (emoji: string, messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  unreact: (emoji: string, messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  dm: (
    targetUserOrId: string | UserProfile,
    textOrOpts: string | BotMessageSendOptions,
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  addRole: (roleIdOrName: string, targetUser?: string | UserProfile) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  removeRole: (roleIdOrName: string, targetUser?: string | UserProfile) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  toggleRole: (roleIdOrName: string, targetUser?: string | UserProfile) => Promise<{ ok: boolean; added?: boolean; role?: ServerRole; error?: string }>;
  hasRole: (roleIdOrName: string, targetUser?: string | UserProfile) => Promise<boolean>;
  getMemberRoles: (targetUser?: string | UserProfile) => Promise<ServerRole[]>;
  createRole: (
    input: BotRolePatchInput & { name: string },
  ) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  updateRole: (
    roleIdOrName: string,
    patch: BotRolePatchInput,
  ) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  editRole: (
    roleIdOrName: string,
    patch: BotRolePatchInput,
  ) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  setRolePerms: (
    roleIdOrName: string,
    permissions: Partial<ServerRolePermissions>,
    opts?: { merge?: boolean },
  ) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  setRolePermissions: (
    roleIdOrName: string,
    permissions: Partial<ServerRolePermissions>,
    opts?: { merge?: boolean },
  ) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  deleteRole: (roleIdOrName: string) => Promise<{ ok: boolean; error?: string }>;
  getRolePerms: (roleIdOrName: string) => ServerRolePermissions | null;
  kick: (targetUser?: string | UserProfile) => Promise<{ ok: boolean; error?: string }>;
  ban: (targetUser?: string | UserProfile, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  unban: (userIdOrUsername: string) => Promise<{ ok: boolean; error?: string }>;
  timeout: (seconds: number, targetUser?: string | UserProfile) => Promise<{ ok: boolean; error?: string }>;
  setNickname: (nickname: string, targetUser?: string | UserProfile) => Promise<{ ok: boolean; error?: string }>;
  giveStars: (amount: number, targetUser?: string | UserProfile, reason?: string) => Promise<{ ok: boolean; balance?: number; error?: string }>;
  giveXp: (amount: number, targetUser?: string | UserProfile) => Promise<{ ok: boolean; xp?: number; error?: string }>;
  createChannel: (
    nameOrOpts: string | (Omit<Partial<ServerChannelItem>, 'type'> & { name: string } & BotTempChannelInput),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createVoiceChannel: (
    nameOrOpts: string | (Omit<Partial<ServerChannelItem>, 'type'> & { name: string } & BotTempChannelInput),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createTextChannel: (
    nameOrOpts: string | (Omit<Partial<ServerChannelItem>, 'type'> & { name: string } & BotTempChannelInput),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createAnnouncementChannel: (
    nameOrOpts: string | (Omit<Partial<ServerChannelItem>, 'type'> & { name: string } & BotTempChannelInput),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createMediaChannel: (
    nameOrOpts: string | (Omit<Partial<ServerChannelItem>, 'type'> & { name: string } & BotTempChannelInput),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createTempChannel: (
    opts: BotTempChannelInput | string,
    durationOrSec?: number | string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  createPrivateChannel: (
    opts: BotTempChannelInput,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  extendTempChannel: (
    durationOrSec: number | string,
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; expiresAt?: number; error?: string }>;
  setChannelAccess: (
    channelIdOrName: string | BotChannelAccessInput,
    access?: BotChannelAccessInput,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  setChannelPerms: (
    targetOrChannelOrOpts: string | ServerRole | UserProfile | BotChannelPermsInput,
    permsOrTarget?: ChannelPermissionOverwrite | string | ServerRole | UserProfile,
    channelOrPerms?: string | ChannelPermissionOverwrite,
    opts?: { merge?: boolean },
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  setChannelPermissions: (
    targetOrChannelOrOpts: string | ServerRole | UserProfile | BotChannelPermsInput,
    permsOrTarget?: ChannelPermissionOverwrite | string | ServerRole | UserProfile,
    channelOrPerms?: string | ChannelPermissionOverwrite,
    opts?: { merge?: boolean },
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  clearChannelPerms: (
    targetOrOpts: string | ServerRole | UserProfile | { channel?: string; role?: string | ServerRole; user?: string | UserProfile },
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  getChannelPerms: (
    channelIdOrName?: string,
  ) => {
    isPrivate: boolean;
    locked: boolean;
    slowmodeSeconds: number;
    allowedRoleIds: string[];
    allowedUserIds: string[];
    deniedRoleIds: string[];
    roleOverwrites: Record<string, ChannelPermissionOverwrite>;
    userOverwrites: Record<string, ChannelPermissionOverwrite>;
  } | null;
  grantChannelAccess: (
    targets: {
      users?: Array<string | UserProfile>;
      roles?: Array<string | ServerRole>;
      permissions?: ChannelPermissionOverwrite;
    },
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  revokeChannelAccess: (
    targets: {
      users?: Array<string | UserProfile>;
      roles?: Array<string | ServerRole>;
    },
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  renameChannel: (
    newName: string,
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  setChannelTopic: (
    topic: string,
    channelIdOrName?: string,
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  deleteChannel: (channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  createDivider: (
    label: string,
    opts?: Partial<ServerDividerItem>,
  ) => Promise<{ ok: boolean; divider?: ServerDividerItem; error?: string }>;
  setSlowmode: (seconds: number, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  lockChannel: (locked: boolean, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  awaitMessage: (opts?: {
    userId?: string;
    channelIdOrName?: string;
    timeoutMs?: number;
    filter?: (msg: ChannelMessage) => boolean;
  }) => Promise<ChannelMessage | null>;
  awaitReaction: (opts?: {
    messageId?: string;
    channelIdOrName?: string;
    userId?: string;
    emojis?: string[];
    timeoutMs?: number;
  }) => Promise<{ emoji: string; userId: string } | null>;
  findChannel: (idOrName: string) => ServerChannelItem | null;
  findRole: (idOrName: string) => ServerRole | null;
  findMember: (query: string) => Promise<UserProfile | null>;
  listMembers: () => Promise<UserProfile[]>;
  listRoles: () => ServerRole[];
  listChannels: () => ServerChannelItem[];
  sleep: (ms: number) => Promise<void>;
  pick: <T>(items: T[]) => T | undefined;
  randomInt: (min: number, max: number) => number;
  log: (...args: unknown[]) => void;
}

type CommandHandlerFn = (ctx: BotContext) => unknown | Promise<unknown>;
type EventHandlerFn = (ctx: BotContext) => unknown | Promise<unknown>;

interface RegisteredCommand {
  name: string;
  description: string;
  usage?: string;
  aliases: string[];
  options?: BotCommandOption[];
  handler: CommandHandlerFn;
}

interface RegisteredComponentHandler {
  pattern: string;
  handler: EventHandlerFn;
}

interface RegisteredTimer {
  intervalMs: number;
  handler: EventHandlerFn;
}

export interface CompiledBotProgram {
  prefix: string;
  commands: Map<string, RegisteredCommand>;
  commandList: BotCommandMeta[];
  events: Map<BotEventName, EventHandlerFn[]>;
  buttonHandlers: RegisteredComponentHandler[];
  selectHandlers: RegisteredComponentHandler[];
  timers: RegisteredTimer[];
  compileError: string | null;
}

export interface BotCodeTemplate {
  id: string;
  name: string;
  badge: string;
  description: string;
  code: string;
}

export const BOT_CODE_TEMPLATES: BotCodeTemplate[] = [
  {
    id: 'ticket-pro',
    name: 'Support Tickets Pro (Temp Private + UI)',
    badge: 'New API',
    description: 'Discord-style /ticket fields, private auto-expiring channels for you + roles/users, interactive buttons & dropdowns.',
    code: `// Support Tickets Pro — Showcases Talky v3 Bot API:
// • Slash command field boxes (/ticket [action] [reason] [duration] [user])
// • Private auto-expiring temporary channels (user + Developer/Staff + extra user)
// • Interactive chat Embeds, Buttons, & Select Menus
bot.prefix('!');

bot.command('ticket', {
  description: 'Open or manage a private temporary support ticket channel',
  options: [
    { name: 'action', type: 'choice', required: true, choices: ['create', 'add', 'rename', 'close'], description: 'Ticket action' },
    { name: 'reason', type: 'string', required: false, description: 'What do you need a ticket for?', placeholder: 'Describe your issue...' },
    { name: 'duration', type: 'choice', required: false, choices: ['15m', '1h', '6h', '24h'], description: 'Auto-delete timer (default 1h)' },
    { name: 'user', type: 'user', required: false, description: 'Optional extra member to grant access' },
  ],
}, async (ctx) => {
  const action = (ctx.getString('action', 'create') || 'create').toLowerCase();
  const reason = ctx.getString('reason', 'General support request');
  const duration = ctx.getString('duration', '1h') || '1h';
  const extraUser = await ctx.getUser('user');

  if (action === 'close') {
    if (!ctx.channel?.isTemporary && !ctx.channel?.name?.startsWith('ticket-')) {
      return ctx.reply('Run \`/ticket close\` inside an active ticket channel.');
    }
    await ctx.sendUI({
      embeds: [bot.ui.embed({
        title: 'Closing Ticket...',
        description: \`Ticket closed by **\${ctx.user?.displayName || 'Staff'}**. Removing channel in 3s.\`,
        color: '#ef4444',
      })],
    });
    await ctx.sleep(3000);
    await ctx.deleteChannel(ctx.channel.id);
    return;
  }

  if (action === 'add') {
    if (!extraUser) return ctx.reply('Pick a user in the \`user\` field to add them.');
    await ctx.grantChannelAccess({ users: [extraUser] });
    return ctx.reply(\`✅ Granted **\${extraUser.displayName}** private access to #\${ctx.channel?.name}.\`);
  }

  if (action === 'rename') {
    const clean = reason.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 28) || 'renamed';
    await ctx.renameChannel(\`ticket-\${clean}\`);
    return ctx.reply(\`✏️ Renamed channel to **#ticket-\${clean}**\`);
  }

  // Create private temporary ticket channel accessible ONLY to creator (+ extraUser) & Developer/Admin/Support roles
  const ticketNum = await ctx.db.incr('ticket_counter', 1);
  const slug = (ctx.user?.username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'member';
  const allowedUsers = [ctx.user, extraUser].filter(Boolean);
  const staffRoles = ['Developer', 'Head Admin', 'Admin', 'Moderator', 'Support'].filter((r) => ctx.findRole(r));

  const res = await ctx.createTempChannel({
    name: \`ticket-\${ticketNum}-\${slug}\`,
    duration,
    private: true,
    allowedUsers,
    allowedRoles: staffRoles,
    topic: \`Ticket #\${ticketNum} • \${reason}\`,
    reason,
    badgeText: 'TICKET',
    badgeColor: '#38bdf8',
  });

  if (!res.ok || !res.channel) {
    return ctx.reply('❌ Could not create ticket: ' + (res.error || 'Unknown error'));
  }

  await ctx.sendTo(res.channel.id, {
    content: ctx.user ? \`Welcome <@\${ctx.user.username}>! A staff member or Developer will help soon.\` : '',
    embeds: [
      bot.ui.embed({
        title: \`🎫 Support Ticket #\${ticketNum}\`,
        description: \`**Issue:** \${reason}\\n**Auto-expires in:** \${duration}\\n**Access:** Private (Creator\${extraUser ? ', @' + extraUser.username : ''} + Staff/Dev)\`,
        color: '#38bdf8',
        fields: [
          { name: 'Opened By', value: ctx.user?.displayName || 'Member', inline: true },
          { name: 'Status', value: '🟡 Waiting for Staff', inline: true },
        ],
        footer: 'Use the controls below to manage this ticket',
      }),
    ],
    components: [
      bot.ui.row(
        bot.ui.button('ticket_claim', 'Claim Ticket', 'success', { emoji: '🙋' }),
        bot.ui.button('ticket_extend', 'Extend +1h', 'primary', { emoji: '⏱️' }),
        bot.ui.button('ticket_close', 'Close & Delete', 'danger', { emoji: '🔒' }),
      ),
      bot.ui.row(
        bot.ui.select('ticket_priority', 'Set ticket priority...', [
          bot.ui.option('Low Priority', 'low', { emoji: '🟢' }),
          bot.ui.option('Normal Priority', 'normal', { emoji: '🟡' }),
          bot.ui.option('Urgent / Developer Needed', 'urgent', { emoji: '🔴' }),
        ]),
      ),
    ],
  });

  await ctx.replyUI({
    embeds: [
      bot.ui.embed({
        title: '✅ Private Temporary Ticket Created',
        description: \`Opened **#\${res.channel.name}** (expires in **\${duration}**).\`,
        color: '#22c55e',
      }),
    ],
  });
});

bot.button('ticket_claim', async (ctx) => {
  await ctx.updateMessage({
    embeds: [
      bot.ui.embed({
        title: ctx.message?.embeds?.[0]?.title || '🎫 Support Ticket',
        description: ctx.message?.embeds?.[0]?.description || '',
        color: '#22c55e',
        fields: [
          { name: 'Claimed By', value: ctx.user?.displayName || 'Staff', inline: true },
          { name: 'Status', value: '🟢 In Progress', inline: true },
        ],
      }),
    ],
  });
  await ctx.send(\`🙋 **\${ctx.user?.displayName}** claimed this ticket!\`);
});

bot.button('ticket_extend', async (ctx) => {
  const res = await ctx.extendTempChannel('1h');
  if (!res.ok) return ctx.reply('❌ ' + (res.error || 'Cannot extend.'));
  await ctx.send(\`⏱️ **\${ctx.user?.displayName}** extended this temporary channel by **+1 hour**.\`);
});

bot.button('ticket_close', async (ctx) => {
  await ctx.send('🔒 Closing and deleting this ticket channel in 2 seconds...');
  await ctx.sleep(2000);
  await ctx.deleteChannel();
});

bot.select('ticket_priority', async (ctx) => {
  const level = ctx.value || 'normal';
  await ctx.send(\`📌 Priority updated to **\${level.toUpperCase()}** by **\${ctx.user?.displayName}**.\`);
});
`,
  },
  {
    id: 'interactive-ui-media',
    name: 'Interactive UI, GIFs & Private Rooms Bot',
    badge: 'UI + Media',
    description: 'Interactive embeds/buttons/select menus, real GIF & Google/web image commands, and instant /temproom channels.',
    code: `// Interactive UI, GIFs, Images & Private Temp Rooms
bot.prefix('!');

bot.command('gif', {
  description: 'Post a real GIF with interactive Shuffle button',
  options: [
    { name: 'query', type: 'string', required: false, description: 'What GIF to search for', placeholder: 'hype, cat, gaming...' },
  ],
}, async (ctx) => {
  const q = ctx.getString('query', 'celebration');
  await ctx.sendGif(q, \`🎬 **\${q}**\`, {
    components: [
      bot.ui.row(
        bot.ui.button('shuffle_gif:' + q, 'Another GIF', 'primary', { emoji: '🎲' }),
        bot.ui.button('delete_msg', 'Remove', 'danger', { emoji: '🗑️' }),
      ),
    ],
  });
});

bot.button('shuffle_gif:*', async (ctx) => {
  const q = (ctx.customId || '').split(':').slice(1).join(':') || 'celebration';
  await ctx.sendGif(q, \`🎲 Fresh **\${q}** GIF for **\${ctx.user?.displayName}**:\`);
});

bot.button('delete_msg', async (ctx) => {
  await ctx.delete();
});

bot.command('image', {
  description: 'Search the web for a real image and post it',
  options: [
    { name: 'query', type: 'string', required: true, description: 'Image search query', placeholder: 'cyberpunk city neon' },
    { name: 'caption', type: 'string', required: false, description: 'Optional caption' },
  ],
}, async (ctx) => {
  const query = ctx.getString('query');
  if (!query) return ctx.reply('Provide an image search query!');
  const caption = ctx.getString('caption', \`🖼️ Result for **\${query}**\`);
  const res = await ctx.sendWebImage(query, caption);
  if (!res.ok) await ctx.reply('❌ ' + (res.error || 'No images found.'));
});

bot.command('temproom', {
  description: 'Create a temporary private room for you, a role, or teammates',
  options: [
    { name: 'name', type: 'string', required: true, description: 'Channel name', placeholder: 'dev-war-room' },
    { name: 'duration', type: 'choice', required: false, choices: ['5m', '15m', '30m', '2h'], description: 'Auto-expire duration' },
    { name: 'role', type: 'role', required: false, description: 'Role that can access this room' },
    { name: 'teammate', type: 'user', required: false, description: 'Optional teammate to invite' },
  ],
}, async (ctx) => {
  const name = ctx.getString('name', 'temp-room');
  const duration = ctx.getString('duration', '30m');
  const role = ctx.getRole('role');
  const teammate = await ctx.getUser('teammate');

  const res = await ctx.createTempChannel({
    name,
    duration,
    private: true,
    allowedUsers: [ctx.user, teammate].filter(Boolean),
    allowedRoles: role ? [role] : ['Developer'],
    badgeText: 'TEMP',
    badgeColor: '#f59e0b',
  });

  if (!res.ok || !res.channel) return ctx.reply('❌ ' + (res.error || 'Failed.'));
  await ctx.sendTo(res.channel.id, {
    embeds: [bot.ui.embed({
      title: \`⏳ Temporary Private Room: #\${res.channel.name}\`,
      description: \`Expires automatically in **\${duration}**. Only invited users & roles can see this channel.\`,
      color: '#f59e0b',
    })],
    components: [
      bot.ui.row(
        bot.ui.button('room_plus15', '+15 Minutes', 'primary', { emoji: '⏱️' }),
        bot.ui.button('room_close', 'Delete Now', 'danger', { emoji: '🗑️' }),
      ),
    ],
  });
  await ctx.reply(\`✅ Created private temp channel **#\${res.channel.name}** (\${duration}).\`);
});

bot.button('room_plus15', async (ctx) => {
  await ctx.extendTempChannel('15m');
  await ctx.send(\`⏱️ **\${ctx.user?.displayName}** added **+15m** to this room.\`);
});

bot.button('room_close', async (ctx) => {
  await ctx.deleteChannel();
});
`,
  },
  {
    id: 'channels-voices-roles',
    name: 'Channels, Voice & Role Perms Builder',
    badge: 'Setup',
    description: 'Create text/voice channels, custom non-staff roles, role permissions, and per-channel overwrites.',
    code: `// Channels, Voice Channels, Roles & Permissions Builder
bot.prefix('!');

bot.command('setupvip', {
  description: 'Create a VIP role, VIP text channel, and private VIP voice channel',
  options: [
    { name: 'role_name', type: 'string', default: 'VIP Lounge', description: 'Role name to create' },
    { name: 'color', type: 'string', default: '#f59e0b', description: 'Hex role color' },
  ],
}, async (ctx) => {
  const roleName = ctx.getString('role_name', 'VIP Lounge');
  const color = ctx.getString('color', '#f59e0b');

  // 1. Create a non-staff role with safe custom permissions
  const roleRes = await ctx.createRole({
    name: roleName,
    color,
    hoist: true,
    showTag: true,
    permissions: {
      sendMessages: true,
      attachFiles: true,
      sendGifsAndStickers: true,
      connectVoice: true,
      speakVoice: true,
      videoVoice: true,
      screenShareVoice: true,
      useSoundboard: true,
    },
  });
  if (!roleRes.ok || !roleRes.role) return ctx.reply('❌ ' + (roleRes.error || 'Role failed.'));

  // 2. Fine-tune role permissions anytime
  await ctx.setRolePerms(roleRes.role.id, {
    useExternalEmojis: true,
    createPolls: true,
  });

  // 3. Create a private text channel + voice channel for that role
  const txt = await ctx.createTextChannel({
    name: 'vip-chat',
    private: true,
    allowedRoles: [roleRes.role.id],
    topic: 'Exclusive text chat for ' + roleRes.role.name,
  });

  const vc = await ctx.createVoiceChannel({
    name: 'VIP Voice Stage',
    private: true,
    allowedRoles: [roleRes.role.id],
    roleOverwrites: {
      [roleRes.role.name]: {
        viewChannel: true,
        connectVoice: true,
        speakVoice: true,
        screenShareVoice: true,
      },
    },
  });

  // 4. Grant caller the new role (non-staff) & confirm
  await ctx.addRole(roleRes.role.id, ctx.user);
  await ctx.reply(
    \`✅ Setup complete! Created role **\${roleRes.role.name}**, text #\${txt.channel?.name || 'vip-chat'}, and voice 🔊 \${vc.channel?.name || 'VIP Voice Stage'}.\`,
  );
});

bot.command('lockroom', {
  description: 'Deny @everyone from sending in this channel while keeping a role allowed',
  options: [
    { name: 'role', type: 'role', required: false, description: 'Role allowed to speak' },
  ],
}, async (ctx) => {
  const allowRole = ctx.getRole('role');
  await ctx.setChannelPerms('@everyone', { sendMessages: false });
  if (allowRole) {
    await ctx.setChannelPerms(allowRole.id, { sendMessages: true, attachFiles: true });
  }
  await ctx.reply(
    allowRole
      ? \`🔒 Channel locked for @everyone; **\${allowRole.name}** can still talk.\`
      : '🔒 Channel locked for @everyone.',
  );
});
`,
  },
  {
    id: 'starter',
    name: 'All-in-One Starter Bot',
    badge: 'Popular',
    description: 'Slash & prefix commands with field boxes: /ping, /help, /roll, /8ball, /gif, /poll, /userinfo.',
    code: `// Talky Bot JavaScript Runtime
// Supports both /command (with Discord-style field boxes!) and !command
bot.prefix('!');

bot.on('ready', (ctx) => {
  ctx.log('Bot is online and ready in ' + (ctx.server?.name || 'Talky'));
});

bot.command('ping', { description: 'Check bot latency' }, async (ctx) => {
  const latency = ctx.randomInt(12, 38);
  await ctx.replyUI({
    embeds: [
      bot.ui.embed({
        title: '🏓 Pong!',
        description: \`Latency is **\${latency}ms**\`,
        color: '#22c55e',
      }),
    ],
  });
});

bot.command('help', { description: 'Show all available commands' }, async (ctx) => {
  await ctx.sendEmbed(
    bot.ui.embed({
      title: '🤖 Bot Commands',
      description: [
        '• \`/ping\` — Check latency',
        '• \`/roll [sides]\` — Roll a dice (default 6)',
        '• \`/8ball [question]\` — Ask the magic 8-ball',
        '• \`/gif [query]\` — Send a real GIF',
        '• \`/poll\` — Create a live poll',
        '• \`/userinfo [user]\` — Inspect member info & roles',
      ].join('\\n'),
      color: '#6366f1',
    }),
  );
});

bot.command('roll', {
  description: 'Roll a dice',
  options: [
    { name: 'sides', type: 'integer', required: false, description: 'Number of sides (default 6)', placeholder: '20' },
  ],
}, async (ctx) => {
  const raw = ctx.getNumber('sides', 6) || 6;
  const sides = Math.max(2, Math.min(1000, Math.round(raw)));
  const result = ctx.randomInt(1, sides);
  await ctx.reply(\`🎲 Rolled **\${result}** (1–\${sides})\`);
});

bot.command('8ball', {
  description: 'Ask the magic 8-ball a question',
  options: [
    { name: 'question', type: 'string', required: true, description: 'Your question', placeholder: 'Am I lucky today?' },
  ],
}, async (ctx) => {
  const question = ctx.getString('question');
  if (!question) {
    return ctx.reply('Ask a question first!');
  }
  const answer = ctx.pick([
    'It is certain.',
    'Without a doubt.',
    'Yes — definitely.',
    'Ask again later.',
    'Signs point to yes.',
    'Better not tell you now.',
    'My sources say no.',
    'Very doubtful.',
  ]);
  await ctx.reply(\`🎱 **\${question}** → **\${answer}**\`);
});

bot.command('gif', {
  description: 'Search & post a real GIF',
  options: [
    { name: 'query', type: 'string', required: false, description: 'Search keyword', placeholder: 'excited' },
  ],
}, async (ctx) => {
  await ctx.sendGif(ctx.getString('query', 'excited'), undefined, { reply: true });
});

bot.command('poll', { description: 'Create a quick poll', usage: '/poll Best food? | Pizza | Tacos | Sushi' }, async (ctx) => {
  const parts = ctx.rawArgs.split('|').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) {
    return ctx.reply('Usage: \`/poll Question | Option 1 | Option 2\`');
  }
  const [question, ...options] = parts;
  await ctx.sendPoll(question, options.slice(0, 6));
});

bot.command('userinfo', {
  description: 'Inspect your profile or selected member',
  options: [
    { name: 'user', type: 'user', required: false, description: 'Member to inspect' },
  ],
}, async (ctx) => {
  const target = (await ctx.getUser('user')) || ctx.mentions.firstUser || ctx.user;
  if (!target) return;
  const roles = await ctx.getMemberRoles(target);
  const roleNames = roles.length ? roles.map((r) => r.name).join(', ') : 'None';
  await ctx.sendEmbed(
    bot.ui.embed({
      title: \`👤 \${target.displayName}\`,
      description: \`@\${target.username}\`,
      color: target.avatarColor || '#3b82f6',
      thumbnailUrl: target.avatarUrl || undefined,
      fields: [
        { name: 'Roles', value: roleNames, inline: false },
        { name: 'Type', value: target.isBot ? 'Bot Account' : 'Member', inline: true },
        { name: 'Stars', value: String(target.stars ?? 0), inline: true },
      ],
    }),
  );
});
`,
  },
  {
    id: 'reaction-roles',
    name: 'Reaction Roles Bot',
    badge: 'Roles',
    description: 'Automatically grants or removes roles when users react/unreact + /reactionrole setup command.',
    code: `// Reaction Roles Bot
// 1. Run /reactionrole in any channel to post the interactive panel
// 2. Anyone reacting with those emojis instantly gets or loses that role!
bot.prefix('!');

const REACTION_ROLE_MAP = {
  '🎮': 'Gamer',
  '🎨': 'Artist',
  '🎵': 'Music',
  '🔔': 'Announcements',
};

function findMappedRole(ctx) {
  for (const [emoji, roleName] of Object.entries(REACTION_ROLE_MAP)) {
    if (ctx.emojiMatches(emoji)) return roleName;
  }
  return null;
}

bot.command('reactionrole', { description: 'Post a Reaction Roles panel in this channel' }, async (ctx) => {
  const lines = ['**Pick Your Roles** — React below to get or remove a role:', ''];
  for (const [emoji, roleName] of Object.entries(REACTION_ROLE_MAP)) {
    if (!ctx.findRole(roleName)) {
      await ctx.createRole({ name: roleName, hoist: false, showTag: true });
    }
    lines.push(\`\${emoji} → **\${roleName}**\`);
  }

  const sent = await ctx.send(lines.join('\\n'));
  if (sent.ok && sent.messageId) {
    await ctx.db.set('rr_panel_msg_' + sent.messageId, true);
    for (const emoji of Object.keys(REACTION_ROLE_MAP)) {
      await ctx.react(emoji, sent.messageId);
    }
  }
});

bot.on('reactionAdd', async (ctx) => {
  if (!ctx.emoji || !ctx.user || ctx.user.isBot) return;
  const roleName = findMappedRole(ctx);
  if (!roleName) return;

  const isPanel =
    (await ctx.db.get('rr_panel_msg_' + ctx.message?.id, false)) ||
    ctx.message?.authorId === ctx.bot.id;
  if (!isPanel) return;

  const res = await ctx.addRole(roleName, ctx.user);
  if (res.ok) {
    ctx.log(\`Added role "\${roleName}" to @\${ctx.user.username}\`);
  }
});

bot.on('reactionRemove', async (ctx) => {
  if (!ctx.emoji || !ctx.user || ctx.user.isBot) return;
  const roleName = findMappedRole(ctx);
  if (!roleName) return;

  const isPanel =
    (await ctx.db.get('rr_panel_msg_' + ctx.message?.id, false)) ||
    ctx.message?.authorId === ctx.bot.id;
  if (!isPanel) return;

  const res = await ctx.removeRole(roleName, ctx.user);
  if (res.ok) {
    ctx.log(\`Removed role "\${roleName}" from @\${ctx.user.username}\`);
  }
});
`,
  },
  {
    id: 'automod-welcome',
    name: 'Welcome & Auto-Mod Bot',
    badge: 'Moderation',
    description: 'Greets new members, filters spam/links, warns users in DB, plus /warn, /timeout, /kick, /lock, /slowmode.',
    code: `// Welcome + Auto-Mod Guard Bot
bot.prefix('!');

const BLOCKED_WORDS = ['scam', 'free-nitro', 'phishing'];

bot.on('memberJoin', async (ctx) => {
  if (!ctx.user) return;
  const targetCh = ctx.findChannel('welcome') || ctx.findChannel('general') || ctx.listChannels()[0];
  if (targetCh) {
    await ctx.sendTo(targetCh.id, \`👋 Welcome **\${ctx.user.displayName}** (@\${ctx.user.username}) to **\${ctx.server?.name}**!\`);
  }
  if (ctx.findRole('Member')) {
    await ctx.addRole('Member', ctx.user);
  }
});

bot.on('message', async (ctx) => {
  if (!ctx.message || !ctx.user || ctx.isBot || ctx.isOwner) return;
  const lower = ctx.message.content.toLowerCase();
  if (BLOCKED_WORDS.some((w) => lower.includes(w))) {
    await ctx.delete();
    const warns = await ctx.db.incr('warns_' + ctx.user.id, 1);
    await ctx.send(\`⚠️ <@\${ctx.user.username}>, that word is not allowed here. (Warning #\${warns})\`);
    if (warns >= 3) {
      await ctx.timeout(300, ctx.user);
      await ctx.send(\`🔇 Timed out **\${ctx.user.displayName}** for 5 minutes after 3 warnings.\`);
    }
  }
});

bot.command('warn', { description: 'Warn a @mentioned user', usage: '/warn @user reason' }, async (ctx) => {
  const target = ctx.mentions.firstUser;
  if (!target) return ctx.reply('Mention a user: \`/warn @user reason\`');
  const count = await ctx.db.incr('warns_' + target.id, 1);
  const reason = ctx.args.slice(1).join(' ') || 'No reason provided';
  await ctx.reply(\`⚠️ Warned **\${target.displayName}** (Total: \${count}) — \${reason}\`);
});

bot.command('timeout', { description: 'Timeout a user in seconds', usage: '/timeout @user 60' }, async (ctx) => {
  const target = ctx.mentions.firstUser;
  const sec = parseInt(ctx.args[1] || '60', 10) || 60;
  if (!target) return ctx.reply('Usage: \`/timeout @user 60\`');
  const res = await ctx.timeout(sec, target);
  if (!res.ok) return ctx.reply('❌ ' + res.error);
  await ctx.reply(\`🔇 Timed out **\${target.displayName}** for \${sec}s.\`);
});

bot.command('lock', { description: 'Lock the current channel' }, async (ctx) => {
  await ctx.lockChannel(true);
  await ctx.reply('🔒 Channel locked by ' + ctx.bot.displayName);
});

bot.command('unlock', { description: 'Unlock the current channel' }, async (ctx) => {
  await ctx.lockChannel(false);
  await ctx.reply('🔓 Channel unlocked.');
});

bot.command('slowmode', { description: 'Set slowmode seconds', usage: '/slowmode 10' }, async (ctx) => {
  const sec = Math.max(0, Math.min(300, parseInt(ctx.args[0] || '0', 10) || 0));
  await ctx.setSlowmode(sec);
  await ctx.reply(sec > 0 ? \`🐢 Slowmode set to \${sec}s.\` : '⚡ Slowmode disabled.');
});
`,
  },
  {
    id: 'xp-economy',
    name: 'XP & Economy Leveling Bot',
    badge: 'Database',
    description: 'Persistent XP, leveling, coins, /rank, /daily, /pay, and /leaderboard powered by ctx.db.',
    code: `// Persistent XP, Levels & Economy Bot
bot.prefix('!');

bot.on('message', async (ctx) => {
  if (!ctx.user || ctx.isBot || !ctx.message) return;
  if (ctx.message.content.startsWith('/') || ctx.message.content.startsWith(ctx.prefix)) return;

  const xpKey = 'xp_' + ctx.user.id;
  const lvlKey = 'lvl_' + ctx.user.id;
  const newXp = await ctx.db.incr(xpKey, ctx.randomInt(10, 22));
  const currentLvl = await ctx.db.get(lvlKey, 1);
  const nextLvl = Math.floor(Math.sqrt(newXp / 60)) + 1;

  if (nextLvl > currentLvl) {
    await ctx.db.set(lvlKey, nextLvl);
    await ctx.reply(\`🎉 **\${ctx.user.displayName}** leveled up to **Level \${nextLvl}**!\`);
  }
});

bot.command('rank', { description: 'Check your level, XP, and coins' }, async (ctx) => {
  const target = ctx.mentions.firstUser || ctx.user;
  if (!target) return;
  const xp = await ctx.db.get('xp_' + target.id, 0);
  const lvl = await ctx.db.get('lvl_' + target.id, 1);
  const coins = await ctx.db.get('coins_' + target.id, 0);
  await ctx.reply(\`🏆 **\${target.displayName}** — Level **\${lvl}** • \${xp} XP • 🪙 \${coins} coins\`);
});

bot.command('daily', { description: 'Claim daily coins (once every 12h)' }, async (ctx) => {
  if (!ctx.user) return;
  const lastKey = 'daily_at_' + ctx.user.id;
  const last = await ctx.db.get(lastKey, 0);
  const cooldownMs = 12 * 3600 * 1000;
  if (Date.now() - last < cooldownMs) {
    const mins = Math.ceil((cooldownMs - (Date.now() - last)) / 60000);
    return ctx.reply(\`⏳ Daily already claimed! Try again in \${mins} minutes.\`);
  }
  const reward = ctx.randomInt(100, 250);
  await ctx.db.set(lastKey, Date.now());
  const total = await ctx.db.incr('coins_' + ctx.user.id, reward);
  await ctx.reply(\`🪙 Claimed **+\${reward} coins**! New balance: **\${total}**\`);
});

bot.command('pay', { description: 'Send coins to someone', usage: '/pay @user 50' }, async (ctx) => {
  if (!ctx.user) return;
  const target = ctx.mentions.firstUser;
  const amount = parseInt(ctx.args[1] || ctx.args[0] || '0', 10);
  if (!target || target.id === ctx.user.id || !amount || amount <= 0) {
    return ctx.reply('Usage: \`/pay @user 50\`');
  }
  const balance = await ctx.db.get('coins_' + ctx.user.id, 0);
  if (balance < amount) {
    return ctx.reply(\`❌ Insufficient coins (you have \${balance}).\`);
  }
  await ctx.db.incr('coins_' + ctx.user.id, -amount);
  const theirNew = await ctx.db.incr('coins_' + target.id, amount);
  await ctx.reply(\`💸 Sent **\${amount} coins** to **\${target.displayName}**! They now have **\${theirNew}**.\`);
});

bot.command('leaderboard', { description: 'Show top XP members' }, async (ctx) => {
  const all = await ctx.db.all();
  const members = await ctx.listMembers();
  const byId = new Map(members.map((m) => [m.id, m]));
  const rows = Object.entries(all)
    .filter(([k]) => k.startsWith('xp_'))
    .map(([k, val]) => ({
      uid: k.slice(3),
      xp: Number(val) || 0,
    }))
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 8);

  if (rows.length === 0) return ctx.reply('No XP recorded yet — start chatting!');
  const lines = ['**📊 Server XP Leaderboard**'];
  rows.forEach((r, idx) => {
    const m = byId.get(r.uid);
    lines.push(\`\${idx + 1}. **\${m?.displayName || r.uid}** — \${r.xp} XP\`);
  });
  await ctx.reply(lines.join('\\n'));
});
`,
  },
  {
    id: 'blank',
    name: 'Blank Custom Bot',
    badge: 'Blank',
    description: 'Minimal clean JavaScript skeleton ready for custom scripting.',
    code: `// Custom Talky Bot Script
bot.prefix('!');

bot.on('ready', (ctx) => {
  ctx.log('Ready!');
});

bot.command('hello', { description: 'Say hello' }, async (ctx) => {
  await ctx.reply(\`Hey \${ctx.user?.displayName || 'there'}! 👋\`);
});

bot.on('message', async (ctx) => {
  // Handle any non-command message here
});
`,
  },
];

export const DEFAULT_BOT_CODE = BOT_CODE_TEMPLATES[0].code;

function sanitizeDbKey(raw: string): string {
  return raw
    .trim()
    .replace(/%/g, '_25')
    .replace(/\./g, '_2E')
    .replace(/#/g, '_23')
    .replace(/\$/g, '_24')
    .replace(/\[/g, '_5B')
    .replace(/\]/g, '_5D')
    .replace(/\//g, '_2F')
    .slice(0, 120);
}

export function normalizeEmojiValue(emoji: string | null | undefined): string {
  return (emoji || '').replace(/\uFE0F/g, '').trim();
}

function formatLogArgs(args: unknown[]): string {
  return args
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item instanceof Error) return item.message;
      try {
        return JSON.stringify(item);
      } catch {
        return String(item);
      }
    })
    .join(' ')
    .slice(0, 500);
}

const botLogsByBotId = new Map<string, BotLogEntry[]>();
const botLogListeners = new Map<string, Set<(logs: BotLogEntry[]) => void>>();

export function emitBotLog(
  botId: string,
  level: 'info' | 'warn' | 'error',
  ...args: unknown[]
): void {
  const entry: BotLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    botId,
    level,
    message: formatLogArgs(args),
    timestamp: Date.now(),
  };
  const prev = botLogsByBotId.get(botId) || [];
  const next = [...prev, entry].slice(-80);
  botLogsByBotId.set(botId, next);
  const subs = botLogListeners.get(botId);
  if (subs) {
    for (const cb of subs) cb(next);
  }
}

export function clearBotLogs(botId: string): void {
  botLogsByBotId.set(botId, []);
  const subs = botLogListeners.get(botId);
  if (subs) {
    for (const cb of subs) cb([]);
  }
}

export function subscribeToBotLogs(
  botId: string,
  onChange: (logs: BotLogEntry[]) => void,
): () => void {
  onChange(botLogsByBotId.get(botId) || []);
  let set = botLogListeners.get(botId);
  if (!set) {
    set = new Set();
    botLogListeners.set(botId, set);
  }
  set.add(onChange);
  return () => {
    set?.delete(onChange);
    if (set && set.size === 0) {
      botLogListeners.delete(botId);
    }
  };
}

function normalizeCommandName(raw: string): string {
  return raw.trim().replace(/^\/+/, '').toLowerCase().replace(/\s+/g, '');
}

function parseCommandArgs(rawTail: string): string[] {
  const args: string[] = [];
  const regex = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawTail)) !== null) {
    args.push(match[1] ?? match[2] ?? match[3] ?? '');
  }
  return args;
}

function parseDurationToSeconds(val: number | string | undefined, defaultSeconds = 1800): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return Math.max(15, Math.min(30 * 86_400, Math.round(val)));
  }
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    const match = /^(\d+(?:\.\d+)?)\s*(s|sec|secs|m|min|mins|h|hr|hrs|d|day|days)?$/.exec(clean);
    if (match) {
      const num = Number(match[1]);
      const unit = match[2] || 's';
      const mult = unit.startsWith('d')
        ? 86_400
        : unit.startsWith('h')
          ? 3_600
          : unit.startsWith('m')
            ? 60
            : 1;
      return Math.max(15, Math.min(30 * 86_400, Math.round(num * mult)));
    }
  }
  return defaultSeconds;
}

function normalizeCommandOptions(rawOpts?: BotCommandOption[]): BotCommandOption[] {
  if (!Array.isArray(rawOpts)) return [];
  const out: BotCommandOption[] = [];
  for (const raw of rawOpts) {
    if (!raw || typeof raw !== 'object' || !raw.name) continue;
    const cleanName = String(raw.name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 32);
    if (!cleanName) continue;
    const allowedTypes: BotCommandOptionType[] = [
      'string',
      'number',
      'integer',
      'boolean',
      'choice',
      'user',
      'channel',
      'role',
    ];
    const type: BotCommandOptionType = allowedTypes.includes(raw.type as BotCommandOptionType)
      ? (raw.type as BotCommandOptionType)
      : raw.choices && raw.choices.length > 0
        ? 'choice'
        : 'string';
    out.push({
      name: cleanName,
      description: raw.description ? String(raw.description).slice(0, 120) : undefined,
      type,
      required: Boolean(raw.required),
      choices: Array.isArray(raw.choices) ? raw.choices.slice(0, 25) : undefined,
      placeholder: raw.placeholder ? String(raw.placeholder).slice(0, 80) : undefined,
      defaultValue: raw.defaultValue !== undefined ? String(raw.defaultValue) : undefined,
    });
    if (out.length >= 10) break;
  }
  return out;
}

function resolveCommandOptionValues(params: {
  rawArgs: string;
  args: string[];
  declaredOptions?: BotCommandOption[];
  structuredOptions?: Record<string, string>;
}): Record<string, string> {
  const out: Record<string, string> = {};
  if (params.structuredOptions && typeof params.structuredOptions === 'object') {
    for (const [k, v] of Object.entries(params.structuredOptions)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        out[k.toLowerCase()] = String(v).trim();
      }
    }
  }

  // Parse inline key:value / key:"quoted value" tokens if present
  const remainingArgs: string[] = [];
  const kvRegex = /^([a-zA-Z0-9_-]{1,32}):(.*)$/;
  for (const tok of params.args) {
    const m = kvRegex.exec(tok);
    if (m && m[2] !== undefined) {
      const key = m[1].toLowerCase();
      if (!(key in out) && m[2].trim()) {
        out[key] = m[2].trim();
      }
    } else {
      remainingArgs.push(tok);
    }
  }

  if (params.declaredOptions && params.declaredOptions.length > 0) {
    params.declaredOptions.forEach((opt, idx) => {
      const key = opt.name.toLowerCase();
      if (key in out) return;
      if (
        idx === params.declaredOptions!.length - 1 &&
        opt.type === 'string' &&
        remainingArgs.length > idx
      ) {
        out[key] = remainingArgs.slice(idx).join(' ');
      } else if (remainingArgs[idx] !== undefined) {
        out[key] = remainingArgs[idx];
      } else if (opt.defaultValue !== undefined) {
        out[key] = opt.defaultValue;
      }
    });
  }
  return out;
}

function matchComponentPattern(pattern: string, customId: string): boolean {
  if (!pattern || !customId) return false;
  if (pattern === '*' || pattern === customId) return true;
  if (pattern.endsWith('*')) {
    return customId.startsWith(pattern.slice(0, -1));
  }
  return false;
}

export const BOT_UI_BUILDERS: BotUiBuilders = {
  embed(input: BotUiEmbedInput = {}): BotMessageEmbed {
    const resolvedFooter: BotEmbedFooter | undefined =
      typeof input.footer === 'string'
        ? input.footer.trim()
          ? { text: input.footer }
          : undefined
        : input.footer;
    return {
      title: input.title,
      description: input.description,
      url: input.url,
      color: input.color,
      image: input.image || input.imageUrl,
      thumbnail: input.thumbnail || input.thumbnailUrl,
      footer: resolvedFooter,
      timestamp: input.timestamp,
      author: input.author,
      fields: Array.isArray(input.fields) ? input.fields.slice(0, 12) : undefined,
    };
  },
  button(
    idOrInput: string | BotUiButtonInput,
    label?: string,
    style?: BotMessageButton['style'],
    extra?: Partial<BotMessageButton>,
  ): BotMessageButton {
    if (typeof idOrInput === 'object' && idOrInput !== null) {
      return {
        type: 'button',
        customId: idOrInput.customId || idOrInput.id || `btn_${Date.now()}`,
        label: idOrInput.label || 'Button',
        style: idOrInput.style || 'primary',
        emoji: idOrInput.emoji,
        disabled: idOrInput.disabled,
        url: idOrInput.url,
      };
    }
    return {
      type: 'button',
      customId: idOrInput,
      label: label || idOrInput,
      style: style || 'primary',
      emoji: extra?.emoji,
      disabled: extra?.disabled,
      url: extra?.url,
    };
  },
  select(
    idOrInput: string | BotUiSelectInput,
    placeholderOrOptions?: string | BotSelectOption[],
    maybeOptions?: BotSelectOption[],
  ): BotMessageSelect {
    if (typeof idOrInput === 'object' && idOrInput !== null) {
      return {
        type: 'select',
        customId: idOrInput.customId || idOrInput.id || `sel_${Date.now()}`,
        placeholder: idOrInput.placeholder || 'Choose an option...',
        options: Array.isArray(idOrInput.options) ? idOrInput.options : [],
        minValues: idOrInput.minValues,
        maxValues: idOrInput.maxValues,
        disabled: idOrInput.disabled,
      };
    }
    const placeholder =
      typeof placeholderOrOptions === 'string'
        ? placeholderOrOptions
        : 'Choose an option...';
    const options = Array.isArray(placeholderOrOptions)
      ? placeholderOrOptions
      : Array.isArray(maybeOptions)
        ? maybeOptions
        : [];
    return {
      type: 'select',
      customId: idOrInput,
      placeholder,
      options,
    };
  },
  option(
    label: string,
    value?: string,
    extra?: { description?: string; emoji?: string; default?: boolean },
  ): BotSelectOption {
    return {
      label,
      value: value ?? label,
      description: extra?.description,
      emoji: extra?.emoji,
      default: extra?.default,
    };
  },
  row(...items: Array<BotMessageButton | BotMessageSelect>): BotComponentRow {
    return {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      components: items.filter(Boolean).slice(0, 5),
    };
  },
  actionRow(...items: Array<BotMessageButton | BotMessageSelect>): BotComponentRow {
    return {
      id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      components: items.filter(Boolean).slice(0, 5),
    };
  },
};

function createBotDbAccessor(botId: string, scopeId: string): BotContextDb {
  const safeScope = sanitizeDbKey(scopeId || 'global') || 'global';
  const basePath = `botStorage/${botId}/${safeScope}`;

  const dbApi: BotContextDb = {
    async get<T = unknown>(key: string, defaultValue?: T): Promise<T> {
      const k = sanitizeDbKey(key);
      if (!k) return defaultValue as T;
      const snap = await dbGet(dbRef(`${basePath}/${k}`));
      if (!snap.exists()) return defaultValue as T;
      const val = snap.val();
      return (val === null || val === undefined ? defaultValue : val) as T;
    },
    async set(key: string, value: unknown): Promise<void> {
      const k = sanitizeDbKey(key);
      if (!k) return;
      if (value === undefined || value === null) {
        await dbRemove(dbRef(`${basePath}/${k}`));
        return;
      }
      await dbSet(dbRef(`${basePath}/${k}`), value);
    },
    async incr(key: string, delta = 1): Promise<number> {
      const k = sanitizeDbKey(key);
      if (!k) return 0;
      const step = Number.isFinite(delta) ? delta : 1;
      const res = await dbRunTransaction(dbRef(`${basePath}/${k}`), (cur) => {
        const base = typeof cur === 'number' && Number.isFinite(cur) ? cur : Number(cur) || 0;
        return base + step;
      });
      return typeof res.value === 'number' ? res.value : 0;
    },
    async delete(key: string): Promise<void> {
      const k = sanitizeDbKey(key);
      if (!k) return;
      await dbRemove(dbRef(`${basePath}/${k}`));
    },
    async has(key: string): Promise<boolean> {
      const k = sanitizeDbKey(key);
      if (!k) return false;
      const snap = await dbGet(dbRef(`${basePath}/${k}`));
      return snap.exists();
    },
    async keys(prefix?: string): Promise<string[]> {
      const snap = await dbGet(dbRef(basePath));
      if (!snap.exists()) return [];
      const val = snap.val();
      if (!val || typeof val !== 'object') return [];
      const allKeys = Object.keys(val as Record<string, unknown>);
      if (!prefix) return allKeys;
      const safePfx = sanitizeDbKey(prefix);
      return allKeys.filter((k) => k.startsWith(safePfx));
    },
    async push<T = unknown>(key: string, item: T, maxItems = 100): Promise<T[]> {
      const k = sanitizeDbKey(key);
      if (!k) return [];
      const res = await dbRunTransaction(dbRef(`${basePath}/${k}`), (cur) => {
        const arr = Array.isArray(cur) ? [...(cur as T[])] : [];
        arr.push(item);
        return arr.slice(-Math.max(1, Math.min(500, maxItems)));
      });
      return Array.isArray(res.value) ? (res.value as T[]) : [];
    },
    async add<T = unknown>(key: string, item: T, maxItems = 100): Promise<T[]> {
      return dbApi.push(key, item, maxItems);
    },
    async deletePrefix(prefix: string): Promise<number> {
      const matching = await dbApi.keys(prefix);
      let count = 0;
      for (const k of matching) {
        await dbRemove(dbRef(`${basePath}/${k}`));
        count += 1;
      }
      return count;
    },
    async all(): Promise<Record<string, unknown>> {
      const snap = await dbGet(dbRef(basePath));
      if (!snap.exists()) return {};
      const val = snap.val();
      return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
    },
  };
  return dbApi;
}

export function compileBotScript(
  code: string,
  botProfile?: Partial<UserProfile>,
): CompiledBotProgram {
  let prefix = '!';
  const commands = new Map<string, RegisteredCommand>();
  const commandList: BotCommandMeta[] = [];
  const events = new Map<BotEventName, EventHandlerFn[]>();
  const buttonHandlers: RegisteredComponentHandler[] = [];
  const selectHandlers: RegisteredComponentHandler[] = [];
  const timers: RegisteredTimer[] = [];

  const botId = botProfile?.id || 'bot_preview';

  const registerCommand = (
    nameOrNames: string | string[],
    optsOrHandler:
      | CommandHandlerFn
      | {
          description?: string;
          usage?: string;
          aliases?: string[];
          options?: BotCommandOption[];
        },
    maybeHandler?: CommandHandlerFn,
  ) => {
    const namesRaw = Array.isArray(nameOrNames) ? nameOrNames : [nameOrNames];
    const handler =
      typeof optsOrHandler === 'function' ? optsOrHandler : maybeHandler;
    if (typeof handler !== 'function') return;

    const opts = typeof optsOrHandler === 'function' ? {} : optsOrHandler || {};
    const primary = normalizeCommandName(namesRaw[0] || '');
    if (!primary) return;

    const aliases = Array.from(
      new Set(
        [...namesRaw.slice(1), ...(opts.aliases || [])]
          .map(normalizeCommandName)
          .filter((a) => Boolean(a) && a !== primary),
      ),
    );
    const normalizedOptions = normalizeCommandOptions(opts.options);

    const entry: RegisteredCommand = {
      name: primary,
      description: (opts.description || '').trim().slice(0, 140),
      ...(opts.usage ? { usage: opts.usage.trim().slice(0, 120) } : {}),
      aliases,
      ...(normalizedOptions.length > 0 ? { options: normalizedOptions } : {}),
      handler,
    };
    commands.set(primary, entry);
    for (const alias of aliases) {
      commands.set(alias, entry);
    }
    const existingIdx = commandList.findIndex((c) => c.name === primary);
    const meta: BotCommandMeta = {
      name: primary,
      description: entry.description || `Run /${primary}`,
      ...(entry.usage ? { usage: entry.usage } : {}),
      ...(aliases.length > 0 ? { aliases } : {}),
      ...(normalizedOptions.length > 0 ? { options: normalizedOptions } : {}),
    };
    if (existingIdx >= 0) {
      commandList[existingIdx] = meta;
    } else {
      commandList.push(meta);
    }
  };

  const botApi = {
    user: botProfile || null,
    ui: BOT_UI_BUILDERS,
    prefix(nextPrefix: string) {
      if (typeof nextPrefix === 'string' && nextPrefix.trim()) {
        prefix = nextPrefix.trim().slice(0, 3);
      }
    },
    command: registerCommand,
    cmd: registerCommand,
    button(customIdOrPattern: string, handler: EventHandlerFn) {
      if (typeof customIdOrPattern !== 'string' || typeof handler !== 'function') return;
      const pattern = customIdOrPattern.trim();
      if (pattern) buttonHandlers.push({ pattern, handler });
    },
    select(customIdOrPattern: string, handler: EventHandlerFn) {
      if (typeof customIdOrPattern !== 'string' || typeof handler !== 'function') return;
      const pattern = customIdOrPattern.trim();
      if (pattern) selectHandlers.push({ pattern, handler });
    },
    on(event: BotEventName, handler: EventHandlerFn) {
      if (typeof handler !== 'function') return;
      const list = events.get(event) || [];
      list.push(handler);
      events.set(event, list);
    },
    every(seconds: number, handler: EventHandlerFn) {
      if (typeof handler !== 'function') return;
      const sec = Math.max(10, Math.min(86_400, Number(seconds) || 60));
      timers.push({ intervalMs: sec * 1000, handler });
    },
    db: createBotDbAccessor(botId, 'global'),
    log(...args: unknown[]) {
      emitBotLog(botId, 'info', ...args);
    },
    sleep(ms: number) {
      return new Promise<void>((resolve) =>
        setTimeout(resolve, Math.max(0, Math.min(30_000, ms))),
      );
    },
    pick<T>(items: T[]): T | undefined {
      if (!Array.isArray(items) || items.length === 0) return undefined;
      return items[Math.floor(Math.random() * items.length)];
    },
    randomInt(min: number, max: number): number {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return Math.floor(Math.random() * (hi - lo + 1)) + lo;
    },
  };

  const botConsole = {
    log: (...args: unknown[]) => emitBotLog(botId, 'info', ...args),
    info: (...args: unknown[]) => emitBotLog(botId, 'info', ...args),
    warn: (...args: unknown[]) => emitBotLog(botId, 'warn', ...args),
    error: (...args: unknown[]) => emitBotLog(botId, 'error', ...args),
  };

  try {
    const runner = new Function('bot', 'console', `"use strict";\n${code}`);
    runner(botApi, botConsole);
    return {
      prefix,
      commands,
      commandList,
      events,
      buttonHandlers,
      selectHandlers,
      timers,
      compileError: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      prefix,
      commands,
      commandList,
      events,
      buttonHandlers,
      selectHandlers,
      timers,
      compileError: message,
    };
  }
}

export async function fetchBotScript(botId: string): Promise<BotScriptRecord | null> {
  if (!botId) return null;
  const snap = await dbGet(dbRef(`botScripts/${botId}`));
  if (!snap.exists()) return null;
  const raw = snap.val() as Partial<BotScriptRecord>;
  return {
    botId: raw.botId || botId,
    ownerId: raw.ownerId || '',
    enabled: raw.enabled !== false,
    prefix: raw.prefix || '!',
    code: typeof raw.code === 'string' ? raw.code : DEFAULT_BOT_CODE,
    commands: Array.isArray(raw.commands) ? raw.commands : [],
    events: Array.isArray(raw.events) ? raw.events : [],
    updatedAt: Number(raw.updatedAt) || Date.now(),
    lastRunAt: raw.lastRunAt ? Number(raw.lastRunAt) : undefined,
    lastError: raw.lastError ?? null,
  };
}

export function subscribeToBotScript(
  botId: string,
  onChange: (script: BotScriptRecord | null) => void,
): () => void {
  if (!botId) {
    onChange(null);
    return () => {};
  }
  return dbOnValue(dbRef(`botScripts/${botId}`), (snap) => {
    if (!snap.exists()) {
      onChange(null);
      return;
    }
    const raw = snap.val() as Partial<BotScriptRecord>;
    onChange({
      botId: raw.botId || botId,
      ownerId: raw.ownerId || '',
      enabled: raw.enabled !== false,
      prefix: raw.prefix || '!',
      code: typeof raw.code === 'string' ? raw.code : DEFAULT_BOT_CODE,
      commands: Array.isArray(raw.commands) ? raw.commands : [],
      events: Array.isArray(raw.events) ? raw.events : [],
      updatedAt: Number(raw.updatedAt) || Date.now(),
      lastRunAt: raw.lastRunAt ? Number(raw.lastRunAt) : undefined,
      lastError: raw.lastError ?? null,
    });
  });
}

export async function saveBotScript(params: {
  owner: UserProfile;
  bot: UserProfile;
  code: string;
  enabled: boolean;
}): Promise<{ ok: boolean; script?: BotScriptRecord; compileError?: string | null; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  const compiled = compileBotScript(params.code, params.bot);
  const record: BotScriptRecord = {
    botId: params.bot.id,
    ownerId: params.owner.id,
    enabled: Boolean(params.enabled),
    prefix: compiled.prefix,
    code: params.code,
    commands: compiled.commandList,
    events: Array.from(compiled.events.keys()),
    updatedAt: Date.now(),
    lastError: compiled.compileError,
  };
  try {
    await dbSet(dbRef(`botScripts/${params.bot.id}`), record);
    if (compiled.compileError) {
      emitBotLog(params.bot.id, 'error', `Compile error: ${compiled.compileError}`);
    } else {
      emitBotLog(
        params.bot.id,
        'info',
        `Saved & deployed (${compiled.commandList.length} commands, ${record.events.length} event listeners).`,
      );
    }
    return { ok: true, script: record, compileError: compiled.compileError };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save bot script.',
    };
  }
}

export function subscribeToServerBotCommands(
  serverId: string,
  members: UserProfile[],
  onChange: (commands: ServerBotSlashCommand[]) => void,
): () => void {
  const botMembers = members.filter((m) => m.isBot);
  if (!serverId || botMembers.length === 0) {
    onChange([]);
    return () => {};
  }

  return dbOnValue(dbRef('botScripts'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<BotScriptRecord> | undefined>;
    const botById = new Map(botMembers.map((b) => [b.id, b]));
    const list: ServerBotSlashCommand[] = [];

    for (const [botId, script] of Object.entries(rawMap || {})) {
      if (!script || script.enabled === false) continue;
      const botUser = botById.get(botId);
      if (!botUser) continue;
      const cmds = Array.isArray(script.commands) ? script.commands : [];
      for (const c of cmds) {
        if (!c || !c.name) continue;
        list.push({
          botId,
          botName: botUser.displayName || botUser.username,
          botUsername: botUser.username,
          botAvatarUrl: botUser.avatarUrl,
          botAvatarColor: botUser.avatarColor,
          prefix: script.prefix || '!',
          name: c.name,
          description: c.description || `Run /${c.name}`,
          usage: c.usage,
          ...(Array.isArray(c.options) && c.options.length > 0 ? { options: c.options } : {}),
        });
      }
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    onChange(list);
  });
}

async function fetchLatestServer(serverId: string): Promise<ServerProfile | null> {
  if (!serverId) return null;
  const snap = await dbGet(dbRef(`servers/${serverId}`));
  if (!snap.exists()) return null;
  return normalizeServerProfile(
    { ...(snap.val() as Partial<ServerProfile>), id: serverId },
    serverId,
  );
}

async function fetchUserProfileFast(
  userId: string,
  cache?: Map<string, UserProfile>,
): Promise<UserProfile | null> {
  if (!userId) return null;
  if (cache?.has(userId)) return cache.get(userId)!;
  const snap = await dbGet(dbRef(`users/${userId}`));
  if (!snap.exists()) return null;
  const user = normalizeUserProfile({ ...(snap.val() as Partial<UserProfile>), id: userId });
  cache?.set(userId, user);
  return user;
}

function resolveChannelFromServer(
  server: ServerProfile | null,
  idOrName?: string | null,
): ServerChannelItem | null {
  if (!server || !idOrName) return null;
  const needle = idOrName.trim().replace(/^#/, '').toLowerCase();
  if (!needle) return null;
  for (const item of server.items) {
    if (item.type !== 'channel') continue;
    if (item.id === idOrName.trim() || item.name.trim().toLowerCase() === needle) {
      return item;
    }
  }
  return null;
}

function resolveRoleFromServer(
  server: ServerProfile | null,
  idOrName?: string | null,
): ServerRole | null {
  if (!server || !idOrName) return null;
  const needle = idOrName.trim().replace(/^@/, '').toLowerCase();
  if (!needle) return null;
  return (
    server.roles.find(
      (r) => r.id === idOrName.trim() || r.name.trim().toLowerCase() === needle,
    ) ?? null
  );
}

function resolveReactionEmojiKey(
  server: ServerProfile | null,
  rawEmoji: string,
): string {
  const trimmed = (rawEmoji || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('ce:')) return trimmed;
  if (server?.customEmojis?.length) {
    const shortcode = trimmed.replace(/^:+|:+$/g, '');
    if (trimmed.startsWith(':') && trimmed.endsWith(':') && shortcode) {
      const found = getCustomEmojiByShortcode(shortcode, server.customEmojis);
      if (found) return buildCustomReactionKey(found.id);
    }
    const byId = server.customEmojis.find((e) => e.id === trimmed);
    if (byId) return buildCustomReactionKey(byId.id);
  }
  return trimmed;
}

function doesReactionEmojiMatch(
  actualEmoji: string | null | undefined,
  candidate: string,
  server?: ServerProfile | null,
): boolean {
  const actual = (actualEmoji || '').trim();
  const cand = (candidate || '').trim();
  if (!actual || !cand) return false;
  if (normalizeEmojiValue(actual) === normalizeEmojiValue(cand)) return true;

  if (actual.startsWith('ce:')) {
    const parsed = parseCustomReactionKey(actual, server?.customEmojis);
    if (parsed) {
      if (cand === actual || cand === parsed.id) return true;
      const candShort = cand.replace(/^:+|:+$/g, '').toLowerCase();
      if (parsed.emoji && candShort === parsed.emoji.name.toLowerCase()) return true;
    }
  }
  if (server?.customEmojis?.length) {
    const resolvedCand = resolveReactionEmojiKey(server, cand);
    if (resolvedCand && normalizeEmojiValue(resolvedCand) === normalizeEmojiValue(actual)) {
      return true;
    }
  }
  return false;
}

async function applyMemberRoleChange(params: {
  serverId: string;
  targetUserId: string;
  roleId: string;
  action: 'add' | 'remove';
}): Promise<{ ok: boolean; nextIds: string[]; changed: boolean }> {
  const ref = dbRef(`servers/${params.serverId}/memberRoles/${params.targetUserId}`);
  let changed = false;
  let finalIds: string[] = [];

  const tx = await dbRunTransaction(ref, (cur) => {
    const existing: string[] = Array.isArray(cur)
      ? cur.filter((v): v is string => typeof v === 'string' && v.length > 0)
      : cur && typeof cur === 'object'
        ? Object.entries(cur as Record<string, unknown>)
            .filter(([, enabled]) => Boolean(enabled))
            .map(([rid]) => rid)
        : [];
    const set = new Set(existing);
    if (params.action === 'add') {
      if (!set.has(params.roleId)) {
        set.add(params.roleId);
        changed = true;
      }
    } else {
      if (set.has(params.roleId)) {
        set.delete(params.roleId);
        changed = true;
      }
    }
    finalIds = Array.from(set);
    return finalIds.length > 0 ? finalIds : null;
  });

  if (tx.committed && changed) {
    await dbUpdate(dbRef(`servers/${params.serverId}`), {
      updatedAt: Date.now(),
    }).catch(() => {});
  }
  return { ok: tx.committed, nextIds: finalIds, changed };
}

async function ensureRoleInServer(params: {
  server: ServerProfile;
  roleIdOrName: string;
  createIfMissing?: boolean;
}): Promise<{ role: ServerRole | null; server: ServerProfile }> {
  let srv = (await fetchLatestServer(params.server.id)) || params.server;
  const existing = resolveRoleFromServer(srv, params.roleIdOrName);
  if (existing) {
    if (isBotRestrictedStaffRole(existing)) {
      return { role: null, server: srv };
    }
    return { role: existing, server: srv };
  }
  if (!params.createIfMissing) {
    return { role: null, server: srv };
  }

  const cleanName = params.roleIdOrName.trim().replace(/^@/, '').slice(0, 32) || 'New Role';
  if (isReservedStaffRoleName(cleanName)) {
    return { role: null, server: srv };
  }
  let createdRole: ServerRole | null = null;
  await dbRunTransaction(dbRef(`servers/${srv.id}/roles`), (cur) => {
    const map: Record<string, ServerRole> =
      cur && typeof cur === 'object' && !Array.isArray(cur)
        ? { ...(cur as Record<string, ServerRole>) }
        : {};
    if (Array.isArray(cur)) {
      cur.forEach((r) => {
        if (r && typeof r === 'object' && (r as ServerRole).id) {
          map[(r as ServerRole).id] = r as ServerRole;
        }
      });
    }
    const lower = cleanName.toLowerCase();
    const already = Object.values(map).find(
      (r) => r?.name?.trim().toLowerCase() === lower,
    );
    if (already) {
      createdRole = already;
      return undefined;
    }
    const newRole = createDefaultRole(Object.keys(map).length, {
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      hoist: false,
      showTag: true,
      position: Object.keys(map).length,
    });
    createdRole = newRole;
    map[newRole.id] = newRole;
    return map;
  });

  const refreshed = (await fetchLatestServer(srv.id)) || srv;
  return {
    role: resolveRoleFromServer(refreshed, cleanName) || createdRole,
    server: refreshed,
  };
}

function normalizeReactionRoleConfig(
  botId: string,
  raw: Partial<BotReactionRoleConfig> | null | undefined,
): BotReactionRoleConfig {
  const rulesRaw = Array.isArray(raw?.rules) ? raw!.rules : [];
  const rules: BotReactionRoleRule[] = rulesRaw
    .filter((r): r is BotReactionRoleRule => Boolean(r && typeof r === 'object' && r.emoji && (r.roleName || r.roleId)))
    .map((r, idx) => ({
      id: r.id || `rr_${idx}_${Date.now()}`,
      emoji: String(r.emoji).trim(),
      ...(r.roleId ? { roleId: String(r.roleId).trim() } : {}),
      roleName: String(r.roleName || r.roleId || '').trim(),
    }));

  const panelMap: Record<string, boolean> = {};
  if (raw?.panelMessageIds && typeof raw.panelMessageIds === 'object') {
    for (const [msgId, val] of Object.entries(raw.panelMessageIds)) {
      if (val === true && msgId) panelMap[msgId] = true;
    }
  }

  return {
    botId: raw?.botId || botId,
    ownerId: raw?.ownerId || '',
    enabled: raw?.enabled !== false,
    mode: raw?.mode === 'all' ? 'all' : 'panels',
    panelMessageIds: panelMap,
    rules,
    updatedAt: Number(raw?.updatedAt) || Date.now(),
  };
}

export async function fetchBotReactionRoles(
  botId: string,
): Promise<BotReactionRoleConfig | null> {
  if (!botId) return null;
  const snap = await dbGet(dbRef(`botReactionRoles/${botId}`));
  if (!snap.exists()) return null;
  return normalizeReactionRoleConfig(botId, snap.val() as Partial<BotReactionRoleConfig>);
}

export async function saveBotReactionRoles(params: {
  owner: UserProfile;
  bot: UserProfile;
  enabled: boolean;
  mode: 'panels' | 'all';
  rules: BotReactionRoleRule[];
  panelMessageIds?: Record<string, boolean>;
}): Promise<{ ok: boolean; config?: BotReactionRoleConfig; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  const existing = await fetchBotReactionRoles(params.bot.id).catch(() => null);
  const cleanRules = params.rules
    .map((r, idx) => ({
      id: r.id || `rr_${idx}_${Date.now()}`,
      emoji: r.emoji.trim(),
      ...(r.roleId ? { roleId: r.roleId.trim() } : {}),
      roleName: r.roleName.trim(),
    }))
    .filter((r) => Boolean(r.emoji) && Boolean(r.roleName || r.roleId));

  const record: BotReactionRoleConfig = {
    botId: params.bot.id,
    ownerId: params.owner.id,
    enabled: Boolean(params.enabled),
    mode: params.mode === 'all' ? 'all' : 'panels',
    panelMessageIds: params.panelMessageIds ?? existing?.panelMessageIds ?? {},
    rules: cleanRules,
    updatedAt: Date.now(),
  };
  try {
    await dbSet(dbRef(`botReactionRoles/${params.bot.id}`), record);
    emitBotLog(
      params.bot.id,
      'info',
      `Saved ${cleanRules.length} reaction ${cleanRules.length === 1 ? 'role' : 'roles'} (${record.enabled ? 'active' : 'paused'}).`,
    );
    return { ok: true, config: record };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save reaction roles.',
    };
  }
}

export async function postReactionRolePanel(params: {
  owner: UserProfile;
  bot: UserProfile;
  server: ServerProfile;
  channel: ServerChannelItem;
  titleText: string;
  rules: BotReactionRoleRule[];
  mode: 'panels' | 'all';
}): Promise<{ ok: boolean; messageId?: string; config?: BotReactionRoleConfig; error?: string }> {
  if (!params.bot.isBot || params.bot.botOwnerId !== params.owner.id) {
    return { ok: false, error: 'You do not own this bot.' };
  }
  const cleanRules = params.rules.filter((r) => r.emoji.trim() && (r.roleName.trim() || r.roleId));
  if (cleanRules.length === 0) {
    return { ok: false, error: 'Add at least one emoji and role first.' };
  }

  try {
    let workingServer = (await fetchLatestServer(params.server.id)) || params.server;
    const resolvedRules: BotReactionRoleRule[] = [];
    const lines: string[] = [
      params.titleText.trim() || 'React below to get or remove a role:',
      '',
    ];

    for (const rule of cleanRules) {
      const emojiKey = resolveReactionEmojiKey(workingServer, rule.emoji);
      const existingRole = resolveRoleFromServer(
        workingServer,
        rule.roleId || rule.roleName,
      );
      if (existingRole && isBotRestrictedStaffRole(existingRole)) {
        return {
          ok: false,
          error: `Bots cannot grant staff or privileged role "${existingRole.name}".`,
        };
      }
      if (!existingRole && isReservedStaffRoleName(rule.roleName)) {
        return {
          ok: false,
          error: `Bots cannot create or grant staff role "${rule.roleName}".`,
        };
      }
      const ensured = await ensureRoleInServer({
        server: workingServer,
        roleIdOrName: rule.roleId || rule.roleName,
        createIfMissing: true,
      });
      workingServer = ensured.server;
      const role = ensured.role;
      if (!role || isBotRestrictedStaffRole(role)) {
        return {
          ok: false,
          error: `Bots cannot assign staff or privileged role "${role?.name || rule.roleName}".`,
        };
      }
      const resolvedRule: BotReactionRoleRule = {
        id: rule.id,
        emoji: emojiKey,
        ...(role?.id ? { roleId: role.id } : rule.roleId ? { roleId: rule.roleId } : {}),
        roleName: role?.name || rule.roleName,
      };
      resolvedRules.push(resolvedRule);

      const parsedCustom = parseCustomReactionKey(emojiKey, workingServer.customEmojis);
      const displayEmoji = parsedCustom?.emoji
        ? `<:${parsedCustom.emoji.name}:${parsedCustom.emoji.id}>`
        : emojiKey;
      lines.push(`${displayEmoji} — **${resolvedRule.roleName}**`);
    }

    const sent = await sendChannelMessage(
      workingServer.id,
      params.channel.id,
      params.bot,
      lines.join('\n'),
      null,
    );
    if (!sent.ok || !sent.messageId) {
      return { ok: false, error: sent.error || 'Failed to post panel message.' };
    }

    const existing = await fetchBotReactionRoles(params.bot.id).catch(() => null);
    const nextPanels = {
      ...(existing?.panelMessageIds || {}),
      [sent.messageId]: true,
    };

    const saveRes = await saveBotReactionRoles({
      owner: params.owner,
      bot: params.bot,
      enabled: true,
      mode: params.mode,
      rules: resolvedRules,
      panelMessageIds: nextPanels,
    });

    for (const rule of resolvedRules) {
      await dbSet(
        dbRef(
          `messages/${workingServer.id}/${params.channel.id}/${sent.messageId}/reactions/${rule.emoji}/${params.bot.id}`,
        ),
        true,
      );
    }

    emitBotLog(
      params.bot.id,
      'info',
      `Posted reaction role panel in #${params.channel.name} (${resolvedRules.length} emojis).`,
    );
    return {
      ok: true,
      messageId: sent.messageId,
      config: saveRes.config,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to post reaction role panel.',
    };
  }
}

export async function createBotContext(params: {
  event: BotEventName;
  bot: UserProfile;
  prefix: string;
  server: ServerProfile | null;
  channel: ServerChannelItem | null;
  message: ChannelMessage | null;
  user: UserProfile | null;
  emoji?: string | null;
  command?: string | null;
  args?: string[];
  rawArgs?: string;
  options?: Record<string, string>;
  customId?: string | null;
  interactionType?: 'button' | 'select' | null;
  values?: string[];
  userCache?: Map<string, UserProfile>;
}): Promise<BotContext> {
  const { bot, event, prefix } = params;
  const userCache = params.userCache || new Map<string, UserProfile>();
  if (params.user) userCache.set(params.user.id, params.user);
  userCache.set(bot.id, bot);

  let currentServer = params.server;
  const resolvedOptions: Record<string, string> = { ...(params.options || {}) };

  const refreshServer = async (): Promise<ServerProfile | null> => {
    if (!currentServer?.id) return currentServer;
    const fresh = await fetchLatestServer(currentServer.id);
    if (fresh) currentServer = fresh;
    return currentServer;
  };

  const resolveMemberTarget = async (
    target?: string | UserProfile,
  ): Promise<UserProfile | null> => {
    if (!target) return params.user;
    if (typeof target !== 'string') return target;
    const clean = target.trim().replace(/^@/, '').replace(/^<@/, '').replace(/>$/, '');
    const lower = clean.toLowerCase();
    const direct = await fetchUserProfileFast(clean, userCache);
    if (direct) return direct;
    const srv = await refreshServer();
    if (!srv) return null;
    const snap = await dbGet(dbRef(`servers/${srv.id}/members`));
    if (!snap.exists()) return null;
    const memberIds = Object.keys(snap.val() as Record<string, unknown>);
    for (const uid of memberIds) {
      const profile = await fetchUserProfileFast(uid, userCache);
      if (!profile) continue;
      if (
        profile.id === clean ||
        profile.username.toLowerCase() === lower ||
        profile.displayName.toLowerCase() === lower
      ) {
        return profile;
      }
    }
    return null;
  };

  const mentionIds = params.message?.mentions?.userIds || [];
  const mentionUsers: UserProfile[] = [];
  for (const uid of mentionIds) {
    const u = await fetchUserProfileFast(uid, userCache);
    if (u) mentionUsers.push(u);
  }
  // Also parse inline @username mentions if mentions.userIds wasn't populated
  if (mentionUsers.length === 0 && params.message?.content) {
    const rawMatches = Array.from(params.message.content.matchAll(/@([a-zA-Z0-9_.-]+)/g));
    for (const m of rawMatches) {
      const found = await resolveMemberTarget(m[1]);
      if (found && !mentionUsers.some((u) => u.id === found.id)) {
        mentionUsers.push(found);
      }
    }
  }

  const normalizeSendOpts = (
    textOrOpts: string | BotMessageSendOptions,
    defaultReply: boolean,
  ): {
    content: string;
    replyTo: MessageReplyRef | null;
    attachments?: MessageAttachment[];
    mentions?: MessageMentions;
    poll?: MessagePoll;
    embeds?: BotMessageEmbed[];
    components?: BotComponentRow[];
    pin?: boolean;
  } => {
    const opts: BotMessageSendOptions =
      typeof textOrOpts === 'string' ? { content: textOrOpts } : textOrOpts;
    let replyTo: MessageReplyRef | null = null;
    const shouldReply = opts.reply !== undefined ? opts.reply : defaultReply;
    if (shouldReply && params.message) {
      replyTo = {
        messageId: params.message.id,
        authorId: params.message.authorId,
        authorName: params.message.authorName || params.message.authorUsername || 'user',
        text: params.message.content || '[attachment]',
      };
    } else if (opts.replyTo && typeof opts.replyTo === 'object') {
      replyTo = opts.replyTo;
    }
    return {
      content: opts.content ?? '',
      replyTo,
      attachments: opts.attachments,
      mentions: opts.mentions,
      poll: opts.poll,
      embeds: opts.embeds,
      components: opts.components,
      pin: opts.pin,
    };
  };

  const sendToChannelInternal = async (
    targetServerId: string,
    targetChannelId: string,
    textOrOpts: string | BotMessageSendOptions,
    defaultReply: boolean,
  ) => {
    const parsed = normalizeSendOpts(textOrOpts, defaultReply);
    const res = await sendChannelMessage(
      targetServerId,
      targetChannelId,
      bot,
      parsed.content,
      parsed.replyTo,
      {
        attachments: parsed.attachments,
        mentions: parsed.mentions,
        poll: parsed.poll,
        embeds: parsed.embeds,
        components: parsed.components,
      },
    );
    if (res.ok && res.messageId && parsed.pin) {
      await dbUpdate(dbRef(`messages/${targetServerId}/${targetChannelId}/${res.messageId}`), {
        pinned: true,
        pinnedAt: Date.now(),
        pinnedBy: bot.displayName || bot.username,
      });
    }
    return res;
  };

  const resolveAllowedUserIds = async (
    entries?: Array<string | UserProfile>,
    includeInvoking = false,
  ): Promise<string[]> => {
    const ids = new Set<string>([bot.id]);
    if (includeInvoking && params.user?.id) {
      ids.add(params.user.id);
    }
    if (Array.isArray(entries)) {
      for (const entry of entries) {
        if (!entry) continue;
        if (typeof entry === 'object' && entry.id) {
          ids.add(entry.id);
        } else if (typeof entry === 'string') {
          const found = await resolveMemberTarget(entry);
          if (found) ids.add(found.id);
          else if (entry.trim()) ids.add(entry.trim());
        }
      }
    }
    return Array.from(ids);
  };

  const sanitizeChannelOverwrite = (
    raw?: ChannelPermissionOverwrite | Record<string, unknown> | null,
  ): ChannelPermissionOverwrite => {
    const clean: ChannelPermissionOverwrite = {};
    if (!raw || typeof raw !== 'object') return clean;
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'boolean') {
        clean[k as ChannelPermissionKey] = v;
      }
    }
    return clean;
  };

  const resolveRoleOverwritesMap = (
    srv: ServerProfile,
    rawMap?: Record<string, ChannelPermissionOverwrite> | null,
  ): Record<string, ChannelPermissionOverwrite> | undefined => {
    if (!rawMap || typeof rawMap !== 'object') return undefined;
    const out: Record<string, ChannelPermissionOverwrite> = {};
    for (const [rawKey, perms] of Object.entries(rawMap)) {
      const cleanPerms = sanitizeChannelOverwrite(perms);
      if (Object.keys(cleanPerms).length === 0) continue;
      const role = resolveRoleFromServer(srv, rawKey);
      const rid = role?.id || rawKey.trim();
      if (rid) out[rid] = { ...(out[rid] || {}), ...cleanPerms };
    }
    return out;
  };

  const resolveUserOverwritesMap = async (
    rawMap?: Record<string, ChannelPermissionOverwrite> | null,
  ): Promise<Record<string, ChannelPermissionOverwrite> | undefined> => {
    if (!rawMap || typeof rawMap !== 'object') return undefined;
    const out: Record<string, ChannelPermissionOverwrite> = {};
    for (const [rawKey, perms] of Object.entries(rawMap)) {
      const cleanPerms = sanitizeChannelOverwrite(perms);
      if (Object.keys(cleanPerms).length === 0) continue;
      const found = await resolveMemberTarget(rawKey);
      const uid = found?.id || rawKey.trim();
      if (uid) out[uid] = { ...(out[uid] || {}), ...cleanPerms };
    }
    return out;
  };

  const resolveRoleIds = (
    srv: ServerProfile,
    entries?: Array<string | ServerRole>,
  ): string[] => {
    const ids = new Set<string>();
    if (!Array.isArray(entries)) return [];
    for (const entry of entries) {
      if (!entry) continue;
      if (typeof entry === 'object' && entry.id) {
        ids.add(entry.id);
      } else if (typeof entry === 'string') {
        const found = resolveRoleFromServer(srv, entry);
        if (found) ids.add(found.id);
      }
    }
    return Array.from(ids);
  };

  const buildImageAttachment = (url: string, idx = 0): MessageAttachment => {
    const isGif = /\.gif(\?|$)/i.test(url);
    return {
      id: `img_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'image',
      url,
      fileName: isGif ? 'bot-gif.gif' : 'bot-image.png',
      mimeType: isGif ? 'image/gif' : 'image/png',
      size: 0,
    };
  };

  const saveServerItemsMap = async (
    srv: ServerProfile,
    nextItems: Array<ServerChannelItem | ServerDividerItem>,
  ) => {
    const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
    nextItems.forEach((item, idx) => {
      indexed[item.id] = { ...item, order: idx };
    });
    await dbUpdate(dbRef(`servers/${srv.id}`), {
      items: Object.keys(indexed).length > 0 ? indexed : null,
      updatedAt: Date.now(),
    });
    currentServer = { ...srv, items: nextItems.map((it, idx) => ({ ...it, order: idx })) };
  };

  const searchGifsSafe = async (query = '', limit = 12): Promise<GifSearchItem[]> => {
    const cleanQ = (query || '').trim();
    const safeLimit = Math.max(1, Math.min(24, limit));
    try {
      const results = await searchGifs(cleanQ, safeLimit);
      if (results.length > 0) return results;
    } catch {
      // Fallback to public web image search when KLIPY_API_KEY is not configured
    }
    try {
      const webResults = await searchWebImages(cleanQ ? `${cleanQ} gif` : 'funny reaction gif');
      return webResults.slice(0, safeLimit).map((item) => ({
        id: item.id,
        title: item.title,
        url: item.url,
        previewUrl: item.thumbnailUrl || item.url,
        width: item.width,
        height: item.height,
      }));
    } catch {
      return [];
    }
  };

  const ctxObj: BotContext = {
    event,
    bot,
    get server() {
      return currentServer;
    },
    channel: params.channel,
    message: params.message,
    user: params.user,
    author: params.user,
    member: params.user,
    emoji: params.emoji ?? null,
    emojiMatches(...candidates: string[]) {
      return candidates.some((c) => doesReactionEmojiMatch(params.emoji, c, currentServer));
    },
    command: params.command ?? null,
    prefix,
    args: params.args || [],
    rawArgs: params.rawArgs || '',
    options: resolvedOptions,
    fields: resolvedOptions,
    customId: params.customId ?? null,
    interactionType: params.interactionType ?? null,
    values: Array.isArray(params.values) ? params.values : [],
    value: Array.isArray(params.values) && params.values.length > 0 ? params.values[0] : null,
    ui: BOT_UI_BUILDERS,
    mentions: {
      everyone: Boolean(params.message?.mentions?.everyone),
      userIds: mentionUsers.map((u) => u.id),
      users: mentionUsers,
      firstUser: mentionUsers[0] ?? null,
    },
    isBot: Boolean(params.user?.isBot),
    isOwner: Boolean(params.user && currentServer && checkIsOwner(params.user, currentServer)),
    db: createBotDbAccessor(bot.id, currentServer?.id || 'global'),

    getOption(name: string, fallback = ''): string {
      const val = resolvedOptions[name.toLowerCase()];
      return val !== undefined && val !== '' ? val : fallback;
    },
    getString(name: string, fallback = ''): string {
      return ctxObj.getOption(name, fallback);
    },
    getNumber(name: string, fallback?: number): number | null {
      const raw = resolvedOptions[name.toLowerCase()];
      if (raw === undefined || raw === '') return fallback ?? null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : fallback ?? null;
    },
    getBoolean(name: string, fallback = false): boolean {
      const raw = (resolvedOptions[name.toLowerCase()] || '').trim().toLowerCase();
      if (!raw) return fallback;
      return raw === 'true' || raw === 'yes' || raw === '1' || raw === 'on';
    },
    async getUser(name?: string): Promise<UserProfile | null> {
      const raw = name ? resolvedOptions[name.toLowerCase()] : '';
      if (raw) {
        const found = await resolveMemberTarget(raw);
        if (found) return found;
      }
      if (!name) return mentionUsers[0] || params.user || null;
      return mentionUsers[0] || null;
    },
    getChannel(name?: string): ServerChannelItem | null {
      const raw = name ? resolvedOptions[name.toLowerCase()] : '';
      if (raw) return resolveChannelFromServer(currentServer, raw);
      return params.channel;
    },
    getRole(name?: string): ServerRole | null {
      const raw = name ? resolvedOptions[name.toLowerCase()] : '';
      if (raw) return resolveRoleFromServer(currentServer, raw);
      return null;
    },

    async reply(textOrOpts) {
      if (!currentServer?.id || !params.channel?.id) {
        return { ok: false, error: 'No active channel to reply in.' };
      }
      return sendToChannelInternal(currentServer.id, params.channel.id, textOrOpts, true);
    },

    async send(textOrOpts) {
      if (!currentServer?.id || !params.channel?.id) {
        return { ok: false, error: 'No active channel to send in.' };
      }
      return sendToChannelInternal(currentServer.id, params.channel.id, textOrOpts, false);
    },

    async sendTo(channelIdOrName, textOrOpts) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = resolveChannelFromServer(srv, channelIdOrName);
      if (!ch) return { ok: false, error: `Channel "${channelIdOrName}" not found.` };
      return sendToChannelInternal(srv.id, ch.id, textOrOpts, false);
    },

    async sendEmbed(embed, contentOrOpts, maybeOpts) {
      const embeds = Array.isArray(embed) ? embed : [embed];
      const baseOpts: BotMessageSendOptions & { channel?: string } =
        typeof contentOrOpts === 'string'
          ? { ...(maybeOpts || {}), content: contentOrOpts, embeds }
          : { ...(contentOrOpts || {}), embeds };
      return ctxObj.sendUI(baseOpts);
    },

    async sendUI(opts) {
      const srv = await refreshServer();
      const targetCh = opts.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found.' };
      }
      return sendToChannelInternal(srv.id, targetCh.id, opts, Boolean(opts.reply));
    },

    async replyUI(opts) {
      if (!currentServer?.id || !params.channel?.id) {
        return { ok: false, error: 'No active channel to reply in.' };
      }
      return sendToChannelInternal(currentServer.id, params.channel.id, { ...opts, reply: true }, true);
    },

    async updateMessage(patch, messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      if (!srv?.id || !ch?.id || !targetMsgId) {
        return { ok: false, error: 'Target message not found.' };
      }
      const nextPatch = typeof patch === 'string' ? { content: patch } : patch;
      return updateChannelMessagePayload(srv.id, ch.id, targetMsgId, nextPatch);
    },

    async deferUpdate() {
      return { ok: true };
    },

    async sendPoll(question, options, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found for poll.' };
      }
      const cleanOpts = options
        .map((opt, idx) =>
          typeof opt === 'string'
            ? { id: `opt_${idx + 1}`, text: opt.trim().slice(0, 80) }
            : {
                id: `opt_${idx + 1}`,
                text: opt.text.trim().slice(0, 80),
                ...(opt.emoji ? { emoji: opt.emoji.slice(0, 12) } : {}),
              },
        )
        .filter((o) => o.text.length > 0);
      if (!question.trim() || cleanOpts.length < 2) {
        return { ok: false, error: 'Poll requires a question and at least 2 options.' };
      }
      return sendToChannelInternal(
        srv.id,
        targetCh.id,
        {
          content: opts?.content || '',
          pin: opts?.pin,
          poll: {
            question: question.trim().slice(0, 200),
            options: cleanOpts,
            allowMultiple: Boolean(opts?.allowMultiple),
            closesAt:
              typeof opts?.durationHours === 'number' && opts.durationHours > 0
                ? Date.now() + opts.durationHours * 3_600_000
                : null,
            closed: false,
          },
        },
        false,
      );
    },

    async searchGifs(query = '', limit = 12) {
      return searchGifsSafe(query, limit);
    },

    async sendGif(query, caption, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found to send GIF.' };
      }
      const cleanQ = (query || '').trim();
      const results = await searchGifsSafe(cleanQ, 12);
      if (results.length === 0) {
        return { ok: false, error: `No GIF results found for "${cleanQ}".` };
      }
      const chosen = results[Math.floor(Math.random() * Math.min(results.length, 6))];
      const res = await sendToChannelInternal(
        srv.id,
        targetCh.id,
        {
          content: caption || '',
          reply: opts?.reply ?? false,
          embeds: opts?.embeds,
          components: opts?.components,
          attachments: [
            {
              id: `gif_${chosen.id}_${Date.now()}`,
              kind: 'image',
              url: chosen.url,
              fileName: `${chosen.title || 'klipy'}.gif`,
              mimeType: 'image/gif',
              size: 0,
              width: chosen.width,
              height: chosen.height,
            },
          ],
        },
        Boolean(opts?.reply),
      );
      return { ...res, gifUrl: chosen.url };
    },

    async searchImages(query, limit = 10) {
      try {
        const list = await searchWebImages(query);
        return list.slice(0, Math.max(1, Math.min(25, limit)));
      } catch {
        return [];
      }
    },

    async sendWebImage(query, caption, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found.' };
      }
      const results = await ctxObj.searchImages(query, 8);
      if (results.length === 0) {
        return { ok: false, error: `No web images found for "${query}".` };
      }
      const chosen = results[Math.floor(Math.random() * Math.min(results.length, 5))];
      const res = await sendToChannelInternal(
        srv.id,
        targetCh.id,
        {
          content: caption || '',
          reply: opts?.reply ?? false,
          embeds: opts?.embeds,
          components: opts?.components,
          attachments: [buildImageAttachment(chosen.url, 0)],
        },
        Boolean(opts?.reply),
      );
      return { ...res, imageUrl: chosen.url };
    },

    async sendImage(imageUrl, caption, opts) {
      const urls = Array.isArray(imageUrl) ? imageUrl : [imageUrl];
      return ctxObj.sendImages(urls, caption, opts);
    },

    async sendImages(imageUrls, caption, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found.' };
      }
      const cleanUrls = imageUrls.map((u) => String(u).trim()).filter(Boolean).slice(0, 6);
      if (cleanUrls.length === 0) {
        return { ok: false, error: 'No valid image URLs provided.' };
      }
      return sendToChannelInternal(
        srv.id,
        targetCh.id,
        {
          content: caption || '',
          reply: opts?.reply ?? false,
          embeds: opts?.embeds,
          components: opts?.components,
          attachments: cleanUrls.map((u, idx) => buildImageAttachment(u, idx)),
        },
        Boolean(opts?.reply),
      );
    },

    async edit(newContent, messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      if (!srv?.id || !ch?.id || !targetMsgId) {
        return { ok: false, error: 'Target message not found.' };
      }
      const clean = newContent.trim();
      if (!clean) return { ok: false, error: 'Content cannot be empty.' };
      await dbUpdate(dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}`), {
        content: clean,
        editedAt: Date.now(),
      });
      return { ok: true };
    },

    async delete(messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      if (!srv?.id || !ch?.id || !targetMsgId) {
        return { ok: false, error: 'Target message not found.' };
      }
      await dbRemove(dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}`));
      return { ok: true };
    },

    async bulkDelete(count = 10, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!srv?.id || !ch?.id) {
        return { ok: false, deleted: 0, error: 'Channel not found.' };
      }
      const safeCount = Math.max(1, Math.min(100, Math.round(count)));
      const msgs = await ctxObj.fetchMessages(safeCount, ch.id);
      let deleted = 0;
      for (const m of msgs) {
        await dbRemove(dbRef(`messages/${srv.id}/${ch.id}/${m.id}`));
        deleted += 1;
      }
      return { ok: true, deleted };
    },

    async fetchMessages(limit = 25, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!srv?.id || !ch?.id) return [];
      const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
      const snap = await dbGet(
        dbQuery(dbRef(`messages/${srv.id}/${ch.id}`), dbLimitToLast(safeLimit)),
      );
      if (!snap.exists()) return [];
      const raw = snap.val() as Record<string, Partial<ChannelMessage>>;
      const list: ChannelMessage[] = [];
      for (const [id, entry] of Object.entries(raw || {})) {
        if (!entry || !entry.authorId) continue;
        list.push({
          id,
          serverId: entry.serverId || srv.id,
          channelId: entry.channelId || ch.id,
          authorId: entry.authorId,
          authorName: entry.authorName,
          authorUsername: entry.authorUsername,
          content: typeof entry.content === 'string' ? entry.content : '',
          createdAt: Number(entry.createdAt) || 0,
          editedAt: entry.editedAt ? Number(entry.editedAt) : null,
          pinned: Boolean(entry.pinned),
          reactions: entry.reactions,
          mentions: entry.mentions,
          attachments: entry.attachments,
          poll: entry.poll,
          replyTo: entry.replyTo,
          embeds: entry.embeds,
          components: entry.components,
        });
      }
      return list.sort((a, b) => a.createdAt - b.createdAt);
    },

    async pin(messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      if (!srv?.id || !ch?.id || !targetMsgId) {
        return { ok: false, error: 'Target message not found.' };
      }
      await dbUpdate(dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}`), {
        pinned: true,
        pinnedAt: Date.now(),
        pinnedBy: bot.displayName || bot.username,
      });
      return { ok: true, pinned: true };
    },

    async react(emoji, messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      const cleanEmoji = resolveReactionEmojiKey(srv, emoji);
      if (!srv?.id || !ch?.id || !targetMsgId || !cleanEmoji) {
        return { ok: false, error: 'Missing message or emoji.' };
      }
      await dbSet(
        dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}/reactions/${cleanEmoji}/${bot.id}`),
        true,
      );
      return { ok: true };
    },

    async unreact(emoji, messageId, channelIdOrName) {
      const srv = await refreshServer();
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      const targetMsgId = messageId || params.message?.id;
      const cleanEmoji = resolveReactionEmojiKey(srv, emoji);
      if (!srv?.id || !ch?.id || !targetMsgId || !cleanEmoji) {
        return { ok: false, error: 'Missing message or emoji.' };
      }
      await dbRemove(
        dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}/reactions/${cleanEmoji}/${bot.id}`),
      );
      return { ok: true };
    },

    async dm(targetUserOrId, textOrOpts) {
      const peer = await resolveMemberTarget(targetUserOrId);
      if (!peer) return { ok: false, error: 'User not found.' };
      const thread = await openOrCreateDmThread(bot, peer);
      if (!thread.ok) return { ok: false, error: thread.error || 'Could not open DM thread.' };
      const parsed = normalizeSendOpts(textOrOpts, false);
      const res = await sendChannelMessage(DM_SERVER_ID, thread.dmId, bot, parsed.content, null, {
        attachments: parsed.attachments,
        poll: parsed.poll,
        embeds: parsed.embeds,
        components: parsed.components,
      });
      if (res.ok) {
        await recordDmMessageActivity(
          bot.id,
          peer.id,
          thread.dmId,
          parsed.content || (parsed.poll ? `[Poll] ${parsed.poll.question}` : '[attachment]'),
        );
      }
      return res;
    },

    async addRole(roleIdOrName, targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Server or member not found.' };
      const role = resolveRoleFromServer(srv, roleIdOrName);
      if (!role) return { ok: false, error: `Role "${roleIdOrName}" not found.` };
      if (isBotRestrictedStaffRole(role)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked addRole("${role.name}"): bots cannot grant staff or privileged roles.`,
        );
        return {
          ok: false,
          error: `Bots cannot assign staff or privileged role "${role.name}".`,
        };
      }
      const res = await applyMemberRoleChange({
        serverId: srv.id,
        targetUserId: target.id,
        roleId: role.id,
        action: 'add',
      });
      if (!res.ok) return { ok: false, error: 'Could not assign role.' };
      currentServer = {
        ...srv,
        memberRoles: { ...srv.memberRoles, [target.id]: res.nextIds },
      };
      return { ok: true, role };
    },

    async removeRole(roleIdOrName, targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Server or member not found.' };
      const role = resolveRoleFromServer(srv, roleIdOrName);
      if (!role) return { ok: false, error: `Role "${roleIdOrName}" not found.` };
      if (isBotRestrictedStaffRole(role)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked removeRole("${role.name}"): bots cannot modify staff or privileged roles.`,
        );
        return {
          ok: false,
          error: `Bots cannot remove staff or privileged role "${role.name}".`,
        };
      }
      const res = await applyMemberRoleChange({
        serverId: srv.id,
        targetUserId: target.id,
        roleId: role.id,
        action: 'remove',
      });
      if (!res.ok) return { ok: false, error: 'Could not remove role.' };
      currentServer = {
        ...srv,
        memberRoles: { ...srv.memberRoles, [target.id]: res.nextIds },
      };
      return { ok: true, role };
    },

    async toggleRole(roleIdOrName, targetUser) {
      const has = await ctxObj.hasRole(roleIdOrName, targetUser);
      if (has) {
        const res = await ctxObj.removeRole(roleIdOrName, targetUser);
        return { ...res, added: false };
      }
      const res = await ctxObj.addRole(roleIdOrName, targetUser);
      return { ...res, added: true };
    },

    async hasRole(roleIdOrName, targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return false;
      const role = resolveRoleFromServer(srv, roleIdOrName);
      if (!role) return false;
      return (srv.memberRoles?.[target.id] || []).includes(role.id);
    },

    async getMemberRoles(targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return [];
      const ids = new Set(srv.memberRoles?.[target.id] || []);
      return srv.roles.filter((r) => ids.has(r.id));
    },

    async createRole(input) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const cleanName = input.name.trim().slice(0, 32) || 'New Role';
      if (isReservedStaffRoleName(cleanName)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked createRole("${cleanName}"): bots cannot create staff role names.`,
        );
        return {
          ok: false,
          error: `Bots cannot create staff role "${cleanName}".`,
        };
      }
      const requestedPerms = {
        ...(input.permissions || {}),
        ...(input.perms || {}),
      };
      const attemptedStaffKeys = STAFF_ROLE_PERMISSION_KEYS.filter(
        (k) => requestedPerms[k] === true,
      );
      if (attemptedStaffKeys.length > 0) {
        emitBotLog(
          bot.id,
          'warn',
          `Stripped staff permissions (${attemptedStaffKeys.join(', ')}) from createRole("${cleanName}").`,
        );
      }
      const safePermissions = sanitizeBotCreatedRolePermissions({
        ...DEFAULT_ROLE_PERMISSIONS,
        ...requestedPerms,
      });
      let createdRole: ServerRole | null = null;
      await dbRunTransaction(dbRef(`servers/${srv.id}/roles`), (cur) => {
        const map: Record<string, ServerRole> =
          cur && typeof cur === 'object' && !Array.isArray(cur)
            ? { ...(cur as Record<string, ServerRole>) }
            : {};
        if (Array.isArray(cur)) {
          cur.forEach((r) => {
            if (r && typeof r === 'object' && (r as ServerRole).id) {
              map[(r as ServerRole).id] = r as ServerRole;
            }
          });
        }
        const existingPositions = Object.values(map).map((r) => Number(r?.position) || 0);
        const bottomPosition = existingPositions.length > 0 ? Math.max(...existingPositions) + 1 : 0;
        const newRole = createDefaultRole(bottomPosition, {
          ...input,
          id: input.id || `role_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ...(input.color ? { colorStart: input.color, colorEnd: input.color } : {}),
          name: cleanName,
          position: bottomPosition,
          permissions: safePermissions,
        });
        createdRole = newRole;
        map[newRole.id] = newRole;
        return map;
      });
      await dbUpdate(dbRef(`servers/${srv.id}`), { updatedAt: Date.now() }).catch(() => {});
      const updatedSrv = await refreshServer();
      return {
        ok: Boolean(createdRole),
        role:
          (updatedSrv ? resolveRoleFromServer(updatedSrv, cleanName) : null) ||
          createdRole ||
          undefined,
      };
    },

    async updateRole(roleIdOrName, patch) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const existing = resolveRoleFromServer(srv, roleIdOrName);
      if (!existing) {
        return { ok: false, error: `Role "${roleIdOrName}" not found.` };
      }
      if (isBotRestrictedStaffRole(existing)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked updateRole("${existing.name}"): bots cannot modify staff or privileged roles.`,
        );
        return {
          ok: false,
          error: `Bots cannot modify staff or privileged role "${existing.name}".`,
        };
      }
      const nextName =
        typeof patch.name === 'string' && patch.name.trim()
          ? patch.name.trim().slice(0, 32)
          : existing.name;
      if (isReservedStaffRoleName(nextName)) {
        return {
          ok: false,
          error: `Bots cannot rename a role to reserved staff name "${nextName}".`,
        };
      }
      const requestedPerms = {
        ...(patch.permissions || {}),
        ...(patch.perms || {}),
      };
      const blockedStaffKeys = STAFF_ROLE_PERMISSION_KEYS.filter(
        (k) => requestedPerms[k] === true,
      );
      if (blockedStaffKeys.length > 0) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked staff permissions (${blockedStaffKeys.join(', ')}) in updateRole("${existing.name}").`,
        );
        return {
          ok: false,
          error: `Bots cannot grant staff permissions (${blockedStaffKeys.join(', ')}) on role "${existing.name}".`,
        };
      }
      const hasPermPatch =
        Object.keys(patch.permissions || {}).length > 0 ||
        Object.keys(patch.perms || {}).length > 0;
      const basePerms =
        patch.mergePermissions === false ? DEFAULT_ROLE_PERMISSIONS : existing.permissions;
      const safePermissions = hasPermPatch
        ? sanitizeBotCreatedRolePermissions({ ...basePerms, ...requestedPerms })
        : sanitizeBotCreatedRolePermissions(existing.permissions);

      const updatedRole = createDefaultRole(existing.position, {
        ...existing,
        ...patch,
        id: existing.id,
        position: existing.position,
        name: nextName,
        ...(patch.color
          ? {
              colorStart: patch.color,
              colorEnd: patch.colorEnd ?? patch.color,
            }
          : {}),
        permissions: safePermissions,
      });

      await dbSet(dbRef(`servers/${srv.id}/roles/${existing.id}`), updatedRole);
      await dbUpdate(dbRef(`servers/${srv.id}`), { updatedAt: Date.now() }).catch(() => {});
      await refreshServer();
      return { ok: true, role: updatedRole };
    },

    async editRole(roleIdOrName, patch) {
      return ctxObj.updateRole(roleIdOrName, patch);
    },

    async setRolePerms(roleIdOrName, permissions, opts) {
      return ctxObj.updateRole(roleIdOrName, {
        permissions,
        mergePermissions: opts?.merge !== false,
      });
    },

    async setRolePermissions(roleIdOrName, permissions, opts) {
      return ctxObj.setRolePerms(roleIdOrName, permissions, opts);
    },

    async deleteRole(roleIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const existing = resolveRoleFromServer(srv, roleIdOrName);
      if (!existing) {
        return { ok: false, error: `Role "${roleIdOrName}" not found.` };
      }
      if (isBotRestrictedStaffRole(existing)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked deleteRole("${existing.name}"): bots cannot delete staff or privileged roles.`,
        );
        return {
          ok: false,
          error: `Bots cannot delete staff or privileged role "${existing.name}".`,
        };
      }
      const updates: Record<string, unknown> = {
        [`roles/${existing.id}`]: null,
        updatedAt: Date.now(),
      };
      for (const [uid, rIds] of Object.entries(srv.memberRoles || {})) {
        if (Array.isArray(rIds) && rIds.includes(existing.id)) {
          const remaining = rIds.filter((id) => id !== existing.id);
          updates[`memberRoles/${uid}`] = remaining.length > 0 ? remaining : null;
        }
      }
      await dbUpdate(dbRef(`servers/${srv.id}`), updates);
      await refreshServer();
      return { ok: true };
    },

    getRolePerms(roleIdOrName) {
      const role = resolveRoleFromServer(currentServer, roleIdOrName);
      return role ? { ...role.permissions } : null;
    },

    async kick(targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Member not found.' };
      if (isTalkyHqName(srv.name)) {
        return { ok: false, error: 'Members cannot be kicked from Talky HQ.' };
      }
      if (checkIsOwner(target, srv)) {
        return { ok: false, error: 'Cannot kick the server owner.' };
      }
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`members/${target.id}`]: null,
        [`memberRoles/${target.id}`]: null,
        updatedAt: Date.now(),
      });
      return { ok: true };
    },

    async ban(targetUser, reason) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Member not found.' };
      if (isTalkyHqName(srv.name)) {
        return { ok: false, error: 'Members cannot be banned from Talky HQ.' };
      }
      if (checkIsOwner(target, srv)) {
        return { ok: false, error: 'Cannot ban the server owner.' };
      }
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`members/${target.id}`]: null,
        [`memberRoles/${target.id}`]: null,
        [`bannedUsers/${target.id}`]: {
          userId: target.id,
          username: target.username,
          reason: (reason || 'Banned by bot').slice(0, 180),
          bannedBy: bot.id,
          bannedAt: Date.now(),
        },
        updatedAt: Date.now(),
      });
      return { ok: true };
    },

    async unban(userIdOrUsername) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const clean = userIdOrUsername.trim().replace(/^@/, '');
      const target = (await resolveMemberTarget(clean)) || null;
      const uid = target?.id || clean;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`bannedUsers/${uid}`]: null,
        updatedAt: Date.now(),
      });
      return { ok: true };
    },

    async timeout(seconds, targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Member not found.' };
      if (checkIsOwner(target, srv)) {
        return { ok: false, error: 'Cannot timeout the server owner.' };
      }
      const sec = Number(seconds) || 0;
      const expiresAt = sec > 0 ? Date.now() + sec * 1000 : null;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`memberTimeouts/${target.id}`]: expiresAt,
        updatedAt: Date.now(),
      });
      return { ok: true };
    },

    async setNickname(nickname, targetUser) {
      const srv = await refreshServer();
      const target = await resolveMemberTarget(targetUser);
      if (!srv || !target) return { ok: false, error: 'Member not found.' };
      const clean = nickname.trim().slice(0, 32);
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        [`memberNicknames/${target.id}`]: clean || null,
        updatedAt: Date.now(),
      });
      return { ok: true };
    },

    async giveStars(amount, targetUser, reason) {
      const target = await resolveMemberTarget(targetUser);
      if (!target) return { ok: false, error: 'User not found.' };
      const delta = Math.max(1, Math.min(5000, Math.round(Number(amount) || 0)));
      if (!delta) return { ok: false, error: 'Invalid Star amount.' };
      const tx = await dbRunTransaction(dbRef(`users/${target.id}`), (raw) => {
        if (!raw || typeof raw !== 'object') return raw;
        const obj = raw as Partial<UserProfile>;
        const curr =
          typeof obj.stars === 'number' && Number.isFinite(obj.stars)
            ? obj.stars
            : DEFAULT_STARTING_STARS;
        return {
          ...obj,
          stars: curr + delta,
          updatedAt: Date.now(),
        };
      });
      if (!tx.committed) return { ok: false, error: 'Could not award Stars.' };
      const nextStars =
        tx.value && typeof tx.value === 'object'
          ? Number((tx.value as Partial<UserProfile>).stars) || delta
          : delta;
      if (reason) {
        emitBotLog(bot.id, 'info', `Awarded ${delta} Stars to @${target.username} (${reason})`);
      }
      return { ok: true, balance: nextStars };
    },

    async giveXp(amount, targetUser) {
      const target = await resolveMemberTarget(targetUser);
      if (!target) return { ok: false, error: 'User not found.' };
      const delta = Math.max(1, Math.min(2000, Math.round(Number(amount) || 0)));
      const res = await awardUserXp(target, delta, {
        source: 'bonus',
        enforceMessageCooldown: false,
      });
      return { ok: res.ok, xp: res.user?.xp, error: res.error };
    },

    async createChannel(nameOrOpts) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const opts: Omit<Partial<ServerChannelItem>, 'type'> & BotTempChannelInput =
        typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      const isPriv = opts.private ?? opts.isPrivate;
      const channelKind: ChannelKind = opts.kind ?? opts.type ?? 'text';
      const allowedUserIds = opts.allowedUsers
        ? await resolveAllowedUserIds(opts.allowedUsers, opts.includeInvokingUser !== false)
        : isPriv
          ? await resolveAllowedUserIds([], opts.includeInvokingUser !== false)
          : undefined;
      const allowedRoleIds = opts.allowedRoles ? resolveRoleIds(srv, opts.allowedRoles) : undefined;
      const deniedRoleIds = opts.deniedRoles ? resolveRoleIds(srv, opts.deniedRoles) : undefined;
      const resolvedRoleOverwrites = resolveRoleOverwritesMap(srv, opts.roleOverwrites);
      const resolvedUserOverwrites = await resolveUserOverwritesMap(opts.userOverwrites);

      const ttlRaw = opts.ttlSeconds ?? opts.tempSeconds ?? opts.expiresIn ?? opts.duration;
      const hasDuration = ttlRaw !== undefined || typeof opts.expiresAt === 'number';
      const durationSec = ttlRaw !== undefined ? parseDurationToSeconds(ttlRaw, 1800) : undefined;
      const expiresAt =
        typeof opts.expiresAt === 'number'
          ? opts.expiresAt
          : durationSec
            ? Date.now() + durationSec * 1000
            : undefined;

      const ch = createDefaultChannelItem(srv.items.length, {
        ...opts,
        type: 'channel',
        kind: channelKind,
        ...(typeof isPriv === 'boolean' ? { isPrivate: isPriv } : {}),
        ...(allowedUserIds ? { allowedUserIds } : {}),
        ...(allowedRoleIds ? { allowedRoleIds } : {}),
        ...(deniedRoleIds ? { deniedRoleIds } : {}),
        ...(resolvedRoleOverwrites ? { roleOverwrites: resolvedRoleOverwrites } : {}),
        ...(resolvedUserOverwrites ? { userOverwrites: resolvedUserOverwrites } : {}),
        ...(hasDuration
          ? {
              isTemporary: true,
              expiresAt,
              tempDurationSeconds: durationSec,
              createdByBotId: bot.id,
              createdByUserId: params.user?.id,
              tempReason: opts.reason,
            }
          : {}),
      });

      const sectionTarget = opts.afterSection || opts.categoryName;
      const nextItems = [...srv.items];
      if (sectionTarget) {
        const secNeedle = sectionTarget.trim().toLowerCase();
        const divIdx = nextItems.findIndex(
          (it) =>
            it.id === sectionTarget ||
            (it.type === 'divider' && it.label.trim().toLowerCase() === secNeedle),
        );
        if (divIdx >= 0) {
          let insertAt = divIdx + 1;
          while (insertAt < nextItems.length && nextItems[insertAt].type === 'channel') {
            insertAt += 1;
          }
          nextItems.splice(insertAt, 0, ch);
        } else {
          nextItems.push(ch);
        }
      } else {
        nextItems.push(ch);
      }

      await saveServerItemsMap(srv, nextItems);
      if (opts.initialMessage && channelKind !== 'voice') {
        await sendToChannelInternal(srv.id, ch.id, opts.initialMessage, false);
      }
      return { ok: true, channel: ch };
    },

    async createVoiceChannel(nameOrOpts) {
      const base = typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      return ctxObj.createChannel({ ...base, kind: 'voice' });
    },

    async createTextChannel(nameOrOpts) {
      const base = typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      return ctxObj.createChannel({ ...base, kind: 'text' });
    },

    async createAnnouncementChannel(nameOrOpts) {
      const base = typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      return ctxObj.createChannel({ ...base, kind: 'announcement' });
    },

    async createMediaChannel(nameOrOpts) {
      const base = typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      return ctxObj.createChannel({ ...base, kind: 'media' });
    },

    async createTempChannel(opts, durationOrSec) {
      const normalized: BotTempChannelInput =
        typeof opts === 'string'
          ? { name: opts, duration: durationOrSec ?? 1800, private: false }
          : {
              ...opts,
              duration:
                opts.duration ??
                opts.ttlSeconds ??
                opts.tempSeconds ??
                opts.expiresIn ??
                durationOrSec ??
                1800,
            };
      return ctxObj.createChannel(normalized);
    },

    async createPrivateChannel(opts) {
      return ctxObj.createChannel({
        ...opts,
        private: true,
      });
    },

    async extendTempChannel(durationOrSec, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };
      const addSec = parseDurationToSeconds(durationOrSec, 900);
      const baseMs = ch.expiresAt && ch.expiresAt > Date.now() ? ch.expiresAt : Date.now();
      const nextExpiresAt = baseMs + addSec * 1000;
      const nextItems = srv.items.map((item) =>
        item.type === 'channel' && item.id === ch.id
          ? {
              ...item,
              isTemporary: true,
              expiresAt: nextExpiresAt,
              tempDurationSeconds: (item.tempDurationSeconds || 0) + addSec,
            }
          : item,
      );
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, expiresAt: nextExpiresAt };
    },

    async setChannelAccess(channelIdOrNameOrAccess, maybeAccess) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const isObjFirst = typeof channelIdOrNameOrAccess === 'object' && channelIdOrNameOrAccess !== null;
      const access = (isObjFirst ? channelIdOrNameOrAccess : maybeAccess) || {};
      const ch = !isObjFirst && typeof channelIdOrNameOrAccess === 'string'
        ? resolveChannelFromServer(srv, channelIdOrNameOrAccess)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };

      const nextPriv = access.private ?? access.isPrivate;
      const nextAllowedUsers = access.allowedUsers
        ? await resolveAllowedUserIds(access.allowedUsers, false)
        : ch.allowedUserIds;
      const nextAllowedRoles = access.allowedRoles
        ? resolveRoleIds(srv, access.allowedRoles)
        : ch.allowedRoleIds;
      const nextDeniedRoles = access.deniedRoles
        ? resolveRoleIds(srv, access.deniedRoles)
        : ch.deniedRoleIds;
      const resolvedRoleOverwrites = access.roleOverwrites
        ? resolveRoleOverwritesMap(srv, access.roleOverwrites)
        : undefined;
      const resolvedUserOverwrites = access.userOverwrites
        ? await resolveUserOverwritesMap(access.userOverwrites)
        : undefined;

      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          updatedCh = {
            ...item,
            ...(typeof nextPriv === 'boolean' ? { isPrivate: nextPriv } : {}),
            allowedUserIds: nextAllowedUsers,
            allowedRoleIds: nextAllowedRoles,
            deniedRoleIds: nextDeniedRoles,
            ...(resolvedRoleOverwrites ? { roleOverwrites: resolvedRoleOverwrites } : {}),
            ...(resolvedUserOverwrites ? { userOverwrites: resolvedUserOverwrites } : {}),
          };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    async setChannelPerms(
      targetOrChannelOrOpts,
      permsOrTarget,
      channelOrPerms,
      opts,
    ) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };

      let channelRef: string | undefined;
      let roleRef: string | ServerRole | undefined;
      let userRef: string | UserProfile | undefined;
      let isEveryone = false;
      let permissionsInput: ChannelPermissionOverwrite | undefined;
      let merge = opts?.merge !== false;

      const isRoleObj = (v: unknown): v is ServerRole =>
        Boolean(v && typeof v === 'object' && 'position' in v && 'permissions' in v);
      const isUserObj = (v: unknown): v is UserProfile =>
        Boolean(v && typeof v === 'object' && 'username' in v);

      if (
        typeof targetOrChannelOrOpts === 'object' &&
        targetOrChannelOrOpts !== null &&
        'permissions' in targetOrChannelOrOpts &&
        !('position' in targetOrChannelOrOpts)
      ) {
        const cfg = targetOrChannelOrOpts as BotChannelPermsInput;
        channelRef = cfg.channel;
        roleRef = cfg.role;
        userRef = cfg.user;
        isEveryone = Boolean(cfg.everyone);
        permissionsInput = cfg.permissions;
        merge = cfg.merge !== false;
      } else if (
        typeof channelOrPerms === 'object' &&
        channelOrPerms !== null &&
        typeof targetOrChannelOrOpts === 'string'
      ) {
        // 3-arg style: (channelIdOrName, targetRoleOrUser, permissions)
        channelRef = targetOrChannelOrOpts;
        const target = permsOrTarget as string | ServerRole | UserProfile;
        if (typeof target === 'string' && /^@?everyone$/i.test(target.trim())) {
          isEveryone = true;
        } else if (isRoleObj(target)) {
          roleRef = target;
        } else if (isUserObj(target)) {
          userRef = target;
        } else if (typeof target === 'string') {
          const maybeRole = resolveRoleFromServer(srv, target);
          if (maybeRole) roleRef = maybeRole;
          else userRef = target;
        }
        permissionsInput = channelOrPerms;
      } else {
        // 2/3-arg style: (targetRoleOrUser, permissions, channelIdOrName?)
        channelRef = typeof channelOrPerms === 'string' ? channelOrPerms : undefined;
        permissionsInput = permsOrTarget as ChannelPermissionOverwrite;
        if (
          typeof targetOrChannelOrOpts === 'string' &&
          /^@?everyone$/i.test(targetOrChannelOrOpts.trim())
        ) {
          isEveryone = true;
        } else if (isRoleObj(targetOrChannelOrOpts)) {
          roleRef = targetOrChannelOrOpts;
        } else if (isUserObj(targetOrChannelOrOpts)) {
          userRef = targetOrChannelOrOpts;
        } else if (typeof targetOrChannelOrOpts === 'string') {
          const maybeRole = resolveRoleFromServer(srv, targetOrChannelOrOpts);
          if (maybeRole) roleRef = maybeRole;
          else userRef = targetOrChannelOrOpts;
        }
      }

      const ch = channelRef
        ? resolveChannelFromServer(srv, channelRef)
        : params.channel;
      if (!ch) return { ok: false, error: `Channel "${channelRef || ''}" not found.` };

      const cleanPerms = sanitizeChannelOverwrite(permissionsInput);
      if (Object.keys(cleanPerms).length === 0) {
        return { ok: false, error: 'Provide at least one boolean permission key.' };
      }

      if (isEveryone) {
        let updatedCh: ServerChannelItem | undefined;
        const nextItems = srv.items.map((item) => {
          if (item.type === 'channel' && item.id === ch.id) {
            updatedCh = {
              ...item,
              ...(typeof cleanPerms.viewChannel === 'boolean'
                ? { isPrivate: !cleanPerms.viewChannel }
                : {}),
              ...(typeof cleanPerms.sendMessages === 'boolean'
                ? { locked: !cleanPerms.sendMessages }
                : {}),
            };
            return updatedCh;
          }
          return item;
        });
        await saveServerItemsMap(srv, nextItems);
        return { ok: true, channel: updatedCh };
      }

      if (roleRef) {
        const role =
          typeof roleRef === 'object' ? roleRef : resolveRoleFromServer(srv, roleRef);
        if (!role) return { ok: false, error: 'Target role not found.' };
        const nextRoleOv = { ...(ch.roleOverwrites || {}) };
        nextRoleOv[role.id] = merge
          ? { ...(nextRoleOv[role.id] || {}), ...cleanPerms }
          : { ...cleanPerms };

        let nextAllowedRoles = [...(ch.allowedRoleIds || [])];
        let nextDeniedRoles = [...(ch.deniedRoleIds || [])];
        if (cleanPerms.viewChannel === true) {
          nextDeniedRoles = nextDeniedRoles.filter((id) => id !== role.id);
          if (!nextAllowedRoles.includes(role.id)) nextAllowedRoles.push(role.id);
        } else if (cleanPerms.viewChannel === false) {
          nextAllowedRoles = nextAllowedRoles.filter((id) => id !== role.id);
          if (!nextDeniedRoles.includes(role.id)) nextDeniedRoles.push(role.id);
        }

        let updatedCh: ServerChannelItem | undefined;
        const nextItems = srv.items.map((item) => {
          if (item.type === 'channel' && item.id === ch.id) {
            updatedCh = {
              ...item,
              allowedRoleIds: nextAllowedRoles,
              deniedRoleIds: nextDeniedRoles,
              roleOverwrites: nextRoleOv,
            };
            return updatedCh;
          }
          return item;
        });
        await saveServerItemsMap(srv, nextItems);
        return { ok: true, channel: updatedCh };
      }

      if (userRef) {
        const targetUser = await resolveMemberTarget(userRef);
        if (!targetUser) return { ok: false, error: 'Target user not found.' };
        const nextUserOv = { ...(ch.userOverwrites || {}) };
        nextUserOv[targetUser.id] = merge
          ? { ...(nextUserOv[targetUser.id] || {}), ...cleanPerms }
          : { ...cleanPerms };

        let nextAllowedUsers = [...(ch.allowedUserIds || [])];
        if (cleanPerms.viewChannel === true && !nextAllowedUsers.includes(targetUser.id)) {
          nextAllowedUsers.push(targetUser.id);
        } else if (cleanPerms.viewChannel === false) {
          nextAllowedUsers = nextAllowedUsers.filter((id) => id !== targetUser.id);
        }

        let updatedCh: ServerChannelItem | undefined;
        const nextItems = srv.items.map((item) => {
          if (item.type === 'channel' && item.id === ch.id) {
            updatedCh = {
              ...item,
              allowedUserIds: nextAllowedUsers,
              userOverwrites: nextUserOv,
            };
            return updatedCh;
          }
          return item;
        });
        await saveServerItemsMap(srv, nextItems);
        return { ok: true, channel: updatedCh };
      }

      return { ok: false, error: 'Specify a role, user, or "@everyone" target.' };
    },

    async setChannelPermissions(
      targetOrChannelOrOpts,
      permsOrTarget,
      channelOrPerms,
      opts,
    ) {
      return ctxObj.setChannelPerms(
        targetOrChannelOrOpts,
        permsOrTarget,
        channelOrPerms,
        opts,
      );
    },

    async clearChannelPerms(targetOrOpts, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      let channelRef = channelIdOrName;
      let roleRef: string | ServerRole | undefined;
      let userRef: string | UserProfile | undefined;

      if (
        typeof targetOrOpts === 'object' &&
        targetOrOpts !== null &&
        ('role' in targetOrOpts || 'user' in targetOrOpts || 'channel' in targetOrOpts)
      ) {
        channelRef = targetOrOpts.channel || channelIdOrName;
        roleRef = targetOrOpts.role;
        userRef = targetOrOpts.user;
      } else if (
        typeof targetOrOpts === 'object' &&
        targetOrOpts !== null &&
        'position' in targetOrOpts &&
        'permissions' in targetOrOpts
      ) {
        roleRef = targetOrOpts as ServerRole;
      } else if (
        typeof targetOrOpts === 'object' &&
        targetOrOpts !== null &&
        'username' in targetOrOpts
      ) {
        userRef = targetOrOpts as UserProfile;
      } else if (typeof targetOrOpts === 'string') {
        const maybeRole = resolveRoleFromServer(srv, targetOrOpts);
        if (maybeRole) roleRef = maybeRole;
        else userRef = targetOrOpts;
      }

      const ch = channelRef
        ? resolveChannelFromServer(srv, channelRef)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };

      const nextRoleOv = { ...(ch.roleOverwrites || {}) };
      const nextUserOv = { ...(ch.userOverwrites || {}) };
      let nextAllowedRoles = [...(ch.allowedRoleIds || [])];
      let nextDeniedRoles = [...(ch.deniedRoleIds || [])];
      let nextAllowedUsers = [...(ch.allowedUserIds || [])];

      if (roleRef) {
        const role =
          typeof roleRef === 'object' ? roleRef : resolveRoleFromServer(srv, roleRef);
        if (!role) return { ok: false, error: 'Target role not found.' };
        delete nextRoleOv[role.id];
        nextAllowedRoles = nextAllowedRoles.filter((id) => id !== role.id);
        nextDeniedRoles = nextDeniedRoles.filter((id) => id !== role.id);
      }
      if (userRef) {
        const u = await resolveMemberTarget(userRef);
        if (!u) return { ok: false, error: 'Target user not found.' };
        delete nextUserOv[u.id];
        nextAllowedUsers = nextAllowedUsers.filter((id) => id !== u.id);
      }

      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          updatedCh = {
            ...item,
            roleOverwrites: nextRoleOv,
            userOverwrites: nextUserOv,
            allowedRoleIds: nextAllowedRoles,
            deniedRoleIds: nextDeniedRoles,
            allowedUserIds: nextAllowedUsers,
          };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    getChannelPerms(channelIdOrName) {
      const ch = channelIdOrName
        ? resolveChannelFromServer(currentServer, channelIdOrName)
        : params.channel;
      if (!ch) return null;
      return {
        isPrivate: Boolean(ch.isPrivate),
        locked: Boolean(ch.locked),
        slowmodeSeconds: ch.slowmodeSeconds ?? 0,
        allowedRoleIds: [...(ch.allowedRoleIds || [])],
        allowedUserIds: [...(ch.allowedUserIds || [])],
        deniedRoleIds: [...(ch.deniedRoleIds || [])],
        roleOverwrites: { ...(ch.roleOverwrites || {}) },
        userOverwrites: { ...(ch.userOverwrites || {}) },
      };
    },

    async grantChannelAccess(targets, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };

      const addUserIds = targets.users
        ? await resolveAllowedUserIds(targets.users, false)
        : [];
      const addRoleIds = targets.roles ? resolveRoleIds(srv, targets.roles) : [];
      const nextUsers = Array.from(new Set([...(ch.allowedUserIds || []), ...addUserIds]));
      const nextRoles = Array.from(new Set([...(ch.allowedRoleIds || []), ...addRoleIds]));
      const nextDenied = (ch.deniedRoleIds || []).filter((id) => !addRoleIds.includes(id));

      const nextUserOverwrites = { ...(ch.userOverwrites || {}) };
      const nextRoleOverwrites = { ...(ch.roleOverwrites || {}) };
      const defaultPerms: ChannelPermissionOverwrite = targets.permissions || {
        viewChannel: true,
        sendMessages: true,
        readMessageHistory: true,
      };
      for (const uid of addUserIds) {
        nextUserOverwrites[uid] = { ...(nextUserOverwrites[uid] || {}), ...defaultPerms };
      }
      for (const rid of addRoleIds) {
        nextRoleOverwrites[rid] = { ...(nextRoleOverwrites[rid] || {}), ...defaultPerms };
      }

      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          updatedCh = {
            ...item,
            allowedUserIds: nextUsers,
            allowedRoleIds: nextRoles,
            deniedRoleIds: nextDenied,
            userOverwrites: nextUserOverwrites,
            roleOverwrites: nextRoleOverwrites,
          };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    async revokeChannelAccess(targets, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };

      const remUserIds = new Set<string>();
      if (targets.users) {
        for (const u of targets.users) {
          if (typeof u === 'object' && u.id) remUserIds.add(u.id);
          else if (typeof u === 'string') {
            const found = await resolveMemberTarget(u);
            remUserIds.add(found ? found.id : u.trim());
          }
        }
      }
      const remRoleIds = new Set(targets.roles ? resolveRoleIds(srv, targets.roles) : []);

      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          const nextUserOv = { ...(item.userOverwrites || {}) };
          for (const uid of remUserIds) {
            nextUserOv[uid] = { ...(nextUserOv[uid] || {}), viewChannel: false, sendMessages: false };
          }
          const nextRoleOv = { ...(item.roleOverwrites || {}) };
          for (const rid of remRoleIds) {
            nextRoleOv[rid] = { ...(nextRoleOv[rid] || {}), viewChannel: false, sendMessages: false };
          }
          updatedCh = {
            ...item,
            allowedUserIds: (item.allowedUserIds || []).filter((id) => !remUserIds.has(id)),
            allowedRoleIds: (item.allowedRoleIds || []).filter((id) => !remRoleIds.has(id)),
            deniedRoleIds: Array.from(new Set([...(item.deniedRoleIds || []), ...remRoleIds])),
            userOverwrites: nextUserOv,
            roleOverwrites: nextRoleOv,
          };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    async renameChannel(newName, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };
      const cleanName = newName.trim().slice(0, 40) || ch.name;
      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          updatedCh = { ...item, name: cleanName };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    async setChannelTopic(topic, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };
      let updatedCh: ServerChannelItem | undefined;
      const nextItems = srv.items.map((item) => {
        if (item.type === 'channel' && item.id === ch.id) {
          updatedCh = { ...item, topic: topic.trim().slice(0, 220) };
          return updatedCh;
        }
        return item;
      });
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, channel: updatedCh };
    },

    async deleteChannel(channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: `Channel "${channelIdOrName || ''}" not found.` };
      const nextItems = srv.items.filter((i) => i.id !== ch.id);
      await saveServerItemsMap(srv, nextItems);
      await dbRemove(dbRef(`messages/${srv.id}/${ch.id}`)).catch(() => {});
      return { ok: true };
    },

    async createDivider(label, opts) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const div = createDefaultDividerItem(srv.items.length, { ...opts, label });
      const nextItems = [...srv.items, div];
      await saveServerItemsMap(srv, nextItems);
      return { ok: true, divider: div };
    },

    async setSlowmode(seconds, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };
      const sec = Math.max(0, Math.min(300, Math.round(Number(seconds) || 0)));
      const nextItems = srv.items.map((item) =>
        item.type === 'channel' && item.id === ch.id
          ? { ...item, slowmodeSeconds: sec }
          : item,
      );
      await saveServerItemsMap(srv, nextItems);
      return { ok: true };
    },

    async lockChannel(locked, channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = channelIdOrName
        ? resolveChannelFromServer(srv, channelIdOrName)
        : params.channel;
      if (!ch) return { ok: false, error: 'Channel not found.' };
      const nextItems = srv.items.map((item) =>
        item.type === 'channel' && item.id === ch.id
          ? { ...item, locked: Boolean(locked) }
          : item,
      );
      await saveServerItemsMap(srv, nextItems);
      return { ok: true };
    },

    async awaitMessage(opts) {
      const srv = await refreshServer();
      const ch = opts?.channelIdOrName
        ? resolveChannelFromServer(srv, opts.channelIdOrName)
        : params.channel;
      if (!srv?.id || !ch?.id) return null;
      const startedAt = Date.now();
      const timeoutMs = Math.max(1000, Math.min(120_000, opts?.timeoutMs ?? 30_000));
      return new Promise<ChannelMessage | null>((resolve) => {
        let done = false;
        let unsub: (() => void) | null = null;
        const timer = setTimeout(() => {
          if (done) return;
          done = true;
          unsub?.();
          resolve(null);
        }, timeoutMs);
        unsub = dbOnValue(
          dbQuery(dbRef(`messages/${srv.id}/${ch.id}`), dbLimitToLast(10)),
          (snap) => {
            if (done || !snap.exists()) return;
            const raw = snap.val() as Record<string, Partial<ChannelMessage>>;
            const sorted = Object.entries(raw || {})
              .map(([id, entry]) => ({
                id,
                serverId: entry.serverId || srv.id,
                channelId: entry.channelId || ch.id,
                authorId: entry.authorId || '',
                authorName: entry.authorName,
                authorUsername: entry.authorUsername,
                content: typeof entry.content === 'string' ? entry.content : '',
                createdAt: Number(entry.createdAt) || 0,
              }))
              .filter(
                (m) =>
                  m.authorId &&
                  m.authorId !== bot.id &&
                  m.createdAt >= startedAt &&
                  (!opts?.userId || m.authorId === opts.userId) &&
                  (!opts?.filter || opts.filter(m)),
              )
              .sort((a, b) => b.createdAt - a.createdAt);
            if (sorted[0]) {
              done = true;
              clearTimeout(timer);
              unsub?.();
              resolve(sorted[0]);
            }
          },
        );
      });
    },

    async awaitReaction(opts) {
      const srv = await refreshServer();
      const ch = opts?.channelIdOrName
        ? resolveChannelFromServer(srv, opts.channelIdOrName)
        : params.channel;
      const targetMsgId = opts?.messageId || params.message?.id;
      if (!srv?.id || !ch?.id || !targetMsgId) return null;
      const timeoutMs = Math.max(1000, Math.min(120_000, opts?.timeoutMs ?? 30_000));
      const initialSnap = await dbGet(
        dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}/reactions`),
      ).catch(() => null);
      const initialMap =
        initialSnap?.exists() && typeof initialSnap.val() === 'object'
          ? (initialSnap.val() as Record<string, Record<string, boolean>>)
          : {};
      return new Promise<{ emoji: string; userId: string } | null>((resolve) => {
        let done = false;
        let unsub: (() => void) | null = null;
        const timer = setTimeout(() => {
          if (done) return;
          done = true;
          unsub?.();
          resolve(null);
        }, timeoutMs);
        unsub = dbOnValue(
          dbRef(`messages/${srv.id}/${ch.id}/${targetMsgId}/reactions`),
          (snap) => {
            if (done || !snap.exists()) return;
            const curMap = snap.val() as Record<string, Record<string, boolean>>;
            for (const [emoji, users] of Object.entries(curMap || {})) {
              if (
                opts?.emojis?.length &&
                !opts.emojis.some((c) => doesReactionEmojiMatch(emoji, c, srv))
              ) {
                continue;
              }
              for (const [uid, active] of Object.entries(users || {})) {
                if (!active || uid === bot.id) continue;
                if (opts?.userId && uid !== opts.userId) continue;
                if (initialMap[emoji]?.[uid]) continue;
                done = true;
                clearTimeout(timer);
                unsub?.();
                resolve({ emoji, userId: uid });
                return;
              }
            }
          },
        );
      });
    },

    findChannel: (idOrName) => resolveChannelFromServer(currentServer, idOrName),
    findRole: (idOrName) => resolveRoleFromServer(currentServer, idOrName),
    findMember: (query) => resolveMemberTarget(query),
    async listMembers() {
      const srv = await refreshServer();
      if (!srv) return [];
      const snap = await dbGet(dbRef(`servers/${srv.id}/members`));
      if (!snap.exists()) return [];
      const memberIds = Object.keys(snap.val() as Record<string, unknown>);
      const out: UserProfile[] = [];
      for (const uid of memberIds) {
        const u = await fetchUserProfileFast(uid, userCache);
        if (u) out.push(u);
      }
      return out;
    },
    listRoles: () => currentServer?.roles || [],
    listChannels: () =>
      (currentServer?.items || []).filter(
        (i): i is ServerChannelItem => i.type === 'channel',
      ),
    sleep: (ms: number) =>
      new Promise<void>((resolve) =>
        setTimeout(resolve, Math.max(0, Math.min(30_000, ms))),
      ),
    pick: <T,>(items: T[]): T | undefined => {
      if (!Array.isArray(items) || items.length === 0) return undefined;
      return items[Math.floor(Math.random() * items.length)];
    },
    randomInt(min: number, max: number): number {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return Math.floor(Math.random() * (hi - lo + 1)) + lo;
    },
    log(...args: unknown[]) {
      emitBotLog(bot.id, 'info', ...args);
    },
  };

  return ctxObj;
}

async function runCompiledHandlers(
  botId: string,
  program: CompiledBotProgram,
  event: BotEventName,
  ctx: BotContext,
): Promise<void> {
  const list = program.events.get(event) || [];
  for (const fn of list) {
    try {
      await fn(ctx);
      await dbUpdate(dbRef(`botScripts/${botId}`), {
        lastRunAt: Date.now(),
        lastError: null,
      }).catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      emitBotLog(botId, 'error', `[${event}] ${msg}`);
      await dbUpdate(dbRef(`botScripts/${botId}`), {
        lastError: `[${event}] ${msg}`,
      }).catch(() => {});
      const errHandlers = program.events.get('error') || [];
      for (const eh of errHandlers) {
        try {
          await eh(ctx);
        } catch {
          // Avoid recursive error loops
        }
      }
    }
  }
}

export async function testRunBotCommand(params: {
  bot: UserProfile;
  code: string;
  server: ServerProfile | null;
  channel: ServerChannelItem | null;
  actingUser: UserProfile;
  input: string;
}): Promise<{ ok: boolean; error?: string }> {
  const compiled = compileBotScript(params.code, params.bot);
  if (compiled.compileError) {
    emitBotLog(params.bot.id, 'error', `Compile error: ${compiled.compileError}`);
    return { ok: false, error: compiled.compileError };
  }

  const trimmed = params.input.trim();

  // Support testing interactive UI button/select clicks: btn:<customId> or select:<customId>=<val>
  const btnMatch = /^(?:btn|button):(.+)$/i.exec(trimmed);
  if (btnMatch) {
    const customId = btnMatch[1].trim();
    const ctx = await createBotContext({
      event: 'buttonClick',
      bot: params.bot,
      prefix: compiled.prefix,
      server: params.server,
      channel: params.channel,
      message: null,
      user: params.actingUser,
      customId,
      interactionType: 'button',
    });
    emitBotLog(params.bot.id, 'info', `Testing button click "${customId}"`);
    for (const h of compiled.buttonHandlers) {
      if (matchComponentPattern(h.pattern, customId)) {
        await h.handler(ctx);
      }
    }
    await runCompiledHandlers(params.bot.id, compiled, 'buttonClick', ctx);
    await runCompiledHandlers(params.bot.id, compiled, 'interaction', ctx);
    return { ok: true };
  }

  const selMatch = /^(?:sel|select):([^=]+)=(.+)$/i.exec(trimmed);
  if (selMatch) {
    const customId = selMatch[1].trim();
    const values = selMatch[2].split(',').map((s) => s.trim()).filter(Boolean);
    const ctx = await createBotContext({
      event: 'selectMenu',
      bot: params.bot,
      prefix: compiled.prefix,
      server: params.server,
      channel: params.channel,
      message: null,
      user: params.actingUser,
      customId,
      interactionType: 'select',
      values,
    });
    emitBotLog(params.bot.id, 'info', `Testing select menu "${customId}" = [${values.join(', ')}]`);
    for (const h of compiled.selectHandlers) {
      if (matchComponentPattern(h.pattern, customId)) {
        await h.handler(ctx);
      }
    }
    await runCompiledHandlers(params.bot.id, compiled, 'selectMenu', ctx);
    await runCompiledHandlers(params.bot.id, compiled, 'interaction', ctx);
    return { ok: true };
  }

  const reactionMatch = /^(?:([+-])|(react|unreact)\s+)(.+)$/i.exec(trimmed);
  if (reactionMatch) {
    const isRemove = reactionMatch[1] === '-' || /^unreact$/i.test(reactionMatch[2] || '');
    const emojiArg = resolveReactionEmojiKey(params.server, reactionMatch[3] || '');
    if (emojiArg) {
      const eventName: BotEventName = isRemove ? 'reactionRemove' : 'reactionAdd';
      const syntheticMsg: ChannelMessage = {
        id: `test_${Date.now()}`,
        serverId: params.server?.id || 'test',
        channelId: params.channel?.id || 'test',
        authorId: params.bot.id,
        authorName: params.bot.displayName || params.bot.username,
        authorUsername: params.bot.username,
        content: '[Test reaction message]',
        createdAt: Date.now(),
      };
      const ctx = await createBotContext({
        event: eventName,
        bot: params.bot,
        prefix: compiled.prefix,
        server: params.server,
        channel: params.channel,
        message: syntheticMsg,
        user: params.actingUser,
        emoji: emojiArg,
      });
      emitBotLog(params.bot.id, 'info', `Testing ${eventName} with ${emojiArg}`);
      await runCompiledHandlers(params.bot.id, compiled, eventName, ctx);
      return { ok: true };
    }
  }

  const isSlash = trimmed.startsWith('/');
  const isPrefixed = !isSlash && trimmed.startsWith(compiled.prefix);
  const cmdString = isSlash
    ? trimmed.slice(1)
    : isPrefixed
      ? trimmed.slice(compiled.prefix.length)
      : trimmed;
  const firstSpace = cmdString.search(/\s/);
  const cmdName = normalizeCommandName(
    firstSpace === -1 ? cmdString : cmdString.slice(0, firstSpace),
  );
  const rawArgs = firstSpace === -1 ? '' : cmdString.slice(firstSpace + 1).trim();
  const args = rawArgs ? parseCommandArgs(rawArgs) : [];

  const syntheticMsg: ChannelMessage = {
    id: `test_${Date.now()}`,
    serverId: params.server?.id || 'test',
    channelId: params.channel?.id || 'test',
    authorId: params.actingUser.id,
    authorName: params.actingUser.displayName || params.actingUser.username,
    authorUsername: params.actingUser.username,
    content: trimmed,
    createdAt: Date.now(),
  };

  const reg = compiled.commands.get(cmdName);
  const resolvedOpts = resolveCommandOptionValues({
    rawArgs,
    args,
    declaredOptions: reg?.options,
  });
  const ctx = await createBotContext({
    event: reg ? 'command' : 'message',
    bot: params.bot,
    prefix: compiled.prefix,
    server: params.server,
    channel: params.channel,
    message: syntheticMsg,
    user: params.actingUser,
    command: reg ? reg.name : null,
    args,
    rawArgs,
    options: resolvedOpts,
  });

  if (reg) {
    emitBotLog(params.bot.id, 'info', `Testing command /${reg.name} ${rawArgs}`.trim());
    try {
      await reg.handler(ctx);
      await runCompiledHandlers(params.bot.id, compiled, 'command', ctx);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      emitBotLog(botIdForErr(params.bot.id), 'error', `[/${reg.name}] ${msg}`);
      return { ok: false, error: msg };
    }
  }

  emitBotLog(params.bot.id, 'info', `Testing message "${trimmed}"`);
  await runCompiledHandlers(params.bot.id, compiled, 'message', ctx);
  await runCompiledHandlers(params.bot.id, compiled, 'messageCreate', ctx);
  return { ok: true };
}

function botIdForErr(id: string): string {
  return id;
}

export interface BotRuntimeEngineOptions {
  currentUser: UserProfile;
  servers: ServerProfile[];
  presence: Record<string, PresenceRecord>;
}

export function startBotRuntimeEngine(initialOptions: BotRuntimeEngineOptions): {
  update: (next: BotRuntimeEngineOptions) => void;
  stop: () => void;
} {
  let currentUser = initialOptions.currentUser;
  let servers = initialOptions.servers;
  let presence = initialOptions.presence;

  const engineStartedAt = Date.now();
  const userCache = new Map<string, UserProfile>();
  const botsById = new Map<string, UserProfile>();
  const scriptsByBotId = new Map<string, BotScriptRecord>();
  const reactionRolesByBotId = new Map<string, BotReactionRoleConfig>();
  const compiledByBotId = new Map<string, { signature: string; program: CompiledBotProgram }>();
  const serverMembersByServerId = new Map<string, Set<string>>();

  const channelUnsubs = new Map<string, () => void>();
  const memberUnsubs = new Map<string, () => void>();
  const interactionUnsubs = new Map<string, () => void>();
  const timerIntervals = new Map<string, ReturnType<typeof setInterval>>();
  const readyEmittedForSig = new Set<string>();
  const localClaimedEvents = new Set<string>();

  const prevMessagesByChannel = new Map<string, Map<string, ChannelMessage>>();
  const hydratedChannels = new Set<string>();
  const hydratedMemberServers = new Set<string>();
  const seenInteractionIds = new Set<string>();
  const hydratedInteractionServers = new Set<string>();

  function getCompiled(bot: UserProfile, script: BotScriptRecord): CompiledBotProgram {
    const sig = `${script.updatedAt}:${script.code.length}`;
    const cached = compiledByBotId.get(bot.id);
    if (cached && cached.signature === sig) {
      return cached.program;
    }
    const program = compileBotScript(script.code, bot);
    compiledByBotId.set(bot.id, { signature: sig, program });
    if (program.compileError) {
      emitBotLog(bot.id, 'error', `Compile error: ${program.compileError}`);
    }
    return program;
  }

  async function waitForOwnerPriorityIfNeeded(bot: UserProfile): Promise<void> {
    if (bot.botOwnerId === currentUser.id) return;
    const ownerPresence = bot.botOwnerId ? presence[bot.botOwnerId] : undefined;
    if (ownerPresence?.online) {
      await new Promise<void>((resolve) => setTimeout(resolve, 650));
    }
  }

  async function clearEventLock(botId: string, eventKey: string): Promise<void> {
    const localKey = `${botId}:${eventKey}`;
    localClaimedEvents.delete(localKey);
    const safeEventKey = sanitizeDbKey(eventKey);
    try {
      await dbRemove(dbRef(`botLocks/${botId}/${safeEventKey}`));
    } catch {
      // Ignore cleanup errors
    }
  }

  async function claimEventLock(botId: string, eventKey: string): Promise<boolean> {
    const localKey = `${botId}:${eventKey}`;
    if (localClaimedEvents.has(localKey)) return false;

    const safeEventKey = sanitizeDbKey(eventKey);
    try {
      const res = await dbRunTransaction(dbRef(`botLocks/${botId}/${safeEventKey}`), (cur) => {
        if (cur !== null && cur !== undefined) {
          return undefined; // Already claimed by another tab/client
        }
        return {
          by: currentUser.id,
          at: Date.now(),
        };
      });
      if (res.committed) {
        localClaimedEvents.add(localKey);
        if (localClaimedEvents.size > 400) {
          const first = localClaimedEvents.values().next().value;
          if (first) localClaimedEvents.delete(first);
        }
      }
      return res.committed;
    } catch {
      return false;
    }
  }

  function getActiveBotsForServer(serverId: string): Array<{
    bot: UserProfile;
    script: BotScriptRecord | null;
    program: CompiledBotProgram | null;
    reactionConfig: BotReactionRoleConfig | null;
  }> {
    const srv = servers.find((s) => s.id === serverId) ?? null;
    const memberSet = serverMembersByServerId.get(serverId);
    if (!srv || !memberSet) return [];
    const list: Array<{
      bot: UserProfile;
      script: BotScriptRecord | null;
      program: CompiledBotProgram | null;
      reactionConfig: BotReactionRoleConfig | null;
    }> = [];
    for (const botId of memberSet) {
      const bot = botsById.get(botId);
      if (!bot) continue;
      const ownerId = (bot.botOwnerId || '').trim();
      if (!ownerId) continue;
      const ownerUser = userCache.get(ownerId);
      const ownerMatches = ownerUser
        ? isServerOwner(ownerUser, srv)
        : Boolean(srv.ownerId && srv.ownerId === ownerId);
      if (!ownerMatches) continue;
      const script = scriptsByBotId.get(botId) ?? null;
      const reactionConfig = reactionRolesByBotId.get(botId) ?? null;

      const scriptActive = Boolean(script && script.enabled);
      const reactionConfigActive = Boolean(
        reactionConfig && reactionConfig.enabled && reactionConfig.rules.length > 0,
      );
      if (!scriptActive && !reactionConfigActive) continue;

      let program: CompiledBotProgram | null = null;
      if (scriptActive && script) {
        const compiled = getCompiled(bot, script);
        if (!compiled.compileError) {
          program = compiled;
        }
      }
      if (!program && !reactionConfigActive) continue;
      list.push({ bot, script, program, reactionConfig });
    }
    return list;
  }

  function syncTimersAndReady(): void {
    const activeTimerKeys = new Set<string>();

    for (const srv of servers) {
      const activeBots = getActiveBotsForServer(srv.id);
      const firstCh =
        srv.items.find((i): i is ServerChannelItem => i.type === 'channel') ?? null;

      for (const { bot, script, program } of activeBots) {
        if (bot.botOwnerId !== currentUser.id || !script || !program) continue;

        const readySig = `${bot.id}:${srv.id}:${script.updatedAt}`;
        if (!readyEmittedForSig.has(readySig)) {
          readyEmittedForSig.add(readySig);
          if ((program.events.get('ready')?.length || 0) > 0) {
            void createBotContext({
              event: 'ready',
              bot,
              prefix: program.prefix,
              server: srv,
              channel: firstCh,
              message: null,
              user: null,
              userCache,
            }).then((ctx) => runCompiledHandlers(bot.id, program, 'ready', ctx));
          }
        }

        program.timers.forEach((t, idx) => {
          const timerKey = `${bot.id}:${srv.id}:${script.updatedAt}:${idx}`;
          activeTimerKeys.add(timerKey);
          if (!timerIntervals.has(timerKey)) {
            const id = setInterval(() => {
              const latestSrv = servers.find((s) => s.id === srv.id);
              if (!latestSrv) return;
              const ch =
                latestSrv.items.find((i): i is ServerChannelItem => i.type === 'channel') ??
                null;
              void createBotContext({
                event: 'ready',
                bot,
                prefix: program.prefix,
                server: latestSrv,
                channel: ch,
                message: null,
                user: null,
                userCache,
              }).then(async (ctx) => {
                try {
                  await t.handler(ctx);
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  emitBotLog(bot.id, 'error', `[every] ${msg}`);
                }
              });
            }, t.intervalMs);
            timerIntervals.set(timerKey, id);
          }
        });
      }
    }

    for (const [key, handle] of timerIntervals.entries()) {
      if (!activeTimerKeys.has(key)) {
        clearInterval(handle);
        timerIntervals.delete(key);
      }
    }
  }

  async function handleNewMessage(
    srv: ServerProfile,
    ch: ServerChannelItem,
    msg: ChannelMessage,
  ): Promise<void> {
    if (msg.createdAt > 0 && msg.createdAt < engineStartedAt - 5000) return;

    const activeBots = getActiveBotsForServer(srv.id).filter(
      (entry): entry is { bot: UserProfile; script: BotScriptRecord; program: CompiledBotProgram; reactionConfig: BotReactionRoleConfig | null } =>
        Boolean(entry.script && entry.program),
    );
    if (activeBots.length === 0) return;

    const author = await fetchUserProfileFast(msg.authorId, userCache);

    for (const { bot, program } of activeBots) {
      // Never react to the bot's own messages to avoid infinite loops
      if (msg.authorId === bot.id) continue;

      void (async () => {
        await waitForOwnerPriorityIfNeeded(bot);
        const claimed = await claimEventLock(bot.id, `msg_${srv.id}_${ch.id}_${msg.id}`);
        if (!claimed) return;

        const text = (msg.content || '').trim();
        let matchedCmd: RegisteredCommand | undefined;
        let rawArgs = '';

        if (msg.slashCommand?.commandName && (!msg.slashCommand.botId || msg.slashCommand.botId === bot.id)) {
          matchedCmd = program.commands.get(normalizeCommandName(msg.slashCommand.commandName));
          if (matchedCmd) {
            const firstSpace = text.search(/\s/);
            rawArgs = firstSpace === -1 ? '' : text.slice(firstSpace + 1).trim();
          }
        }

        if (!matchedCmd && (text.startsWith('/') || text.startsWith(program.prefix))) {
          const body = text.startsWith('/')
            ? text.slice(1)
            : text.slice(program.prefix.length);
          const spaceIdx = body.search(/\s/);
          const token = normalizeCommandName(spaceIdx === -1 ? body : body.slice(0, spaceIdx));
          matchedCmd = program.commands.get(token);
          if (matchedCmd) {
            rawArgs = spaceIdx === -1 ? '' : body.slice(spaceIdx + 1).trim();
          }
        }

        const args = rawArgs ? parseCommandArgs(rawArgs) : [];
        const structuredOpts =
          msg.slashCommand &&
          (!msg.slashCommand.botId || msg.slashCommand.botId === bot.id)
            ? msg.slashCommand.options
            : undefined;
        const resolvedOpts = resolveCommandOptionValues({
          rawArgs,
          args,
          declaredOptions: matchedCmd?.options,
          structuredOptions: structuredOpts,
        });

        const ctx = await createBotContext({
          event: matchedCmd ? 'command' : 'message',
          bot,
          prefix: program.prefix,
          server: srv,
          channel: ch,
          message: msg,
          user: author,
          command: matchedCmd ? matchedCmd.name : null,
          args,
          rawArgs,
          options: resolvedOpts,
          userCache,
        });

        if (matchedCmd) {
          try {
            await matchedCmd.handler(ctx);
            await dbUpdate(dbRef(`botScripts/${bot.id}`), {
              lastRunAt: Date.now(),
              lastError: null,
            }).catch(() => {});
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : String(err);
            emitBotLog(bot.id, 'error', `[/${matchedCmd.name}] ${errMsg}`);
            await dbUpdate(dbRef(`botScripts/${bot.id}`), {
              lastError: `[/${matchedCmd.name}] ${errMsg}`,
            }).catch(() => {});
          }
          await runCompiledHandlers(bot.id, program, 'command', ctx);
        }

        await runCompiledHandlers(bot.id, program, 'message', ctx);
        await runCompiledHandlers(bot.id, program, 'messageCreate', ctx);
      })();
    }
  }

  async function handleDeletedMessage(
    srv: ServerProfile,
    ch: ServerChannelItem,
    msg: ChannelMessage,
  ): Promise<void> {
    const activeBots = getActiveBotsForServer(srv.id).filter(
      (entry): entry is { bot: UserProfile; script: BotScriptRecord; program: CompiledBotProgram; reactionConfig: BotReactionRoleConfig | null } =>
        Boolean(entry.program && (entry.program.events.get('messageDelete')?.length || 0) > 0),
    );
    if (activeBots.length === 0) return;

    const author = await fetchUserProfileFast(msg.authorId, userCache);
    for (const { bot, program } of activeBots) {
      if (msg.authorId === bot.id) continue;
      void (async () => {
        await waitForOwnerPriorityIfNeeded(bot);
        const claimed = await claimEventLock(bot.id, `del_${srv.id}_${ch.id}_${msg.id}`);
        if (!claimed) return;

        const ctx = await createBotContext({
          event: 'messageDelete',
          bot,
          prefix: program.prefix,
          server: srv,
          channel: ch,
          message: msg,
          user: author,
          userCache,
        });
        await runCompiledHandlers(bot.id, program, 'messageDelete', ctx);
      })();
    }
  }

  async function applyBuiltInReactionRole(params: {
    bot: UserProfile;
    config: BotReactionRoleConfig;
    server: ServerProfile;
    message: ChannelMessage;
    reactor: UserProfile;
    emoji: string;
    eventName: 'reactionAdd' | 'reactionRemove';
  }): Promise<void> {
    const { bot, config, server, message, reactor, emoji, eventName } = params;
    if (!config.enabled || config.rules.length === 0 || reactor.isBot) return;

    const matchesScope =
      config.mode === 'all' ||
      Boolean(config.panelMessageIds?.[message.id]) ||
      message.authorId === bot.id;
    if (!matchesScope) return;

    const matchingRules = config.rules.filter((rule) =>
      doesReactionEmojiMatch(emoji, rule.emoji, server),
    );
    if (matchingRules.length === 0) return;

    const latestSrv = (await fetchLatestServer(server.id)) || server;
    for (const rule of matchingRules) {
      const targetRole =
        (rule.roleId ? latestSrv.roles.find((r) => r.id === rule.roleId) : null) ||
        resolveRoleFromServer(latestSrv, rule.roleName);
      if (!targetRole) {
        emitBotLog(
          bot.id,
          'warn',
          `Reaction role "${rule.roleName}" not found in ${latestSrv.name}.`,
        );
        continue;
      }
      if (isBotRestrictedStaffRole(targetRole)) {
        emitBotLog(
          bot.id,
          'warn',
          `Blocked reaction role "${targetRole.name}": bots cannot grant or remove staff roles.`,
        );
        continue;
      }
      const res = await applyMemberRoleChange({
        serverId: latestSrv.id,
        targetUserId: reactor.id,
        roleId: targetRole.id,
        action: eventName === 'reactionAdd' ? 'add' : 'remove',
      });
      if (res.ok && res.changed) {
        emitBotLog(
          bot.id,
          'info',
          `${eventName === 'reactionAdd' ? 'Added' : 'Removed'} role "${targetRole.name}" ${eventName === 'reactionAdd' ? 'to' : 'from'} @${reactor.username}`,
        );
      }
    }
  }

  async function handleReactionDiff(
    srv: ServerProfile,
    ch: ServerChannelItem,
    prevMsg: ChannelMessage,
    nextMsg: ChannelMessage,
  ): Promise<void> {
    const activeBots = getActiveBotsForServer(srv.id).filter(({ program, reactionConfig }) => {
      const hasScriptReaction = Boolean(
        program &&
          ((program.events.get('reactionAdd')?.length || 0) > 0 ||
            (program.events.get('reactionRemove')?.length || 0) > 0),
      );
      const hasConfigReaction = Boolean(
        reactionConfig && reactionConfig.enabled && reactionConfig.rules.length > 0,
      );
      return hasScriptReaction || hasConfigReaction;
    });
    if (activeBots.length === 0) return;

    const prevReacts = prevMsg.reactions || {};
    const nextReacts = nextMsg.reactions || {};
    const allEmojis = new Set([...Object.keys(prevReacts), ...Object.keys(nextReacts)]);

    for (const emoji of allEmojis) {
      const prevUsers = prevReacts[emoji] || {};
      const nextUsers = nextReacts[emoji] || {};
      const allUids = new Set([...Object.keys(prevUsers), ...Object.keys(nextUsers)]);

      for (const uid of allUids) {
        const wasOn = Boolean(prevUsers[uid]);
        const isOn = Boolean(nextUsers[uid]);
        if (wasOn === isOn) continue;

        const eventName: 'reactionAdd' | 'reactionRemove' = isOn
          ? 'reactionAdd'
          : 'reactionRemove';
        const reactor = await fetchUserProfileFast(uid, userCache);

        for (const { bot, program, reactionConfig } of activeBots) {
          if (uid === bot.id) continue;
          const wantsScript = Boolean(
            program && (program.events.get(eventName)?.length || 0) > 0,
          );
          const wantsConfig = Boolean(
            reactionConfig && reactionConfig.enabled && reactionConfig.rules.length > 0,
          );
          if (!wantsScript && !wantsConfig) continue;

          void (async () => {
            const eventKey = `react_${eventName === 'reactionAdd' ? 'add' : 'rem'}_${ch.id}_${nextMsg.id}_${emoji}_${uid}`;
            const oppositeKey = `react_${eventName === 'reactionAdd' ? 'rem' : 'add'}_${ch.id}_${nextMsg.id}_${emoji}_${uid}`;

            await waitForOwnerPriorityIfNeeded(bot);
            await clearEventLock(bot.id, oppositeKey);
            const claimed = await claimEventLock(bot.id, eventKey);
            if (!claimed) return;

            if (wantsConfig && reactionConfig && reactor) {
              await applyBuiltInReactionRole({
                bot,
                config: reactionConfig,
                server: srv,
                message: nextMsg,
                reactor,
                emoji,
                eventName,
              });
            }

            if (wantsScript && program) {
              const ctx = await createBotContext({
                event: eventName,
                bot,
                prefix: program.prefix,
                server: srv,
                channel: ch,
                message: nextMsg,
                user: reactor,
                emoji,
                userCache,
              });
              await runCompiledHandlers(bot.id, program, eventName, ctx);
            }
          })();
        }
      }
    }
  }

  function syncServerSubscriptions(): void {
    const activeChannelKeys = new Set<string>();
    const activeServerIds = new Set<string>();

    for (const srv of servers) {
      activeServerIds.add(srv.id);

      // Watch members per server for memberJoin / memberLeave & bot presence
      if (!memberUnsubs.has(srv.id)) {
        const unsub = dbOnValue(dbRef(`servers/${srv.id}/members`), (snap) => {
          const nextIds = new Set<string>(
            snap.exists() ? Object.keys(snap.val() as Record<string, unknown>) : [],
          );
          const prevIds = serverMembersByServerId.get(srv.id) || new Set<string>();
          const wasHydrated = hydratedMemberServers.has(srv.id);
          serverMembersByServerId.set(srv.id, nextIds);

          if (!wasHydrated) {
            hydratedMemberServers.add(srv.id);
            syncTimersAndReady();
            return;
          }

          const latestSrv = servers.find((s) => s.id === srv.id) || srv;
          const activeBots = getActiveBotsForServer(srv.id);
          const firstCh =
            latestSrv.items.find((i): i is ServerChannelItem => i.type === 'channel') ?? null;

          // Diff joins
          for (const uid of nextIds) {
            if (!prevIds.has(uid)) {
              for (const { bot, program } of activeBots) {
                if (uid === bot.id || !program) continue;
                if ((program.events.get('memberJoin')?.length || 0) === 0) continue;
                void (async () => {
                  await waitForOwnerPriorityIfNeeded(bot);
                  const claimed = await claimEventLock(bot.id, `join_${srv.id}_${uid}`);
                  if (!claimed) return;
                  const member = await fetchUserProfileFast(uid, userCache);
                  const ctx = await createBotContext({
                    event: 'memberJoin',
                    bot,
                    prefix: program.prefix,
                    server: latestSrv,
                    channel: firstCh,
                    message: null,
                    user: member,
                    userCache,
                  });
                  await runCompiledHandlers(bot.id, program, 'memberJoin', ctx);
                })();
              }
            }
          }

          // Diff leaves
          for (const uid of prevIds) {
            if (!nextIds.has(uid)) {
              for (const { bot, program } of activeBots) {
                if (uid === bot.id || !program) continue;
                if ((program.events.get('memberLeave')?.length || 0) === 0) continue;
                void (async () => {
                  await waitForOwnerPriorityIfNeeded(bot);
                  const claimed = await claimEventLock(bot.id, `leave_${srv.id}_${uid}`);
                  if (!claimed) return;
                  const member = await fetchUserProfileFast(uid, userCache);
                  const ctx = await createBotContext({
                    event: 'memberLeave',
                    bot,
                    prefix: program.prefix,
                    server: latestSrv,
                    channel: firstCh,
                    message: null,
                    user: member,
                    userCache,
                  });
                  await runCompiledHandlers(bot.id, program, 'memberLeave', ctx);
                })();
              }
            }
          }

          syncTimersAndReady();
        });
        memberUnsubs.set(srv.id, unsub);
      }

      // Watch interactive component clicks (buttons & select menus)
      if (!interactionUnsubs.has(srv.id)) {
        const intQuery = dbQuery(dbRef(`botInteractions/${srv.id}`), dbLimitToLast(60));
        const unsubInt = dbOnValue(intQuery, (snap) => {
          const raw = snap.exists()
            ? (snap.val() as Record<
                string,
                {
                  id?: string;
                  type?: 'button' | 'select';
                  botId?: string;
                  serverId?: string;
                  channelId?: string;
                  messageId?: string;
                  userId?: string;
                  customId?: string;
                  values?: string[];
                  createdAt?: number;
                }
              >)
            : {};
          const wasHydrated = hydratedInteractionServers.has(srv.id);
          if (!wasHydrated) {
            hydratedInteractionServers.add(srv.id);
            for (const key of Object.keys(raw || {})) {
              seenInteractionIds.add(`${srv.id}:${key}`);
            }
            return;
          }

          for (const [key, rec] of Object.entries(raw || {})) {
            if (!rec || !rec.customId || !rec.userId) continue;
            const seenKey = `${srv.id}:${key}`;
            if (seenInteractionIds.has(seenKey)) continue;
            seenInteractionIds.add(seenKey);
            if (seenInteractionIds.size > 500) {
              const first = seenInteractionIds.values().next().value;
              if (first) seenInteractionIds.delete(first);
            }
            if ((rec.createdAt || 0) > 0 && (rec.createdAt || 0) < engineStartedAt - 5000) {
              continue;
            }

            const latestSrv = servers.find((s) => s.id === srv.id) || srv;
            const activeBots = getActiveBotsForServer(srv.id).filter(
              (entry): entry is { bot: UserProfile; script: BotScriptRecord; program: CompiledBotProgram; reactionConfig: BotReactionRoleConfig | null } =>
                Boolean(entry.program) && (!rec.botId || entry.bot.id === rec.botId),
            );
            if (activeBots.length === 0) continue;

            for (const { bot, program } of activeBots) {
              const hasBtn =
                rec.type === 'button' &&
                (program.buttonHandlers.some((h) => matchComponentPattern(h.pattern, rec.customId!)) ||
                  (program.events.get('buttonClick')?.length || 0) > 0 ||
                  (program.events.get('interaction')?.length || 0) > 0);
              const hasSel =
                rec.type === 'select' &&
                (program.selectHandlers.some((h) => matchComponentPattern(h.pattern, rec.customId!)) ||
                  (program.events.get('selectMenu')?.length || 0) > 0 ||
                  (program.events.get('interaction')?.length || 0) > 0);
              if (!hasBtn && !hasSel) continue;

              void (async () => {
                await waitForOwnerPriorityIfNeeded(bot);
                const claimed = await claimEventLock(bot.id, `int_${srv.id}_${key}`);
                if (!claimed) return;

                const actor = await fetchUserProfileFast(rec.userId!, userCache);
                const ch =
                  (rec.channelId ? resolveChannelFromServer(latestSrv, rec.channelId) : null) ||
                  null;
                let targetMsg: ChannelMessage | null = null;
                if (rec.channelId && rec.messageId) {
                  const mSnap = await dbGet(
                    dbRef(`messages/${srv.id}/${rec.channelId}/${rec.messageId}`),
                  ).catch(() => null);
                  if (mSnap?.exists()) {
                    const entry = mSnap.val() as Partial<ChannelMessage>;
                    targetMsg = {
                      id: rec.messageId,
                      serverId: srv.id,
                      channelId: rec.channelId,
                      authorId: entry.authorId || bot.id,
                      authorName: entry.authorName,
                      authorUsername: entry.authorUsername,
                      content: typeof entry.content === 'string' ? entry.content : '',
                      createdAt: Number(entry.createdAt) || 0,
                      embeds: entry.embeds,
                      components: entry.components,
                      attachments: entry.attachments,
                      reactions: entry.reactions,
                    };
                  }
                }

                const eventName: BotEventName =
                  rec.type === 'select' ? 'selectMenu' : 'buttonClick';
                const ctx = await createBotContext({
                  event: eventName,
                  bot,
                  prefix: program.prefix,
                  server: latestSrv,
                  channel: ch,
                  message: targetMsg,
                  user: actor,
                  customId: rec.customId!,
                  interactionType: rec.type || 'button',
                  values: Array.isArray(rec.values) ? rec.values : [],
                  userCache,
                });

                const list =
                  rec.type === 'select' ? program.selectHandlers : program.buttonHandlers;
                for (const h of list) {
                  if (!matchComponentPattern(h.pattern, rec.customId!)) continue;
                  try {
                    await h.handler(ctx);
                  } catch (err) {
                    const errMsg = err instanceof Error ? err.message : String(err);
                    emitBotLog(bot.id, 'error', `[${eventName}:${rec.customId}] ${errMsg}`);
                  }
                }
                await runCompiledHandlers(bot.id, program, eventName, ctx);
                await runCompiledHandlers(bot.id, program, 'interaction', ctx);
              })();
            }
          }
        });
        interactionUnsubs.set(srv.id, unsubInt);
      }

      // Watch text/announcement/media channels for live messages, deletions, and reaction diffs
      for (const item of srv.items) {
        if (item.type !== 'channel' || item.kind === 'voice') continue;
        const chKey = `${srv.id}/${item.id}`;
        activeChannelKeys.add(chKey);

        if (!channelUnsubs.has(chKey)) {
          const msgQuery = dbQuery(
            dbRef(`messages/${srv.id}/${item.id}`),
            dbLimitToLast(200),
          );
          const unsub = dbOnValue(msgQuery, (snap) => {
            const raw = snap.exists()
              ? (snap.val() as Record<string, Partial<ChannelMessage>>)
              : {};
            const nextMap = new Map<string, ChannelMessage>();
            for (const [id, entry] of Object.entries(raw)) {
              if (!entry || !entry.authorId) continue;
              nextMap.set(id, {
                id,
                serverId: entry.serverId || srv.id,
                channelId: entry.channelId || item.id,
                authorId: entry.authorId,
                authorName: entry.authorName,
                authorUsername: entry.authorUsername,
                content: typeof entry.content === 'string' ? entry.content : '',
                createdAt: Number(entry.createdAt) || 0,
                editedAt: entry.editedAt ? Number(entry.editedAt) : null,
                pinned: Boolean(entry.pinned),
                reactions: entry.reactions,
                mentions: entry.mentions,
                attachments: entry.attachments,
                poll: entry.poll,
                replyTo: entry.replyTo,
                embeds: entry.embeds,
                components: entry.components,
                slashCommand: entry.slashCommand,
              });
            }

            const prevMap = prevMessagesByChannel.get(chKey) || new Map<string, ChannelMessage>();
            const wasHydrated = hydratedChannels.has(chKey);
            prevMessagesByChannel.set(chKey, nextMap);

            if (!wasHydrated) {
              hydratedChannels.add(chKey);
              return;
            }

            const latestSrv = servers.find((s) => s.id === srv.id) || srv;
            const latestCh =
              latestSrv.items.find(
                (i): i is ServerChannelItem => i.type === 'channel' && i.id === item.id,
              ) || item;

            for (const [id, msg] of nextMap.entries()) {
              const prevMsg = prevMap.get(id);
              if (!prevMsg) {
                void handleNewMessage(latestSrv, latestCh, msg);
              } else {
                void handleReactionDiff(latestSrv, latestCh, prevMsg, msg);
              }
            }

            for (const [id, prevMsg] of prevMap.entries()) {
              if (!nextMap.has(id)) {
                void handleDeletedMessage(latestSrv, latestCh, prevMsg);
              }
            }
          });
          channelUnsubs.set(chKey, unsub);
        }
      }
    }

    for (const [key, unsub] of channelUnsubs.entries()) {
      if (!activeChannelKeys.has(key)) {
        unsub();
        channelUnsubs.delete(key);
        prevMessagesByChannel.delete(key);
        hydratedChannels.delete(key);
      }
    }
    for (const [srvId, unsub] of memberUnsubs.entries()) {
      if (!activeServerIds.has(srvId)) {
        unsub();
        memberUnsubs.delete(srvId);
        serverMembersByServerId.delete(srvId);
        hydratedMemberServers.delete(srvId);
      }
    }
    for (const [srvId, unsub] of interactionUnsubs.entries()) {
      if (!activeServerIds.has(srvId)) {
        unsub();
        interactionUnsubs.delete(srvId);
        hydratedInteractionServers.delete(srvId);
      }
    }

    syncTimersAndReady();
  }

  // Sweep expired temporary channels every 10s
  const tempCleanupInterval = setInterval(() => {
    for (const srv of servers) {
      const expiredChannels = srv.items.filter(
        (it): it is ServerChannelItem => it.type === 'channel' && isTempChannelExpired(it),
      );
      if (expiredChannels.length === 0) continue;
      const canSweep =
        srv.ownerId === currentUser.id ||
        getActiveBotsForServer(srv.id).some((b) => b.bot.botOwnerId === currentUser.id);
      if (!canSweep) continue;

      void (async () => {
        const fresh = await fetchLatestServer(srv.id);
        if (!fresh) return;
        const stillExpired = fresh.items.filter(
          (it): it is ServerChannelItem => it.type === 'channel' && isTempChannelExpired(it),
        );
        if (stillExpired.length === 0) return;
        const expiredIds = new Set(stillExpired.map((c) => c.id));
        const remaining = fresh.items
          .filter((i) => !expiredIds.has(i.id))
          .map((i, idx) => ({ ...i, order: idx }));
        const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
        for (const item of remaining) indexed[item.id] = item;
        await dbUpdate(dbRef(`servers/${srv.id}`), {
          items: Object.keys(indexed).length > 0 ? indexed : null,
          updatedAt: Date.now(),
        }).catch(() => {});
        for (const ch of stillExpired) {
          await dbRemove(dbRef(`messages/${srv.id}/${ch.id}`)).catch(() => {});
        }
      })();
    }
  }, 10_000);

  const unsubUsers = dbOnValue(dbRef('users'), (snap) => {
    botsById.clear();
    if (snap.exists()) {
      const rawMap = snap.val() as Record<string, Partial<UserProfile> | undefined>;
      for (const [id, raw] of Object.entries(rawMap || {})) {
        if (!raw) continue;
        const normalized = normalizeUserProfile({ ...raw, id });
        userCache.set(id, normalized);
        if (normalized.isBot) {
          botsById.set(id, normalized);
        }
      }
    }
    syncTimersAndReady();
  });

  const unsubScripts = dbOnValue(dbRef('botScripts'), (snap) => {
    scriptsByBotId.clear();
    if (snap.exists()) {
      const rawMap = snap.val() as Record<string, Partial<BotScriptRecord> | undefined>;
      for (const [botId, raw] of Object.entries(rawMap || {})) {
        if (!raw) continue;
        scriptsByBotId.set(botId, {
          botId: raw.botId || botId,
          ownerId: raw.ownerId || '',
          enabled: raw.enabled !== false,
          prefix: raw.prefix || '!',
          code: typeof raw.code === 'string' ? raw.code : DEFAULT_BOT_CODE,
          commands: Array.isArray(raw.commands) ? raw.commands : [],
          events: Array.isArray(raw.events) ? raw.events : [],
          updatedAt: Number(raw.updatedAt) || Date.now(),
          lastRunAt: raw.lastRunAt ? Number(raw.lastRunAt) : undefined,
          lastError: raw.lastError ?? null,
        });
      }
    }
    syncTimersAndReady();
  });

  const unsubReactionRoles = dbOnValue(dbRef('botReactionRoles'), (snap) => {
    reactionRolesByBotId.clear();
    if (snap.exists()) {
      const rawMap = snap.val() as Record<string, Partial<BotReactionRoleConfig> | undefined>;
      for (const [botId, raw] of Object.entries(rawMap || {})) {
        if (!raw) continue;
        reactionRolesByBotId.set(botId, normalizeReactionRoleConfig(botId, raw));
      }
    }
    syncTimersAndReady();
  });

  syncServerSubscriptions();

  return {
    update(next: BotRuntimeEngineOptions) {
      currentUser = next.currentUser;
      servers = next.servers;
      presence = next.presence;
      syncServerSubscriptions();
    },
    stop() {
      clearInterval(tempCleanupInterval);
      unsubUsers();
      unsubScripts();
      unsubReactionRoles();
      for (const unsub of channelUnsubs.values()) unsub();
      for (const unsub of memberUnsubs.values()) unsub();
      for (const unsub of interactionUnsubs.values()) unsub();
      for (const timer of timerIntervals.values()) clearInterval(timer);
      channelUnsubs.clear();
      memberUnsubs.clear();
      interactionUnsubs.clear();
      timerIntervals.clear();
    },
  };
}
