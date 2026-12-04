import type { UserProfile } from './storage';
import type { ChannelMessage, MessageMentions } from './messages';
import type { ServerChannelItem } from './serverStyles';
import type { ServerCustomEmoji } from './emojis';

export type MentionCandidate =
  | {
      kind: 'special';
      id: 'everyone' | 'here';
      handle: 'everyone' | 'here';
      label: '@everyone' | '@here';
      description: string;
    }
  | {
      kind: 'user';
      id: string;
      handle: string;
      label: string;
      user: UserProfile;
    };

export interface ActiveMentionQuery {
  query: string;
  startIndex: number;
  endIndex: number;
}

export function extractActiveMentionQuery(
  text: string,
  cursorPos: number,
): ActiveMentionQuery | null {
  const clamped = Math.max(0, Math.min(text.length, cursorPos));
  const before = text.slice(0, clamped);
  const match = before.match(/(?:^|[\s(])@([a-zA-Z0-9_.-]{0,32})$/);
  if (!match) return null;

  const query = match[1];
  const triggerLen = 1 + query.length;
  return {
    query,
    startIndex: clamped - triggerLen,
    endIndex: clamped,
  };
}

export function extractActiveChannelMentionQuery(
  text: string,
  cursorPos: number,
): ActiveMentionQuery | null {
  const clamped = Math.max(0, Math.min(text.length, cursorPos));
  const before = text.slice(0, clamped);
  const match = before.match(/(?:^|[\s(])#([a-zA-Z0-9_-]{0,48})$/);
  if (!match) return null;

  const query = match[1];
  const triggerLen = 1 + query.length;
  return {
    query,
    startIndex: clamped - triggerLen,
    endIndex: clamped,
  };
}

export function searchChannelMentionCandidates(
  query: string,
  channels: ServerChannelItem[],
  limit = 10,
): ServerChannelItem[] {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return channels.slice(0, limit);

  const exact: ServerChannelItem[] = [];
  const prefix: ServerChannelItem[] = [];
  const contains: ServerChannelItem[] = [];

  for (const ch of channels) {
    const name = String(ch?.name ?? '').toLowerCase();
    if (name === q) exact.push(ch);
    else if (name.startsWith(q)) prefix.push(ch);
    else if (name.includes(q)) contains.push(ch);
  }

  return [...exact, ...prefix, ...contains].slice(0, limit);
}

export function searchMentionCandidates(
  query: string,
  members: UserProfile[],
  currentUserId: string,
  limit = 10,
  allowEveryone = true,
): MentionCandidate[] {
  const q = String(query ?? '').trim().toLowerCase();
  const specials: MentionCandidate[] = allowEveryone
    ? [
        {
          kind: 'special',
          id: 'everyone',
          handle: 'everyone',
          label: '@everyone',
          description: 'Notify all members in this channel',
        },
        {
          kind: 'special',
          id: 'here',
          handle: 'here',
          label: '@here',
          description: 'Notify active members in this channel',
        },
      ]
    : [];

  const matchedSpecials = q
    ? specials.filter((s) => s.handle.startsWith(q) || s.handle.includes(q))
    : specials;

  const deduped = new Map<string, UserProfile>();
  for (const m of members) {
    if (m?.id) deduped.set(m.id, m);
  }

  const exact: UserProfile[] = [];
  const prefix: UserProfile[] = [];
  const contains: UserProfile[] = [];

  for (const m of deduped.values()) {
    const uname = String(m?.username ?? '').toLowerCase();
    const dname = String(m?.displayName ?? '').toLowerCase();
    if (!q) {
      if (m.id !== currentUserId) {
        prefix.push(m);
      } else {
        contains.push(m);
      }
      continue;
    }
    if (uname === q || dname === q) {
      exact.push(m);
    } else if (uname.startsWith(q) || dname.startsWith(q)) {
      prefix.push(m);
    } else if (uname.includes(q) || dname.includes(q)) {
      contains.push(m);
    }
  }

  const userCandidates: MentionCandidate[] = [...exact, ...prefix, ...contains].map(
    (u) => {
      const uname = String(u.username ?? '');
      const dname = String(u.displayName ?? '');
      return {
        kind: 'user',
        id: u.id,
        handle: uname,
        label: dname || uname,
        user: u,
      };
    },
  );

  return [...matchedSpecials, ...userCandidates].slice(0, limit);
}

const MENTION_TOKEN_REGEX = /(^|[\s(])@([a-zA-Z0-9_.-]{1,32})(?=$|[\s.,!?;:)])/g;

export function extractMessageMentions(
  content: string,
  members: UserProfile[],
  allowEveryone = true,
): MessageMentions {
  let everyone = false;
  const userIdSet = new Set<string>();

  const byUsername = new Map<string, UserProfile>();
  for (const m of members) {
    const uname = String(m?.username ?? '').trim().toLowerCase();
    if (uname) {
      byUsername.set(uname, m);
    }
  }

  MENTION_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = MENTION_TOKEN_REGEX.exec(content)) !== null) {
    const handle = match[2].toLowerCase();
    if (handle === 'everyone' || handle === 'here') {
      if (allowEveryone) {
        everyone = true;
      }
    } else {
      const target = byUsername.get(handle);
      if (target) {
        userIdSet.add(target.id);
      }
    }
  }

  const userIds = Array.from(userIdSet);
  return {
    ...(everyone ? { everyone: true } : {}),
    ...(userIds.length > 0 ? { userIds } : {}),
  };
}

export function classifyMessageNotification(
  msg: ChannelMessage,
  targetUser: UserProfile,
  allowEveryone = true,
): 'reply' | 'mention' | null {
  if (!targetUser?.id) return null;
  if (msg.replyTo?.authorId === targetUser.id) return 'reply';
  if (allowEveryone && msg.mentions?.everyone) return 'mention';
  if (msg.mentions?.userIds?.includes(targetUser.id)) return 'mention';

  const targetUsername = String(targetUser.username ?? '').trim().toLowerCase();
  const hasStoredMentions = msg.mentions !== undefined;
  MENTION_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = MENTION_TOKEN_REGEX.exec(msg.content || '')) !== null) {
    const handle = match[2].toLowerCase();
    if (handle === 'everyone' || handle === 'here') {
      if (allowEveryone && !hasStoredMentions) {
        return 'mention';
      }
      continue;
    }
    if (targetUsername && handle === targetUsername) {
      return 'mention';
    }
  }
  return null;
}

export function doesMessageMentionUser(
  msg: ChannelMessage,
  targetUser: UserProfile,
  allowEveryone = true,
): boolean {
  return classifyMessageNotification(msg, targetUser, allowEveryone) !== null;
}

export type MessageSegment =
  | { type: 'text'; value: string }
  | { type: 'mention-special'; handle: 'everyone' | 'here'; raw: string }
  | { type: 'mention-user'; user: UserProfile; raw: string }
  | { type: 'mention-channel'; channel: ServerChannelItem; raw: string }
  | { type: 'url'; url: string; raw: string };

const INLINE_TOKEN_REGEX =
  /(@(?:everyone|here|[a-zA-Z0-9_.-]{1,32})(?=$|[\s.,!?;:)])|#[a-zA-Z0-9_-]{1,48}(?=$|[\s.,!?;:)])|https?:\/\/[^\s<>()]+[^\s<>().,!?;:'"])/gi;

export function buildMemberUsernameMap(
  members: UserProfile[],
): Map<string, UserProfile> {
  const byUsername = new Map<string, UserProfile>();
  for (const m of members) {
    const uname = String(m?.username ?? '').trim().toLowerCase();
    if (uname) {
      byUsername.set(uname, m);
    }
  }
  return byUsername;
}

export function buildChannelNameMap(
  channels: ServerChannelItem[],
): Map<string, ServerChannelItem> {
  const byName = new Map<string, ServerChannelItem>();
  for (const ch of channels) {
    const name = String(ch?.name ?? '').trim().toLowerCase();
    if (name) {
      byName.set(name, ch);
    }
  }
  return byName;
}

export function parseMessageSegmentsWithMap(
  content: string,
  byUsername: Map<string, UserProfile>,
  allowEveryone = true,
  byChannelName?: Map<string, ServerChannelItem>,
): MessageSegment[] {
  if (!content) return [];
  if (!content.includes('@') && !content.includes('#') && !content.includes('http')) {
    return [{ type: 'text', value: content }];
  }

  const segments: MessageSegment[] = [];
  INLINE_TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TOKEN_REGEX.exec(content)) !== null) {
    const token = match[0];
    const start = match.index;
    const prevChar = start > 0 ? content[start - 1] : '';

    // Require whitespace/start/paren before @mentions and #channels so URL hashes or emails aren't treated as mentions
    if ((token.startsWith('@') || token.startsWith('#')) && prevChar && !/[\s(]/.test(prevChar)) {
      continue;
    }

    if (start > lastIndex) {
      segments.push({ type: 'text', value: content.slice(lastIndex, start) });
    }

    if (token.startsWith('@')) {
      const handle = token.slice(1).toLowerCase();
      if (handle === 'everyone' || handle === 'here') {
        if (allowEveryone) {
          segments.push({ type: 'mention-special', handle, raw: token });
        } else {
          segments.push({ type: 'text', value: token });
        }
      } else {
        const matchedUser = byUsername.get(handle);
        if (matchedUser) {
          segments.push({ type: 'mention-user', user: matchedUser, raw: token });
        } else {
          segments.push({ type: 'text', value: token });
        }
      }
    } else if (token.startsWith('#')) {
      const chName = token.slice(1).toLowerCase();
      const matchedChannel = byChannelName?.get(chName);
      if (matchedChannel) {
        segments.push({ type: 'mention-channel', channel: matchedChannel, raw: token });
      } else {
        segments.push({ type: 'text', value: token });
      }
    } else {
      segments.push({ type: 'url', url: token, raw: token });
    }

    lastIndex = INLINE_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return segments;
}

export function parseMessageSegments(
  content: string,
  members: UserProfile[],
  allowEveryone = true,
  channels?: ServerChannelItem[],
): MessageSegment[] {
  if (!content) return [];
  return parseMessageSegmentsWithMap(
    content,
    buildMemberUsernameMap(members),
    allowEveryone,
    channels ? buildChannelNameMap(channels) : undefined,
  );
}

export type MarkdownInlineToken =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'spoiler'; value: string }
  | { type: 'bolditalic'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'underline'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'strike'; value: string };

const MARKDOWN_INLINE_REGEX =
  /(`[^`\n]+`|\|\|[^|\n]+\|\||\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|(?:(?<=^)|(?<=[\s(\["']))_[^_\n]+_(?=$|[\s).,!?\]:"']))/g;
const MARKDOWN_TRIGGER_RE = /[`*|~_]/;
const MARKDOWN_INLINE_CACHE = new Map<string, MarkdownInlineToken[]>();
const MAX_MARKDOWN_CACHE = 600;

export function parseMarkdownInline(text: string): MarkdownInlineToken[] {
  if (!text) return [];
  if (!MARKDOWN_TRIGGER_RE.test(text)) {
    return [{ type: 'text', value: text }];
  }
  const cacheable = text.length <= 280;
  if (cacheable) {
    const cached = MARKDOWN_INLINE_CACHE.get(text);
    if (cached) return cached;
  }
  const tokens: MarkdownInlineToken[] = [];
  MARKDOWN_INLINE_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = MARKDOWN_INLINE_REGEX.exec(text)) !== null) {
    const raw = match[0];
    const start = match.index;
    if (start > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, start) });
    }

    if (raw.startsWith('`') && raw.endsWith('`') && raw.length >= 3) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('||') && raw.endsWith('||') && raw.length >= 5) {
      tokens.push({ type: 'spoiler', value: raw.slice(2, -2) });
    } else if (raw.startsWith('***') && raw.endsWith('***') && raw.length >= 7) {
      tokens.push({ type: 'bolditalic', value: raw.slice(3, -3) });
    } else if (raw.startsWith('**') && raw.endsWith('**') && raw.length >= 5) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('__') && raw.endsWith('__') && raw.length >= 5) {
      tokens.push({ type: 'underline', value: raw.slice(2, -2) });
    } else if (raw.startsWith('~~') && raw.endsWith('~~') && raw.length >= 5) {
      tokens.push({ type: 'strike', value: raw.slice(2, -2) });
    } else if (
      ((raw.startsWith('*') && raw.endsWith('*')) ||
        (raw.startsWith('_') && raw.endsWith('_'))) &&
      raw.length >= 3
    ) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: raw });
    }

    lastIndex = MARKDOWN_INLINE_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  if (cacheable) {
    if (MARKDOWN_INLINE_CACHE.size >= MAX_MARKDOWN_CACHE) {
      const oldest = MARKDOWN_INLINE_CACHE.keys().next().value;
      if (oldest !== undefined) MARKDOWN_INLINE_CACHE.delete(oldest);
    }
    MARKDOWN_INLINE_CACHE.set(text, tokens);
  }

  return tokens;
}

export type MarkdownBlockSegment =
  | { type: 'codeblock'; language: string; code: string }
  | { type: 'text'; content: string };

export function splitMarkdownCodeBlocks(content: string): MarkdownBlockSegment[] {
  if (!content || !content.includes('```')) {
    return [{ type: 'text', content }];
  }
  const out: MarkdownBlockSegment[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIdx) {
      out.push({ type: 'text', content: content.slice(lastIdx, match.index) });
    }
    out.push({
      type: 'codeblock',
      language: (match[1] || '').trim(),
      code: match[2].replace(/\n$/, ''),
    });
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < content.length) {
    out.push({ type: 'text', content: content.slice(lastIdx) });
  }
  return out;
}

export type NotificationKind = 'mention' | 'reply' | 'dm';

export interface SilentMentionToast {
  id: string;
  kind: NotificationKind;
  serverId: string;
  serverName: string;
  channelId: string;
  channelName: string;
  messageId?: string;
  dmId?: string;
  peerId?: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorAvatarColor: string;
  customEmojis?: ServerCustomEmoji[];
  preview: string;
  createdAt: number;
}

function getChannelSeenKey(userId: string): string {
  return `talky_channel_seen_v1_${userId}`;
}

export function loadChannelLastSeenMap(userId: string): Record<string, number> {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(getChannelSeenKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveChannelLastSeenMap(
  userId: string,
  map: Record<string, number>,
): void {
  if (!userId) return;
  try {
    localStorage.setItem(getChannelSeenKey(userId), JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}
