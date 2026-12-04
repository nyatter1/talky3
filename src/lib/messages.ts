import {
  dbLimitToLast,
  dbOnDisconnect,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbRemove,
  dbServerTimestamp,
  dbSet,
  dbUpdate,
} from './rtdb';
import { recordAdminLog } from './adminLogs';
import { isAdminUser } from './badges';
import { getUserGlobalRankPermissions } from './ranks';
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
  kind: 'image' | 'video' | 'audio';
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

export interface PollOption {
  id: string;
  text: string;
  emoji?: string;
}

export interface MessagePoll {
  question: string;
  options: PollOption[];
  allowMultiple: boolean;
  closesAt: number | null;
  closed?: boolean;
  votes?: Record<string, Record<string, boolean>>;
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
  pinned?: boolean;
  pinnedAt?: number | null;
  pinnedBy?: string | null;
  replyTo?: MessageReplyRef | null;
  attachments?: MessageAttachment[];
  mentions?: MessageMentions;
  poll?: MessagePoll | null;
  duelId?: string | null;
  starTipsTotal?: number;
  reactions?: Record<string, Record<string, boolean>>;
}

function normalizeAttachments(raw: unknown): MessageAttachment[] | undefined {
  if (!raw || !Array.isArray(raw)) return undefined;
  const list: MessageAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<MessageAttachment>;
    if (!rec.url || (rec.kind !== 'image' && rec.kind !== 'video' && rec.kind !== 'audio')) {
      continue;
    }
    list.push({
      id: rec.id || `att_${list.length}`,
      kind: rec.kind,
      url: rec.url,
      fileName:
        rec.fileName ||
        (rec.kind === 'video' ? 'video.mp4' : rec.kind === 'audio' ? 'audio.mp3' : 'image.png'),
      mimeType:
        rec.mimeType ||
        (rec.kind === 'video' ? 'video/mp4' : rec.kind === 'audio' ? 'audio/mpeg' : 'image/png'),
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

function normalizePoll(raw: unknown): MessagePoll | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const rec = raw as Partial<MessagePoll>;
  const question = typeof rec.question === 'string' ? rec.question.trim() : '';
  const rawOptions = Array.isArray(rec.options)
    ? rec.options
    : rec.options && typeof rec.options === 'object'
      ? Object.values(rec.options as Record<string, unknown>)
      : [];
  const options: PollOption[] = [];
  for (const item of rawOptions) {
    if (!item || typeof item !== 'object') continue;
    const opt = item as Partial<PollOption>;
    const text = typeof opt.text === 'string' ? opt.text.trim() : '';
    if (!text) continue;
    options.push({
      id: opt.id || `opt_${options.length}`,
      text: text.slice(0, 80),
      ...(opt.emoji ? { emoji: String(opt.emoji).slice(0, 12) } : {}),
    });
  }
  if (!question || options.length < 2) return undefined;

  const votes: Record<string, Record<string, boolean>> = {};
  if (rec.votes && typeof rec.votes === 'object') {
    for (const [optId, voters] of Object.entries(rec.votes as Record<string, unknown>)) {
      if (!voters || typeof voters !== 'object') continue;
      const valid: Record<string, boolean> = {};
      for (const [uid, flag] of Object.entries(voters as Record<string, unknown>)) {
        if (flag === true) valid[uid] = true;
      }
      if (Object.keys(valid).length > 0) {
        votes[optId] = valid;
      }
    }
  }

  return {
    question: question.slice(0, 200),
    options,
    allowMultiple: Boolean(rec.allowMultiple),
    closesAt: typeof rec.closesAt === 'number' && Number.isFinite(rec.closesAt) ? rec.closesAt : null,
    closed: Boolean(rec.closed),
    votes: Object.keys(votes).length > 0 ? votes : undefined,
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
      const poll = normalizePoll(entry.poll);
      const duelId =
        typeof entry.duelId === 'string' && entry.duelId.trim()
          ? entry.duelId.trim()
          : null;
      const content = typeof entry.content === 'string' ? entry.content : '';
      if (!content && (!attachments || attachments.length === 0) && !poll && !duelId) continue;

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
        pinned: Boolean(entry.pinned),
        pinnedAt: entry.pinnedAt ? Number(entry.pinnedAt) : null,
        pinnedBy: entry.pinnedBy || null,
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
        poll: poll ?? null,
        duelId,
        starTipsTotal:
          typeof entry.starTipsTotal === 'number' && Number.isFinite(entry.starTipsTotal)
            ? Math.max(0, Math.floor(entry.starTipsTotal))
            : 0,
        reactions: normalizeReactions(entry.reactions),
      });
    }

    list.sort(compareMessageChronology);
    onChange(list);
  });
}

export function createChannelMessageKey(
  serverId: string,
  channelId: string,
): string {
  const channelRef = dbRef(`messages/${serverId}/${channelId}`);
  const newRef = dbPush(channelRef);
  return (
    newRef.key || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
}

async function writeWithTimeout(
  targetRef: ReturnType<typeof dbRef>,
  payload: Record<string, unknown>,
  timeoutMs = 15000,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      dbSet(targetRef, payload),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('Message send timed out. Please check your connection and retry.'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export async function sendChannelMessage(
  serverId: string,
  channelId: string,
  author: UserProfile,
  rawContent: string,
  replyTo?: MessageReplyRef | null,
  options?: {
    clientMessageId?: string;
    attachments?: MessageAttachment[];
    mentions?: MessageMentions;
    poll?: MessagePoll;
    duelId?: string | null;
  },
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const content = rawContent.trim();
  const attachments = options?.attachments?.filter((a) => Boolean(a.url)) ?? [];
  const poll = options?.poll;
  const duelId = options?.duelId?.trim() || null;
  if (!content && attachments.length === 0 && !poll && !duelId) {
    return { ok: false, error: 'Message cannot be empty.' };
  }

  try {
    const id =
      options?.clientMessageId || createChannelMessageKey(serverId, channelId);
    const targetRef = dbRef(`messages/${serverId}/${channelId}/${id}`);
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
    if (poll) {
      payload.poll = {
        question: poll.question,
        options: poll.options,
        allowMultiple: poll.allowMultiple,
        closesAt: poll.closesAt,
        closed: false,
      };
    }
    if (duelId) {
      payload.duelId = duelId;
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

    try {
      await writeWithTimeout(targetRef, payload);
    } catch (firstErr) {
      const firstMsg =
        firstErr instanceof Error ? firstErr.message.toLowerCase() : '';
      if (firstMsg.includes('permission')) {
        throw firstErr;
      }
      await writeWithTimeout(targetRef, payload);
    }
    return { ok: true, messageId: id };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to send message.';
    return { ok: false, error: msg };
  }
}

export async function wipeAllServerMessages(
  serverId: string,
  actingUser: UserProfile | null | undefined,
  serverName?: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!serverId) {
    return { ok: false, error: 'Invalid server ID.' };
  }
  const hasFullPower =
    isAdminUser(actingUser) ||
    getUserGlobalRankPermissions(actingUser).fullAccessAnyServer;
  if (!actingUser || !hasFullPower) {
    return { ok: false, error: 'Only admins or full-power staff can use /ear to clear server chat.' };
  }

  try {
    await dbRemove(dbRef(`messages/${serverId}`));
    await recordAdminLog({
      category: 'moderation',
      action: `Cleared all messages (/ear) in server`,
      actor: actingUser,
      serverId,
      serverName: serverName || serverId,
    });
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
    if (message.authorId !== actingUser.id) {
      await recordAdminLog({
        category: 'moderation',
        action: `Deleted message by @${message.authorUsername || message.authorName || 'user'}`,
        actor: actingUser,
        targetId: message.authorId,
        targetName: message.authorName || message.authorUsername || message.authorId,
        serverId,
        details: message.content ? message.content.slice(0, 120) : '[attachment/poll]',
      });
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to delete message.';
    return { ok: false, error: msg };
  }
}

export async function togglePinChannelMessage(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUser: UserProfile,
  allowed: boolean,
): Promise<{ ok: boolean; pinned?: boolean; error?: string }> {
  if (!allowed) {
    return { ok: false, error: 'Your role does not have permission to pin messages.' };
  }

  const nextPinned = !message.pinned;
  try {
    await dbUpdate(dbRef(`messages/${serverId}/${channelId}/${message.id}`), {
      pinned: nextPinned ? true : null,
      pinnedAt: nextPinned ? Date.now() : null,
      pinnedBy: nextPinned ? actingUser.displayName || actingUser.username : null,
    });
    await recordAdminLog({
      category: 'moderation',
      action: nextPinned
        ? `Pinned message by @${message.authorUsername || message.authorName || 'user'}`
        : `Unpinned message by @${message.authorUsername || message.authorName || 'user'}`,
      actor: actingUser,
      targetId: message.authorId,
      targetName: message.authorName || message.authorUsername || message.authorId,
      serverId,
    });
    return { ok: true, pinned: nextPinned };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update pinned state.';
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

export async function voteOnPoll(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUserId: string,
  optionId: string,
): Promise<{ ok: boolean; error?: string }> {
  const poll = message.poll;
  if (!poll) return { ok: false, error: 'Poll not found.' };
  if (poll.closed || (poll.closesAt !== null && Date.now() >= poll.closesAt)) {
    return { ok: false, error: 'This poll has ended.' };
  }

  const currentVotes = poll.votes ?? {};
  const alreadyVotedOption = Boolean(currentVotes[optionId]?.[actingUserId]);
  const updates: Record<string, unknown> = {};

  if (poll.allowMultiple) {
    updates[`${optionId}/${actingUserId}`] = alreadyVotedOption ? null : true;
  } else {
    for (const opt of poll.options) {
      if (opt.id === optionId) {
        updates[`${opt.id}/${actingUserId}`] = alreadyVotedOption ? null : true;
      } else if (currentVotes[opt.id]?.[actingUserId]) {
        updates[`${opt.id}/${actingUserId}`] = null;
      }
    }
  }

  try {
    await dbUpdate(
      dbRef(`messages/${serverId}/${channelId}/${message.id}/poll/votes`),
      updates,
    );
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to record vote.';
    return { ok: false, error: msg };
  }
}

export async function closePollEarly(
  serverId: string,
  channelId: string,
  message: ChannelMessage,
  actingUser: UserProfile,
  canModerate = false,
): Promise<{ ok: boolean; error?: string }> {
  if (!message.poll) return { ok: false, error: 'Poll not found.' };
  if (message.authorId !== actingUser.id && !canModerate) {
    return { ok: false, error: 'Only the poll creator or moderators can end this poll.' };
  }
  try {
    await dbUpdate(dbRef(`messages/${serverId}/${channelId}/${message.id}/poll`), {
      closed: true,
      closesAt: Date.now(),
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to close poll.';
    return { ok: false, error: msg };
  }
}

export interface TypingUserEntry {
  userId: string;
  name: string;
  updatedAt: number;
}

export async function setChannelTypingStatus(
  serverId: string,
  channelId: string,
  user: UserProfile,
  isTyping: boolean,
): Promise<void> {
  if (!serverId || !channelId || !user?.id) return;
  const typingRef = dbRef(`typing/${serverId}/${channelId}/${user.id}`);
  try {
    if (!isTyping) {
      await dbRemove(typingRef);
      return;
    }
    await dbOnDisconnect(typingRef).remove();
    await dbSet(typingRef, {
      userId: user.id,
      name: user.displayName || user.username,
      updatedAt: Date.now(),
    });
  } catch {
    // Ignore transient typing indicator errors
  }
}

export function subscribeToChannelTyping(
  serverId: string,
  channelId: string,
  currentUserId: string,
  onChange: (typers: TypingUserEntry[]) => void,
): () => void {
  if (!serverId || !channelId) {
    onChange([]);
    return () => {};
  }
  const typingRef = dbRef(`typing/${serverId}/${channelId}`);
  return dbOnValue(typingRef, (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<TypingUserEntry>>;
    const now = Date.now();
    const list: TypingUserEntry[] = [];
    for (const [uid, entry] of Object.entries(raw)) {
      if (!entry || uid === currentUserId) continue;
      const updatedAt = Number(entry.updatedAt) || 0;
      if (now - updatedAt > 6000) continue;
      list.push({
        userId: uid,
        name: entry.name || 'Someone',
        updatedAt,
      });
    }
    onChange(list);
  });
}
