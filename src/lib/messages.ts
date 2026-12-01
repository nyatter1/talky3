import {
  dbLimitToLast,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbRemove,
  dbServerTimestamp,
  dbSet,
  dbUpdate,
} from './rtdb';
import { type UserProfile } from './storage';

const PUSH_CHARS =
  '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';

export function isFirebasePushId(id: string): boolean {
  return id.length >= 20 && id.startsWith('-');
}

export function decodePushIdTimestamp(id: string): number | null {
  if (!isFirebasePushId(id)) return null;
  let ts = 0;
  for (let i = 0; i < 8; i += 1) {
    const idx = PUSH_CHARS.indexOf(id[i]);
    if (idx === -1) return null;
    ts = ts * 64 + idx;
  }
  return Number.isFinite(ts) && ts > 0 ? ts : null;
}

export function compareMessageChronology(a: ChannelMessage, b: ChannelMessage): number {
  const aIsPush = isFirebasePushId(a.id);
  const bIsPush = isFirebasePushId(b.id);
  if (aIsPush && bIsPush) {
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  }
  const timeDiff = a.createdAt - b.createdAt;
  if (timeDiff !== 0) return timeDiff;
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

export interface MessageReplyRef {
  messageId: string;
  authorId: string;
  authorName: string;
  text: string;
}

export interface MessageAttachment {
  id: string;
  kind: 'image' | 'video';
  url: string;
  fileName: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
}

export interface MessageMentions {
  everyone?: boolean;
  userIds?: string[];
}

export interface ChannelMessage {
  id: string;
  serverId: string;
  channelId: string;
  authorId: string;
  authorName?: string;
  authorUsername?: string;
  content: string;
  createdAt: number;
  editedAt?: number | null;
  replyTo?: MessageReplyRef | null;
  attachments?: MessageAttachment[];
  mentions?: MessageMentions;
  reactions?: Record<string, Record<string, boolean>>;
}

function normalizeAttachments(raw: unknown): MessageAttachment[] | undefined {
  if (!raw || !Array.isArray(raw)) return undefined;
  const list: MessageAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<MessageAttachment>;
    if (!rec.url || (rec.kind !== 'image' && rec.kind !== 'video')) continue;
    list.push({
      id: rec.id || `att_${list.length}`,
      kind: rec.kind,
      url: rec.url,
      fileName: rec.fileName || (rec.kind === 'video' ? 'video.mp4' : 'image.png'),
      mimeType: rec.mimeType || (rec.kind === 'video' ? 'video/mp4' : 'image/png'),
      size: Number(rec.size) || 0,
      width: typeof rec.width === 'number' ? rec.width : undefined,
      height: typeof rec.height === 'number' ? rec.height : undefined,
    });
  }
  return list.length > 0 ? list : undefined;
}

function normalizeMentions(raw: unknown): MessageMentions | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Partial<MessageMentions>;
  const everyone = rec.everyone === true;
  const userIds = Array.isArray(rec.userIds)
    ? rec.userIds.filter((u): u is string => typeof u === 'string' && u.length > 0)
    : [];
  if (!everyone && userIds.length === 0) return undefined;
  return {
    ...(everyone ? { everyone: true } : {}),
    ...(userIds.length > 0 ? { userIds } : {}),
  };
}

function normalizeReactions(raw: unknown): Record<string, Record<string, boolean>> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, Record<string, boolean>> = {};
  for (const [emoji, users] of Object.entries(raw as Record<string, unknown>)) {
    if (!emoji || !users || typeof users !== 'object') continue;
    const validUsers: Record<string, boolean> = {};
    for (const [uid, val] of Object.entries(users as Record<string, unknown>)) {
      if (val === true) validUsers[uid] = true;
    }
    if (Object.keys(validUsers).length > 0) {
      out[emoji] = validUsers;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function subscribeToChannelMessages(
  serverId: string,
  channelId: string,
  onChange: (messages: ChannelMessage[]) => void,
): () => void {
  if (!serverId || !channelId) {
    onChange([]);
    return () => {};
  }

  const messagesQuery = dbQuery(
    dbRef(`messages/${serverId}/${channelId}`),
    dbLimitToLast(200),
  );

  return dbOnValue(messagesQuery, (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }

    const raw = snap.val() as Record<string, Partial<ChannelMessage>>;
    const list: ChannelMessage[] = [];
    for (const [id, entry] of Object.entries(raw)) {
      if (!entry || !entry.authorId) continue;
      const attachments = normalizeAttachments(entry.attachments);
      const content = typeof entry.content === 'string' ? entry.content : '';
      if (!content && (!attachments || attachments.length === 0)) continue;

      const pushTs = decodePushIdTimestamp(id);
      const rawCreatedAt = Number(entry.createdAt) || 0;
      const resolvedCreatedAt =
        pushTs &&
        (!rawCreatedAt || Math.abs(rawCreatedAt - pushTs) > 60_000)
          ? pushTs
          : rawCreatedAt || pushTs || 0;

      list.push({
        id,
        serverId: entry.serverId || serverId,
        channelId: entry.channelId || channelId,
        authorId: entry.authorId,
        authorName: entry.authorName,
        authorUsername: entry.authorUsername,
        content,
        createdAt: resolvedCreatedAt,
        editedAt: entry.editedAt ? Number(entry.editedAt) : null,
        replyTo:
          entry.replyTo && entry.replyTo.messageId
            ? {
                messageId: entry.replyTo.messageId,
                authorId: entry.replyTo.authorId || '',
                authorName: entry.replyTo.authorName || 'user',
                text: entry.replyTo.text || '',
              }
            : null,
        attachments,
        mentions: normalizeMentions(entry.mentions),
        reactions: normalizeReactions(entry.reactions),
      });
    }

    list.sort(compareMessageChronology);
    onChange(list);
  });
}

export async function sendChannelMessage(
  serverId: string,
  channelId: string,
  author: UserProfile,
  rawContent: string,
  replyTo?: MessageReplyRef | null,
  options?: {
    attachments?: MessageAttachment[];
    mentions?: MessageMentions;
  },
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const content = rawContent.trim();
  const attachments = options?.attachments?.filter((a) => Boolean(a.url)) ?? [];
  if (!content && attachments.length === 0) {
    return { ok: false, error: 'Message cannot be empty.' };
  }

  try {
    const channelRef = dbRef(`messages/${serverId}/${channelId}`);
    const newRef = dbPush(channelRef);
    const id = newRef.key || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: Record<string, unknown> = {
      id,
      serverId,
      channelId,
      authorId: author.id,
      authorName: author.displayName || author.username,
      authorUsername: author.username,
      content,
      createdAt: dbServerTimestamp(),
      editedAt: null,
    };
    if (replyTo && replyTo.messageId) {
      payload.replyTo = {
        messageId: replyTo.messageId,
        authorId: replyTo.authorId,
        authorName: replyTo.authorName,
        text: replyTo.text.slice(0, 140),
      };
    }
    if (attachments.length > 0) {
      payload.attachments = attachments;
    }
    if (
      options?.mentions &&
      (options.mentions.everyone ||
        (options.mentions.userIds && options.mentions.userIds.length > 0))
    ) {
      payload.mentions = {
        ...(options.mentions.everyone ? { everyone: true } : {}),
        ...(options.mentions.userIds && options.mentions.userIds.length > 0
          ? { userIds: options.mentions.userIds }
          : {}),
      };
    }
    await dbSet(newRef, payload);
    return { ok: true, messageId: id };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to send message.';
    return { ok: false, error: msg };
  }
}

export async function wipeAllServerMessages(
  serverId: string,
  actingUser: UserProfile | null | undefined,
): Promise<{ ok: boolean; error?: string }> {
  if (!serverId) {
    return { ok: false, error: 'Invalid server ID.' };
  }
  if (!actingUser || actingUser.email.trim().toLowerCase() !== 'developer@gmail.com') {
    return { ok: false, error: 'Only developer@gmail.com can use /ear to clear server chat.' };
  }

  try {
    await dbRemove(dbRef(`messages/${serverId}`));
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to wipe server messages.';
    return { ok: false, error: msg };
  }
}

export async function editChannelMessage(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUser: UserProfile,
  rawContent: string,
): Promise<{ ok: boolean; error?: string }> {
  if (message.authorId !== actingUser.id) {
    return { ok: false, error: 'You can only edit your own messages.' };
  }

  const content = rawContent.trim();
  if (!content) {
    return { ok: false, error: 'Edited message cannot be empty.' };
  }

  if (content === message.content) {
    return { ok: true };
  }

  try {
    await dbUpdate(dbRef(`messages/${serverId}/${channelId}/${message.id}`), {
      content,
      editedAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to edit message.';
    return { ok: false, error: msg };
  }
}

export async function deleteChannelMessage(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUser: UserProfile,
  canModerate = false,
): Promise<{ ok: boolean; error?: string }> {
  if (message.authorId !== actingUser.id && !canModerate) {
    return { ok: false, error: 'You cannot delete this message.' };
  }

  try {
    await dbRemove(dbRef(`messages/${serverId}/${channelId}/${message.id}`));
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to delete message.';
    return { ok: false, error: msg };
  }
}

export async function toggleMessageReaction(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUserId: string,
  emoji: string,
): Promise<{ ok: boolean; added?: boolean; error?: string }> {
  const cleanEmoji = emoji.trim();
  if (!cleanEmoji || !actingUserId) {
    return { ok: false, error: 'Invalid reaction.' };
  }

  const alreadyReacted = Boolean(message.reactions?.[cleanEmoji]?.[actingUserId]);
  const reactionRef = dbRef(
    `messages/${serverId}/${channelId}/${message.id}/reactions/${cleanEmoji}/${actingUserId}`,
  );

  try {
    if (alreadyReacted) {
      await dbRemove(reactionRef);
      return { ok: true, added: false };
    } else {
      await dbSet(reactionRef, true);
      return { ok: true, added: true };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update reaction.';
    return { ok: false, error: msg };
  }
}
