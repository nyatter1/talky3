import {
  dbLimitToLast,
  dbOnValue,
  dbOrderByChild,
  dbPush,
  dbQuery,
  dbRef,
  dbRemove,
  dbSet,
  dbUpdate,
} from './rtdb';
import { type UserProfile } from './storage';

export interface MessageReplyRef {
  messageId: string;
  authorId: string;
  authorName: string;
  text: string;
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
  reactions?: Record<string, Record<string, boolean>>;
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
    dbOrderByChild('createdAt'),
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
      if (!entry || typeof entry.content !== 'string' || !entry.authorId) continue;
      list.push({
        id,
        serverId: entry.serverId || serverId,
        channelId: entry.channelId || channelId,
        authorId: entry.authorId,
        authorName: entry.authorName,
        authorUsername: entry.authorUsername,
        content: entry.content,
        createdAt: Number(entry.createdAt) || 0,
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
        reactions: normalizeReactions(entry.reactions),
      });
    }

    list.sort((a, b) => a.createdAt - b.createdAt);
    onChange(list);
  });
}

export async function sendChannelMessage(
  serverId: string,
  channelId: string,
  author: UserProfile,
  rawContent: string,
  replyTo?: MessageReplyRef | null,
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const content = rawContent.trim();
  if (!content) {
    return { ok: false, error: 'Message cannot be empty.' };
  }

  try {
    const channelRef = dbRef(`messages/${serverId}/${channelId}`);
    const newRef = dbPush(channelRef);
    const id = newRef.key || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: ChannelMessage = {
      id,
      serverId,
      channelId,
      authorId: author.id,
      authorName: author.displayName || author.username,
      authorUsername: author.username,
      content,
      createdAt: Date.now(),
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
    await dbSet(newRef, payload);
    return { ok: true, messageId: id };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to send message.';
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
