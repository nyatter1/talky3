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
  isTalkyHqName,
  normalizeServerProfile,
  type PresenceRecord,
  type ServerProfile,
} from './servers';
import {
  checkIsOwner,
  createDefaultRole,
  type ServerRole,
} from './roles';
import { type ServerChannelItem, type ServerDividerItem } from './serverStyles';
import {
  sendChannelMessage,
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
import { searchGifs } from './mediaSearch';
import {
  buildCustomReactionKey,
  getCustomEmojiByShortcode,
  parseCustomReactionKey,
} from './emojis';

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
  | 'error';

export interface BotMessageSendOptions {
  content?: string;
  reply?: boolean;
  replyTo?: MessageReplyRef | string | null;
  attachments?: MessageAttachment[];
  mentions?: MessageMentions;
  poll?: MessagePoll;
  pin?: boolean;
}

export interface BotContextDb {
  get: <T = unknown>(key: string, defaultValue?: T) => Promise<T>;
  set: (key: string, value: unknown) => Promise<void>;
  incr: (key: string, delta?: number) => Promise<number>;
  delete: (key: string) => Promise<void>;
  all: () => Promise<Record<string, unknown>>;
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
  mentions: {
    everyone: boolean;
    userIds: string[];
    users: UserProfile[];
    firstUser: UserProfile | null;
  };
  isBot: boolean;
  isOwner: boolean;
  db: BotContextDb;
  reply: (textOrOpts: string | BotMessageSendOptions) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  send: (textOrOpts: string | BotMessageSendOptions) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendTo: (
    channelIdOrName: string,
    textOrOpts: string | BotMessageSendOptions,
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendPoll: (
    question: string,
    options: Array<string | { text: string; emoji?: string }>,
    opts?: { allowMultiple?: boolean; durationHours?: number; content?: string; pin?: boolean; channel?: string },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  sendGif: (
    query?: string,
    caption?: string,
    opts?: { channel?: string; reply?: boolean },
  ) => Promise<{ ok: boolean; messageId?: string; gifUrl?: string; error?: string }>;
  sendImage: (
    imageUrl: string,
    caption?: string,
    opts?: { channel?: string; reply?: boolean },
  ) => Promise<{ ok: boolean; messageId?: string; error?: string }>;
  edit: (newContent: string, messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  delete: (messageId?: string, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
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
  createRole: (input: Partial<ServerRole> & { name: string; color?: string }) => Promise<{ ok: boolean; role?: ServerRole; error?: string }>;
  kick: (targetUser?: string | UserProfile) => Promise<{ ok: boolean; error?: string }>;
  timeout: (seconds: number, targetUser?: string | UserProfile) => Promise<{ ok: boolean; error?: string }>;
  createChannel: (
    nameOrOpts: string | (Partial<ServerChannelItem> & { name: string }),
  ) => Promise<{ ok: boolean; channel?: ServerChannelItem; error?: string }>;
  deleteChannel: (channelIdOrName: string) => Promise<{ ok: boolean; error?: string }>;
  createDivider: (
    label: string,
    opts?: Partial<ServerDividerItem>,
  ) => Promise<{ ok: boolean; divider?: ServerDividerItem; error?: string }>;
  setSlowmode: (seconds: number, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
  lockChannel: (locked: boolean, channelIdOrName?: string) => Promise<{ ok: boolean; error?: string }>;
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
  handler: CommandHandlerFn;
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
    id: 'starter',
    name: 'All-in-One Starter Bot',
    badge: 'Popular',
    description: 'Slash & prefix commands: /ping, /help, /roll, /8ball, /gif, /poll, /userinfo.',
    code: `// Talky Bot JavaScript Runtime
// Supports both /command and !command out of the box!
bot.prefix('!');

bot.on('ready', (ctx) => {
  ctx.log('Bot is online and ready in ' + (ctx.server?.name || 'Talky'));
});

bot.command('ping', { description: 'Check bot latency' }, async (ctx) => {
  const latency = ctx.randomInt(12, 38);
  await ctx.reply(\`Pong! Latency is \${latency}ms\`);
});

bot.command('help', { description: 'Show all available commands' }, async (ctx) => {
  const lines = [
    '**Available Commands**',
    '• \`/ping\` — Check latency',
    '• \`/roll [sides]\` — Roll a dice (default 6)',
    '• \`/8ball <question>\` — Ask the magic 8-ball',
    '• \`/gif [search]\` — Send a real KLIPY GIF',
    '• \`/poll Question | Option A | Option B\` — Create a live poll',
    '• \`/userinfo [@user]\` — Inspect member info & roles',
  ];
  await ctx.reply(lines.join('\\n'));
});

bot.command('roll', { description: 'Roll a dice (e.g. /roll 20)', usage: '/roll 20' }, async (ctx) => {
  const sides = Math.max(2, Math.min(1000, parseInt(ctx.args[0] || '6', 10) || 6));
  const result = ctx.randomInt(1, sides);
  await ctx.reply(\`🎲 Rolled **\${result}** (1–\${sides})\`);
});

bot.command('8ball', { description: 'Ask the magic 8-ball a question', usage: '/8ball Will it rain?' }, async (ctx) => {
  if (!ctx.rawArgs) {
    return ctx.reply('Ask a question first! Example: \`/8ball Am I lucky today?\`');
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
  await ctx.reply(\`🎱 **\${answer}**\`);
});

bot.command('gif', { description: 'Search & post a real KLIPY GIF', usage: '/gif hype' }, async (ctx) => {
  await ctx.sendGif(ctx.rawArgs || 'excited', undefined, { reply: true });
});

bot.command('poll', { description: 'Create a quick poll', usage: '/poll Best food? | Pizza | Tacos | Sushi' }, async (ctx) => {
  const parts = ctx.rawArgs.split('|').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) {
    return ctx.reply('Usage: \`/poll Question | Option 1 | Option 2\`');
  }
  const [question, ...options] = parts;
  await ctx.sendPoll(question, options.slice(0, 6));
});

bot.command('userinfo', { description: 'Inspect your profile or @mentioned user' }, async (ctx) => {
  const target = ctx.mentions.firstUser || ctx.user;
  if (!target) return;
  const roles = await ctx.getMemberRoles(target);
  const roleNames = roles.length ? roles.map((r) => r.name).join(', ') : 'None';
  await ctx.reply(
    \`👤 **\${target.displayName}** (@\${target.username})\\n• Roles: \${roleNames}\\n• Bot: \${target.isBot ? 'Yes' : 'No'}\`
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

function createBotDbAccessor(botId: string, scopeId: string): BotContextDb {
  const safeScope = sanitizeDbKey(scopeId || 'global') || 'global';
  const basePath = `botStorage/${botId}/${safeScope}`;

  return {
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
    async all(): Promise<Record<string, unknown>> {
      const snap = await dbGet(dbRef(basePath));
      if (!snap.exists()) return {};
      const val = snap.val();
      return val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
    },
  };
}

export function compileBotScript(
  code: string,
  botProfile?: Partial<UserProfile>,
): CompiledBotProgram {
  let prefix = '!';
  const commands = new Map<string, RegisteredCommand>();
  const commandList: BotCommandMeta[] = [];
  const events = new Map<BotEventName, EventHandlerFn[]>();
  const timers: RegisteredTimer[] = [];

  const botId = botProfile?.id || 'bot_preview';

  const registerCommand = (
    nameOrNames: string | string[],
    optsOrHandler:
      | CommandHandlerFn
      | { description?: string; usage?: string; aliases?: string[] },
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

    const entry: RegisteredCommand = {
      name: primary,
      description: (opts.description || '').trim().slice(0, 140),
      ...(opts.usage ? { usage: opts.usage.trim().slice(0, 120) } : {}),
      aliases,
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
    };
    if (existingIdx >= 0) {
      commandList[existingIdx] = meta;
    } else {
      commandList.push(meta);
    }
  };

  const botApi = {
    user: botProfile || null,
    prefix(nextPrefix: string) {
      if (typeof nextPrefix === 'string' && nextPrefix.trim()) {
        prefix = nextPrefix.trim().slice(0, 3);
      }
    },
    command: registerCommand,
    cmd: registerCommand,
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
  if (existing || !params.createIfMissing) {
    return { role: existing, server: srv };
  }

  const cleanName = params.roleIdOrName.trim().replace(/^@/, '').slice(0, 32) || 'New Role';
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
      const ensured = await ensureRoleInServer({
        server: workingServer,
        roleIdOrName: rule.roleId || rule.roleName,
        createIfMissing: true,
      });
      workingServer = ensured.server;
      const role = ensured.role;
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
  userCache?: Map<string, UserProfile>;
}): Promise<BotContext> {
  const { bot, event, prefix } = params;
  const userCache = params.userCache || new Map<string, UserProfile>();
  if (params.user) userCache.set(params.user.id, params.user);
  userCache.set(bot.id, bot);

  let currentServer = params.server;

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
    mentions: {
      everyone: Boolean(params.message?.mentions?.everyone),
      userIds: mentionUsers.map((u) => u.id),
      users: mentionUsers,
      firstUser: mentionUsers[0] ?? null,
    },
    isBot: Boolean(params.user?.isBot),
    isOwner: Boolean(params.user && currentServer && checkIsOwner(params.user, currentServer)),
    db: createBotDbAccessor(bot.id, currentServer?.id || 'global'),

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

    async sendGif(query, caption, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found to send GIF.' };
      }
      try {
        const cleanQ = (query || '').trim();
        const results = await searchGifs(cleanQ, 12);
        if (results.length === 0) {
          return { ok: false, error: `No KLIPY results found for "${cleanQ}".` };
        }
        const chosen = results[Math.floor(Math.random() * Math.min(results.length, 6))];
        const res = await sendToChannelInternal(
          srv.id,
          targetCh.id,
          {
            content: caption || '',
            reply: opts?.reply ?? false,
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
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Failed to fetch GIF.' };
      }
    },

    async sendImage(imageUrl, caption, opts) {
      const srv = await refreshServer();
      const targetCh = opts?.channel
        ? resolveChannelFromServer(srv, opts.channel)
        : params.channel;
      if (!srv?.id || !targetCh?.id) {
        return { ok: false, error: 'No channel found.' };
      }
      return sendToChannelInternal(
        srv.id,
        targetCh.id,
        {
          content: caption || '',
          reply: opts?.reply ?? false,
          attachments: [
            {
              id: `img_${Date.now()}`,
              kind: 'image',
              url: imageUrl,
              fileName: 'bot-image.png',
              mimeType: 'image/png',
              size: 0,
            },
          ],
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
        const newRole = createDefaultRole(Object.keys(map).length, {
          ...input,
          id: input.id || `role_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          ...(input.color ? { colorStart: input.color, colorEnd: input.color } : {}),
          name: cleanName,
          position: Object.keys(map).length,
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

    async createChannel(nameOrOpts) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const opts = typeof nameOrOpts === 'string' ? { name: nameOrOpts } : nameOrOpts;
      const ch = createDefaultChannelItem(srv.items.length, opts);
      const nextItems = [...srv.items, ch];
      const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
      for (const item of nextItems) indexed[item.id] = item;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        items: indexed,
        updatedAt: Date.now(),
      });
      currentServer = { ...srv, items: nextItems };
      return { ok: true, channel: ch };
    },

    async deleteChannel(channelIdOrName) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const ch = resolveChannelFromServer(srv, channelIdOrName);
      if (!ch) return { ok: false, error: `Channel "${channelIdOrName}" not found.` };
      const nextItems = srv.items
        .filter((i) => i.id !== ch.id)
        .map((i, idx) => ({ ...i, order: idx }));
      const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
      for (const item of nextItems) indexed[item.id] = item;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        items: Object.keys(indexed).length > 0 ? indexed : null,
        updatedAt: Date.now(),
      });
      currentServer = { ...srv, items: nextItems };
      return { ok: true };
    },

    async createDivider(label, opts) {
      const srv = await refreshServer();
      if (!srv) return { ok: false, error: 'Server not found.' };
      const div = createDefaultDividerItem(srv.items.length, { ...opts, label });
      const nextItems = [...srv.items, div];
      const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
      for (const item of nextItems) indexed[item.id] = item;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        items: indexed,
        updatedAt: Date.now(),
      });
      currentServer = { ...srv, items: nextItems };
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
      const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
      for (const item of nextItems) indexed[item.id] = item;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        items: indexed,
        updatedAt: Date.now(),
      });
      currentServer = { ...srv, items: nextItems };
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
      const indexed: Record<string, ServerChannelItem | ServerDividerItem> = {};
      for (const item of nextItems) indexed[item.id] = item;
      await dbUpdate(dbRef(`servers/${srv.id}`), {
        items: indexed,
        updatedAt: Date.now(),
      });
      currentServer = { ...srv, items: nextItems };
      return { ok: true };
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
  });

  if (reg) {
    emitBotLog(params.bot.id, 'info', `Testing command /${reg.name} ${rawArgs}`.trim());
    try {
      await reg.handler(ctx);
      await runCompiledHandlers(params.bot.id, compiled, 'command', ctx);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      emitBotLog(params.bot.id, 'error', `[/${reg.name}] ${msg}`);
      return { ok: false, error: msg };
    }
  }

  emitBotLog(params.bot.id, 'info', `Testing message "${trimmed}"`);
  await runCompiledHandlers(params.bot.id, compiled, 'message', ctx);
  await runCompiledHandlers(params.bot.id, compiled, 'messageCreate', ctx);
  return { ok: true };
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
  const timerIntervals = new Map<string, ReturnType<typeof setInterval>>();
  const readyEmittedForSig = new Set<string>();
  const localClaimedEvents = new Set<string>();

  const prevMessagesByChannel = new Map<string, Map<string, ChannelMessage>>();
  const hydratedChannels = new Set<string>();
  const hydratedMemberServers = new Set<string>();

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
    const memberSet = serverMembersByServerId.get(serverId);
    if (!memberSet) return [];
    const list: Array<{
      bot: UserProfile;
      script: BotScriptRecord | null;
      program: CompiledBotProgram | null;
      reactionConfig: BotReactionRoleConfig | null;
    }> = [];
    for (const botId of memberSet) {
      const bot = botsById.get(botId);
      if (!bot) continue;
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

        if (text.startsWith('/') || text.startsWith(program.prefix)) {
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

    syncTimersAndReady();
  }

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
      unsubUsers();
      unsubScripts();
      unsubReactionRoles();
      for (const unsub of channelUnsubs.values()) unsub();
      for (const unsub of memberUnsubs.values()) unsub();
      for (const timer of timerIntervals.values()) clearInterval(timer);
      channelUnsubs.clear();
      memberUnsubs.clear();
      timerIntervals.clear();
    },
  };
}
