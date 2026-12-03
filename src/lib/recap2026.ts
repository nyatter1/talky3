import { dbGet, dbLimitToLast, dbQuery, dbRef } from './rtdb';
import {
  decodePushIdTimestamp,
  type ChannelMessage,
  type MessageAttachment,
} from './messages';
import {
  getTwemojiUrlCandidates,
  parseCustomReactionKey,
  splitTextByEmojis,
  type ServerCustomEmoji,
} from './emojis';
import { canUserViewChannel } from './roles';
import { type ServerProfile } from './servers';
import {
  DM_SERVER_ID,
  getDmChannelId,
  type DmThreadMeta,
  type SocialState,
} from './social';
import { type MediaCrop, type UserProfile } from './storage';

export const RECAP_YEAR = 2026;

export interface RecapReactionStat {
  key: string;
  count: number;
  isCustom: boolean;
  customEmoji?: ServerCustomEmoji;
  label: string;
}

export interface RecapServerStat {
  id: string;
  name: string;
  iconUrl: string | null;
  iconCrop: MediaCrop;
  count: number;
}

export interface RecapChannelStat {
  id: string;
  name: string;
  serverId: string;
  serverName: string;
  count: number;
}

export interface RecapDmPeerStat {
  user: UserProfile;
  dmId: string;
  sentByMe: number;
  sentByPeer: number;
  totalCount: number;
}

export interface RecapPeakHourStat {
  hour: number;
  label: string;
  count: number;
}

export interface RecapMonthStat {
  monthIndex: number;
  label: string;
  shortLabel: string;
  count: number;
}

export interface RecapDayStat {
  dateKey: string;
  dateLabel: string;
  count: number;
}

export interface Talky2026Recap {
  year: number;
  generatedAt: number;
  user: UserProfile;
  joinedAt: number;
  daysOnTalky: number;
  activeDays2026: number;
  longestStreakDays: number;
  totalMessages2026: number;
  allTimeMessages: number;
  serverMessages2026: number;
  dmMessages2026: number;
  mediaSent2026: number;
  repliesSent2026: number;
  pollsCreated2026: number;
  wordsWritten2026: number;
  reactionsGiven2026: number;
  reactionsReceived2026: number;
  friendsCount: number;
  serversCount: number;
  topServer: RecapServerStat | null;
  topServers: RecapServerStat[];
  topChannel: RecapChannelStat | null;
  favoriteReaction: RecapReactionStat | null;
  topReactionsUsed: RecapReactionStat[];
  favoriteTextEmoji: RecapReactionStat | null;
  favoriteDmPerson: RecapDmPeerStat | null;
  topDmPeers: RecapDmPeerStat[];
  peakHour: RecapPeakHourStat | null;
  busiestMonth: RecapMonthStat | null;
  mostActiveDay: RecapDayStat | null;
  monthlyCounts: number[];
  personaTitle: string;
  personaSubtitle: string;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 AM';
  if (normalized === 12) return '12 PM';
  if (normalized < 12) return `${normalized} AM`;
  return `${normalized - 12} PM`;
}

function toLocalDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  if (!y || !m || !d) return dateKey;
  const monthShort = MONTH_SHORT_NAMES[m - 1] ?? '';
  return `${monthShort} ${d}`;
}

function computeLongestStreak(dateKeys: Set<string>): number {
  if (dateKeys.size === 0) return 0;
  const dayNums = Array.from(dateKeys)
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
    })
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  if (dayNums.length === 0) return 0;
  let longest = 1;
  let current = 1;
  for (let i = 1; i < dayNums.length; i += 1) {
    if (dayNums[i] === dayNums[i - 1] + 1) {
      current += 1;
      if (current > longest) longest = current;
    } else if (dayNums[i] !== dayNums[i - 1]) {
      current = 1;
    }
  }
  return longest;
}

function resolveRawMessageTimestamp(id: string, rawCreatedAt: unknown): number {
  const pushTs = decodePushIdTimestamp(id);
  const numeric = Number(rawCreatedAt) || 0;
  if (pushTs && (!numeric || Math.abs(numeric - pushTs) > 60_000)) {
    return pushTs;
  }
  return numeric || pushTs || 0;
}

async function fetchChannelMessagesSafe(
  serverId: string,
  channelId: string,
): Promise<Array<{ id: string; raw: Partial<ChannelMessage> }>> {
  try {
    const snap = await dbGet(dbRef(`messages/${serverId}/${channelId}`));
    if (!snap.exists()) return [];
    const val = snap.val();
    if (!val || typeof val !== 'object') return [];
    return Object.entries(val as Record<string, Partial<ChannelMessage>>).map(
      ([id, raw]) => ({ id, raw }),
    );
  } catch {
    try {
      const fallbackSnap = await dbGet(
        dbQuery(dbRef(`messages/${serverId}/${channelId}`), dbLimitToLast(1500)),
      );
      if (!fallbackSnap.exists()) return [];
      const val = fallbackSnap.val();
      if (!val || typeof val !== 'object') return [];
      return Object.entries(val as Record<string, Partial<ChannelMessage>>).map(
        ([id, raw]) => ({ id, raw }),
      );
    } catch {
      return [];
    }
  }
}

async function runBatched<T, R>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const settled = await Promise.all(slice.map((item) => worker(item)));
    results.push(...settled);
  }
  return results;
}

function resolveReactionStat(
  key: string,
  count: number,
  customEmojiMap: Map<string, ServerCustomEmoji>,
): RecapReactionStat {
  const allCustom = Array.from(customEmojiMap.values());
  const parsed = parseCustomReactionKey(key, allCustom);
  if (parsed) {
    return {
      key,
      count,
      isCustom: true,
      customEmoji: parsed.emoji,
      label: parsed.label,
    };
  }
  return {
    key,
    count,
    isCustom: false,
    label: key,
  };
}

function derivePersona(stats: {
  totalMessages2026: number;
  serverMessages2026: number;
  dmMessages2026: number;
  mediaSent2026: number;
  reactionsGiven2026: number;
  reactionsReceived2026: number;
  peakHour: RecapPeakHourStat | null;
  activeDays2026: number;
}): { title: string; subtitle: string } {
  const {
    totalMessages2026,
    serverMessages2026,
    dmMessages2026,
    mediaSent2026,
    reactionsGiven2026,
    reactionsReceived2026,
    peakHour,
    activeDays2026,
  } = stats;

  if (totalMessages2026 === 0 && reactionsGiven2026 === 0) {
    return {
      title: 'Quiet Observer',
      subtitle: 'Ready to make your mark in Talky chats this year.',
    };
  }
  if (
    dmMessages2026 > serverMessages2026 * 1.25 &&
    dmMessages2026 >= 10
  ) {
    return {
      title: 'Inner Circle Regular',
      subtitle: 'Most of your favorite moments happened in direct messages.',
    };
  }
  if (
    peakHour &&
    (peakHour.hour >= 22 || peakHour.hour <= 4) &&
    totalMessages2026 >= 15
  ) {
    return {
      title: 'After-Hours Regular',
      subtitle: `Peak signal hit around ${peakHour.label} when the rest of chat slowed down.`,
    };
  }
  if (reactionsGiven2026 > totalMessages2026 && reactionsGiven2026 >= 15) {
    return {
      title: 'Hype Curator',
      subtitle: 'Always quick on the draw with the exact right reaction.',
    };
  }
  if (mediaSent2026 >= 10 && mediaSent2026 >= totalMessages2026 * 0.2) {
    return {
      title: 'Visual Storyteller',
      subtitle: 'Clips, snapshots, and media kept every thread moving.',
    };
  }
  if (reactionsReceived2026 > totalMessages2026 * 0.6 && totalMessages2026 >= 12) {
    return {
      title: 'Crowd Favorite',
      subtitle: 'Your messages consistently drew reactions from the room.',
    };
  }
  if (activeDays2026 >= 20) {
    return {
      title: 'Everyday Anchor',
      subtitle: 'Showed up day after day to keep conversations alive.',
    };
  }
  return {
    title: 'Community Voice',
    subtitle: 'Steady presence across servers, replies, and direct chats.',
  };
}

export interface ComputeRecapParams {
  user: UserProfile;
  servers: ServerProfile[];
  social: SocialState;
  allUsersMap: Map<string, UserProfile>;
}

export async function computeTalky2026Recap({
  user,
  servers,
  social,
  allUsersMap,
}: ComputeRecapParams): Promise<Talky2026Recap> {
  const now = Date.now();

  // Build custom emoji lookup across all servers
  const customEmojiMap = new Map<string, ServerCustomEmoji>();
  for (const srv of servers) {
    for (const ce of srv.customEmojis || []) {
      if (ce?.id) customEmojiMap.set(ce.id, ce);
    }
  }
  const customEmojiList = Array.from(customEmojiMap.values());

  // Collect all server channel targets the user can view
  const channelTargets: Array<{
    server: ServerProfile;
    channelId: string;
    channelName: string;
  }> = [];
  for (const srv of servers) {
    for (const item of srv.items || []) {
      if (
        item.type === 'channel' &&
        item.kind !== 'voice' &&
        canUserViewChannel(user, srv, item)
      ) {
        channelTargets.push({
          server: srv,
          channelId: item.id,
          channelName: item.name,
        });
      }
    }
  }

  // Merge DM threads from social state + raw RTDB snapshot (including hidden threads so historical 2026 DMs still count)
  const dmThreadMap = new Map<string, DmThreadMeta>();
  for (const t of social.dmThreads) {
    if (t?.dmId && t.peerId && t.peerId !== user.id) {
      dmThreadMap.set(t.dmId, t);
    }
  }
  try {
    const rawThreadsSnap = await dbGet(dbRef(`social/dms/${user.id}`));
    if (rawThreadsSnap.exists()) {
      const val = rawThreadsSnap.val() as Record<string, Partial<DmThreadMeta>>;
      for (const [dmId, entry] of Object.entries(val)) {
        if (!entry || !entry.peerId || entry.peerId === user.id) continue;
        if (!dmThreadMap.has(dmId)) {
          dmThreadMap.set(dmId, {
            dmId,
            peerId: entry.peerId,
            createdAt: Number(entry.createdAt) || Number(entry.lastMessageAt) || now,
            lastMessageAt: Number(entry.lastMessageAt) || 0,
            lastMessageText: typeof entry.lastMessageText === 'string' ? entry.lastMessageText : '',
            lastMessageSenderId:
              typeof entry.lastMessageSenderId === 'string' ? entry.lastMessageSenderId : '',
            hidden: Boolean(entry.hidden),
          });
        }
      }
    }
  } catch {
    // Non-fatal
  }

  for (const f of social.friends) {
    if (!f?.userId || f.userId === user.id) continue;
    const dmId = getDmChannelId(user.id, f.userId);
    if (!dmThreadMap.has(dmId)) {
      dmThreadMap.set(dmId, {
        dmId,
        peerId: f.userId,
        createdAt: f.createdAt || now,
        lastMessageAt: 0,
        lastMessageText: '',
        lastMessageSenderId: '',
      });
    }
  }

  const dmTargets = Array.from(dmThreadMap.values());

  const [serverChannelResults, dmChannelResults] = await Promise.all([
    runBatched(channelTargets, 10, async (target) => ({
      target,
      entries: await fetchChannelMessagesSafe(target.server.id, target.channelId),
    })),
    runBatched(dmTargets, 10, async (thread) => ({
      thread,
      entries: await fetchChannelMessagesSafe(DM_SERVER_ID, thread.dmId),
    })),
  ]);

  let earliestKnownTs =
    typeof user.createdAt === 'number' && user.createdAt > 1_500_000_000_000
      ? user.createdAt
      : Number.POSITIVE_INFINITY;

  const activeDayKeys2026 = new Set<string>();
  const dayCounts2026 = new Map<string, number>();
  const hourCounts2026 = new Array<number>(24).fill(0);
  const monthCounts2026 = new Array<number>(12).fill(0);

  let allTimeMessages = 0;
  let totalMessages2026 = 0;
  let serverMessages2026 = 0;
  let dmMessages2026 = 0;
  let mediaSent2026 = 0;
  let repliesSent2026 = 0;
  let pollsCreated2026 = 0;
  let wordsWritten2026 = 0;
  let reactionsGiven2026 = 0;
  let reactionsReceived2026 = 0;

  const serverMessageCounts = new Map<string, { server: ServerProfile; count: number }>();
  const channelMessageCounts = new Map<string, RecapChannelStat>();
  const reactionGivenCounts = new Map<string, number>();
  const textEmojiCounts = new Map<string, number>();
  const dmStatsByPeer = new Map<
    string,
    { peerId: string; dmId: string; sentByMe: number; sentByPeer: number }
  >();

  const processMessage = (
    id: string,
    raw: Partial<ChannelMessage>,
    context:
      | { kind: 'server'; server: ServerProfile; channelId: string; channelName: string }
      | { kind: 'dm'; dmId: string; peerId: string },
  ) => {
    if (!raw || !raw.authorId) return;
    const ts = resolveRawMessageTimestamp(id, raw.createdAt);
    if (!ts) return;

    const isMine = raw.authorId === user.id;
    if (isMine) {
      allTimeMessages += 1;
      if (ts < earliestKnownTs) {
        earliestKnownTs = ts;
      }
    }

    const d = new Date(ts);
    if (d.getFullYear() !== RECAP_YEAR) return;

    // Count reactions placed by user (even on other people's 2026 messages)
    if (raw.reactions && typeof raw.reactions === 'object') {
      for (const [emojiKey, usersObj] of Object.entries(raw.reactions)) {
        if (!emojiKey || !usersObj || typeof usersObj !== 'object') continue;
        let emojiCountOnMsg = 0;
        for (const [uid, active] of Object.entries(usersObj)) {
          if (active !== true) continue;
          emojiCountOnMsg += 1;
          if (uid === user.id) {
            reactionsGiven2026 += 1;
            reactionGivenCounts.set(
              emojiKey,
              (reactionGivenCounts.get(emojiKey) ?? 0) + 1,
            );
          }
        }
        if (isMine && emojiCountOnMsg > 0) {
          // Reactions received from others on user's message (exclude self-reactions)
          const selfReacted = Boolean(usersObj[user.id] === true);
          reactionsReceived2026 += Math.max(0, emojiCountOnMsg - (selfReacted ? 1 : 0));
        }
      }
    }

    if (context.kind === 'dm') {
      const existing = dmStatsByPeer.get(context.peerId) ?? {
        peerId: context.peerId,
        dmId: context.dmId,
        sentByMe: 0,
        sentByPeer: 0,
      };
      if (isMine) {
        existing.sentByMe += 1;
      } else if (raw.authorId === context.peerId) {
        existing.sentByPeer += 1;
      }
      dmStatsByPeer.set(context.peerId, existing);
    }

    if (!isMine) return;

    totalMessages2026 += 1;
    if (context.kind === 'server') {
      serverMessages2026 += 1;
      const srvEntry = serverMessageCounts.get(context.server.id) ?? {
        server: context.server,
        count: 0,
      };
      srvEntry.count += 1;
      serverMessageCounts.set(context.server.id, srvEntry);

      const chKey = `${context.server.id}/${context.channelId}`;
      const chEntry = channelMessageCounts.get(chKey) ?? {
        id: context.channelId,
        name: context.channelName,
        serverId: context.server.id,
        serverName: context.server.name,
        count: 0,
      };
      chEntry.count += 1;
      channelMessageCounts.set(chKey, chEntry);
    } else {
      dmMessages2026 += 1;
    }

    const dayKey = toLocalDateKey(ts);
    activeDayKeys2026.add(dayKey);
    dayCounts2026.set(dayKey, (dayCounts2026.get(dayKey) ?? 0) + 1);
    hourCounts2026[d.getHours()] += 1;
    monthCounts2026[d.getMonth()] += 1;

    if (Array.isArray(raw.attachments)) {
      const validAtts = raw.attachments.filter(
        (a): a is MessageAttachment => Boolean(a && typeof a === 'object' && a.url),
      );
      mediaSent2026 += validAtts.length;
    }
    if (raw.replyTo && raw.replyTo.messageId) {
      repliesSent2026 += 1;
    }
    if (raw.poll && typeof raw.poll === 'object' && raw.poll.question) {
      pollsCreated2026 += 1;
    }

    const content = typeof raw.content === 'string' ? raw.content.trim() : '';
    if (content) {
      const words = content.split(/\s+/).filter(Boolean);
      wordsWritten2026 += words.length;

      const parts = splitTextByEmojis(content, customEmojiList);
      for (const part of parts) {
        if (part.type === 'emoji') {
          textEmojiCounts.set(part.value, (textEmojiCounts.get(part.value) ?? 0) + 1);
        } else if (part.type === 'custom-emoji') {
          const ceKey = `ce:${part.id}`;
          textEmojiCounts.set(ceKey, (textEmojiCounts.get(ceKey) ?? 0) + 1);
        }
      }
    }
  };

  for (const { target, entries } of serverChannelResults) {
    for (const { id, raw } of entries) {
      processMessage(id, raw, {
        kind: 'server',
        server: target.server,
        channelId: target.channelId,
        channelName: target.channelName,
      });
    }
  }

  for (const { thread, entries } of dmChannelResults) {
    for (const { id, raw } of entries) {
      processMessage(id, raw, {
        kind: 'dm',
        dmId: thread.dmId,
        peerId: thread.peerId,
      });
    }
  }

  const joinedAt = Number.isFinite(earliestKnownTs) ? Math.min(earliestKnownTs, now) : now;
  const daysOnTalky = Math.max(1, Math.floor((now - joinedAt) / 86_400_000) + 1);
  const longestStreakDays = computeLongestStreak(activeDayKeys2026);

  const topServers: RecapServerStat[] = Array.from(serverMessageCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map(({ server: srv, count }) => ({
      id: srv.id,
      name: srv.name,
      iconUrl: srv.iconUrl,
      iconCrop: srv.iconCrop,
      count,
    }));

  const topServer = topServers[0] ?? null;

  const topChannel =
    Array.from(channelMessageCounts.values()).sort((a, b) => b.count - a.count)[0] ??
    null;

  const topReactionsUsed: RecapReactionStat[] = Array.from(reactionGivenCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, count]) => resolveReactionStat(key, count, customEmojiMap));

  const favoriteReaction = topReactionsUsed[0] ?? null;

  const topTextEmojiEntry = Array.from(textEmojiCounts.entries()).sort(
    (a, b) => b[1] - a[1],
  )[0];
  const favoriteTextEmoji = topTextEmojiEntry
    ? resolveReactionStat(topTextEmojiEntry[0], topTextEmojiEntry[1], customEmojiMap)
    : null;

  const topDmPeers: RecapDmPeerStat[] = Array.from(dmStatsByPeer.values())
    .map((entry) => {
      const peer = allUsersMap.get(entry.peerId);
      if (!peer) return null;
      return {
        user: peer,
        dmId: entry.dmId,
        sentByMe: entry.sentByMe,
        sentByPeer: entry.sentByPeer,
        totalCount: entry.sentByMe + entry.sentByPeer,
      };
    })
    .filter((item): item is RecapDmPeerStat => Boolean(item && item.totalCount > 0))
    .sort((a, b) => b.totalCount - a.totalCount || b.sentByMe - a.sentByMe)
    .slice(0, 3);

  const favoriteDmPerson = topDmPeers[0] ?? null;

  let peakHour: RecapPeakHourStat | null = null;
  let bestHourCount = 0;
  for (let h = 0; h < 24; h += 1) {
    if (hourCounts2026[h] > bestHourCount) {
      bestHourCount = hourCounts2026[h];
      peakHour = {
        hour: h,
        label: formatHourLabel(h),
        count: bestHourCount,
      };
    }
  }

  let busiestMonth: RecapMonthStat | null = null;
  let bestMonthCount = 0;
  for (let m = 0; m < 12; m += 1) {
    if (monthCounts2026[m] > bestMonthCount) {
      bestMonthCount = monthCounts2026[m];
      busiestMonth = {
        monthIndex: m,
        label: MONTH_NAMES[m],
        shortLabel: MONTH_SHORT_NAMES[m],
        count: bestMonthCount,
      };
    }
  }

  let mostActiveDay: RecapDayStat | null = null;
  for (const [dateKey, count] of dayCounts2026.entries()) {
    if (!mostActiveDay || count > mostActiveDay.count) {
      mostActiveDay = {
        dateKey,
        dateLabel: formatShortDateLabel(dateKey),
        count,
      };
    }
  }

  const persona = derivePersona({
    totalMessages2026,
    serverMessages2026,
    dmMessages2026,
    mediaSent2026,
    reactionsGiven2026,
    reactionsReceived2026,
    peakHour,
    activeDays2026: activeDayKeys2026.size,
  });

  return {
    year: RECAP_YEAR,
    generatedAt: now,
    user,
    joinedAt,
    daysOnTalky,
    activeDays2026: activeDayKeys2026.size,
    longestStreakDays,
    totalMessages2026,
    allTimeMessages,
    serverMessages2026,
    dmMessages2026,
    mediaSent2026,
    repliesSent2026,
    pollsCreated2026,
    wordsWritten2026,
    reactionsGiven2026,
    reactionsReceived2026,
    friendsCount: social.friends.length,
    serversCount: servers.length,
    topServer,
    topServers,
    topChannel,
    favoriteReaction,
    topReactionsUsed,
    favoriteTextEmoji,
    favoriteDmPerson,
    topDmPeers,
    peakHour,
    busiestMonth,
    mostActiveDay,
    monthlyCounts: monthCounts2026,
    personaTitle: persona.title,
    personaSubtitle: persona.subtitle,
  };
}

// ---------------------------------------------------------------------------
// High-Resolution CORS-Safe PNG Card Generator
// ---------------------------------------------------------------------------

async function loadSafeCanvasImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;

  // Same-origin local asset (e.g. /logo.png?v=5)
  if (url.startsWith('/') || url.startsWith('data:')) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  // External URLs: fetch via CORS into an ObjectURL so canvas export never taints
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    return await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(null);
      };
      img.src = objUrl;
    });
  } catch {
    return null;
  }
}

async function loadSafeTwemojiImage(emoji: string): Promise<HTMLImageElement | null> {
  const candidates = getTwemojiUrlCandidates(emoji);
  for (const candidate of candidates.slice(0, 2)) {
    const loaded = await loadSafeCanvasImage(candidate);
    if (loaded) return loaded;
  }
  return null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function drawCoverImageInCircle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const size = radius * 2;
  const imgRatio = img.width / Math.max(1, img.height);
  let drawW = size;
  let drawH = size;
  if (imgRatio > 1) {
    drawW = size * imgRatio;
  } else {
    drawH = size / Math.max(0.01, imgRatio);
  }
  ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  ctx.restore();
}

export async function renderTalky2026RecapPngBlob(
  recap: Talky2026Recap,
): Promise<{ blob: Blob; dataUrl: string }> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize recap card canvas.');
  }

  // Wait for loaded webfonts if available
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  // Preload safe images in parallel
  const [logoImg, userAvatarImg, dmPeerAvatarImg, reactionImg] = await Promise.all([
    loadSafeCanvasImage('/logo.png?v=5'),
    loadSafeCanvasImage(recap.user.avatarUrl),
    loadSafeCanvasImage(recap.favoriteDmPerson?.user.avatarUrl),
    recap.favoriteReaction
      ? recap.favoriteReaction.isCustom
        ? loadSafeCanvasImage(recap.favoriteReaction.customEmoji?.url)
        : loadSafeTwemojiImage(recap.favoriteReaction.key)
      : Promise.resolve(null),
  ]);

  const accent =
    recap.user.profileTheme?.accentColor && /^#[0-9a-f]{6}$/i.test(recap.user.profileTheme.accentColor)
      ? recap.user.profileTheme.accentColor
      : '#e2e8f0';

  // 1. Deep Obsidian Editorial Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#050608');
  bgGrad.addColorStop(0.5, '#0b0e14');
  bgGrad.addColorStop(1, '#060709');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient glow top-left & bottom-right
  const glowA = ctx.createRadialGradient(180, 140, 20, 180, 140, 560);
  glowA.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  glowA.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(width - 140, height - 180, 20, width - 140, height - 180, 520);
  glowB.addColorStop(0, 'rgba(148, 163, 184, 0.08)');
  glowB.addColorStop(1, 'rgba(148, 163, 184, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural outer frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, 36, 36, width - 72, height - 72, 32);
  ctx.stroke();

  const padX = 84;

  // 2. Top Brand Bar
  if (logoImg) {
    ctx.drawImage(logoImg, padX, 76, 48, 48);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TALKY 2026', logoImg ? padX + 64 : padX, 100);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('YEAR IN REVIEW', width - padX, 100);

  // Hairline rule
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, 148);
  ctx.lineTo(width - padX, 148);
  ctx.stroke();

  // 3. Identity Hero Row
  const avatarCx = padX + 58;
  const avatarCy = 236;
  const avatarR = 56;

  // Outer avatar ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 5, 0, Math.PI * 2);
  ctx.stroke();

  if (userAvatarImg) {
    drawCoverImageInCircle(ctx, userAvatarImg, avatarCx, avatarCy, avatarR);
  } else {
    ctx.fillStyle = recap.user.avatarColor || '#262626';
    ctx.beginPath();
    ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
    ctx.fill();
    const initial = String(recap.user.displayName || recap.user.username || 'U')
      .trim()
      .charAt(0)
      .toUpperCase();
    ctx.fillStyle = '#09090b';
    ctx.font = '800 44px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, avatarCx, avatarCy + 2);
  }

  const textX = padX + 144;
  const textMaxW = width - padX - textX;
  const displayName =
    String(recap.user.displayName ?? '').trim() ||
    String(recap.user.username ?? '').trim() ||
    'User';
  const username = `@${String(recap.user.username ?? '').trim().replace(/^@+/, '') || 'user'}`;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 46px "Bricolage Grotesque", "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateCanvasText(ctx, displayName, textMaxW), textX, 224);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText(truncateCanvasText(ctx, `${username}  ·  ${recap.personaTitle}`, textMaxW), textX, 260);

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(truncateCanvasText(ctx, recap.personaSubtitle, textMaxW), textX, 294);
  ctx.globalAlpha = 1;

  // 4. 2x3 Architectural Metric Grid
  const gridTop = 342;
  const gridW = width - padX * 2;
  const colW = (gridW - 24) / 2;
  const rowH = 212;
  const gapX = 24;
  const gapY = 20;

  const drawStatCell = (
    col: number,
    row: number,
    eyebrow: string,
    drawContent: (cx: number, cy: number, cw: number, ch: number) => void,
  ) => {
    const x = padX + col * (colW + gapX);
    const y = gridTop + row * (rowH + gapY);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, x, y, colW, rowH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(eyebrow, x + 28, y + 26);

    drawContent(x + 28, y + 60, colW - 56, rowH - 84);
  };

  // Cell 0,0: Days on Talky
  drawStatCell(0, 0, 'DAYS ON TALKY', (x, y, cw) => {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 68px "Bricolage Grotesque", "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(recap.daysOnTalky.toLocaleString(), x, y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateCanvasText(
        ctx,
        `${recap.activeDays2026} active days in 2026  ·  ${recap.longestStreakDays}d streak`,
        cw,
      ),
      x,
      y + 84,
    );
  });

  // Cell 1,0: Messages Sent
  drawStatCell(1, 0, '2026 MESSAGES SENT', (x, y, cw) => {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 68px "Bricolage Grotesque", "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(recap.totalMessages2026.toLocaleString(), x, y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateCanvasText(
        ctx,
        `${recap.serverMessages2026.toLocaleString()} server  ·  ${recap.dmMessages2026.toLocaleString()} DMs`,
        cw,
      ),
      x,
      y + 84,
    );
  });

  // Cell 0,1: Favorite Person to DM
  drawStatCell(0, 1, 'FAVORITE DM', (x, y, cw) => {
    const peer = recap.favoriteDmPerson;
    if (!peer) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '700 32px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('No DMs Yet', x, y + 12);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Start a conversation in 2026', x, y + 64);
      return;
    }

    const r = 34;
    const pcx = x + r;
    const pcy = y + r + 4;
    if (dmPeerAvatarImg) {
      drawCoverImageInCircle(ctx, dmPeerAvatarImg, pcx, pcy, r);
    } else {
      ctx.fillStyle = peer.user.avatarColor || '#3f3f46';
      ctx.beginPath();
      ctx.arc(pcx, pcy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.font = '800 28px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        (peer.user.displayName || peer.user.username || 'U').charAt(0).toUpperCase(),
        pcx,
        pcy + 1,
      );
    }

    const px = x + r * 2 + 18;
    const pMaxW = cw - (r * 2 + 18);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 30px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateCanvasText(ctx, peer.user.displayName || peer.user.username, pMaxW),
      px,
      y + 6,
    );

    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(truncateCanvasText(ctx, `@${peer.user.username}`, pMaxW), px, y + 44);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateCanvasText(
        ctx,
        `${peer.totalCount.toLocaleString()} messages exchanged`,
        cw,
      ),
      x,
      y + 92,
    );
  });

  // Cell 1,1: Favorite Reaction
  drawStatCell(1, 1, 'FAVORITE REACTION', (x, y, cw) => {
    const fav = recap.favoriteReaction;
    if (!fav) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = '700 32px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('No Reactions', x, y + 12);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Tap reactions on messages', x, y + 64);
      return;
    }

    if (reactionImg) {
      ctx.drawImage(reactionImg, x, y + 2, 68, 68);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '60px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(fav.isCustom ? fav.label : fav.key, x, y + 2);
    }

    const rx = x + 88;
    const rMaxW = cw - 88;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px "Bricolage Grotesque", "Outfit", sans-serif';
    ctx.fillText(`${fav.count.toLocaleString()}×`, rx, y + 4);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, 'used in 2026', rMaxW), rx, y + 52);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      truncateCanvasText(
        ctx,
        `${recap.reactionsGiven2026.toLocaleString()} given  ·  ${recap.reactionsReceived2026.toLocaleString()} received`,
        cw,
      ),
      x,
      y + 92,
    );
  });

  // Cell 0,2: Top Hangout
  drawStatCell(0, 2, 'TOP HANGOUT', (x, y, cw) => {
    const srvName = recap.topServer?.name || 'Direct Messages';
    const chLine = recap.topChannel
      ? `#${recap.topChannel.name}  ·  ${recap.topChannel.count.toLocaleString()} msgs`
      : recap.dmMessages2026 > 0
        ? `${recap.dmMessages2026.toLocaleString()} DM messages`
        : 'Explore servers in 2026';

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, srvName, cw), x, y + 6);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, chLine, cw), x, y + 60);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(
      truncateCanvasText(
        ctx,
        `${recap.mediaSent2026.toLocaleString()} media  ·  ${recap.repliesSent2026.toLocaleString()} replies`,
        cw,
      ),
      x,
      y + 94,
    );
  });

  // Cell 1,2: Peak Cadence
  drawStatCell(1, 2, 'PEAK CADENCE', (x, y, cw) => {
    const primary = recap.peakHour?.label || '—';
    const sub = recap.busiestMonth
      ? `Busiest month: ${recap.busiestMonth.label}`
      : 'No peak window yet';
    const third = recap.mostActiveDay
      ? `Top day: ${recap.mostActiveDay.dateLabel} (${recap.mostActiveDay.count} msgs)`
      : `${recap.wordsWritten2026.toLocaleString()} words written`;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 50px "Bricolage Grotesque", "Outfit", sans-serif';
    ctx.fillText(primary, x, y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, sub, cw), x, y + 62);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(truncateCanvasText(ctx, third, cw), x, y + 94);
  });

  // 5. 12-Month Cadence Strip
  const stripY = 1044;
  const stripW = gridW;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  drawRoundedRectPath(ctx, padX, stripY, stripW, 148, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('2026 MONTHLY RHYTHM', padX + 28, stripY + 20);

  const maxMonth = Math.max(1, ...recap.monthlyCounts);
  const barAreaX = padX + 28;
  const barAreaW = stripW - 56;
  const slotW = barAreaW / 12;
  const barMaxH = 54;
  const barBaseY = stripY + 108;

  for (let m = 0; m < 12; m += 1) {
    const count = recap.monthlyCounts[m] || 0;
    const ratio = count / maxMonth;
    const barH = count > 0 ? Math.max(8, Math.round(ratio * barMaxH)) : 4;
    const barW = Math.min(34, slotW - 16);
    const bx = barAreaX + m * slotW + (slotW - barW) / 2;
    const by = barBaseY - barH;
    const isPeak = recap.busiestMonth?.monthIndex === m && count > 0;

    ctx.fillStyle = isPeak
      ? '#ffffff'
      : count > 0
        ? 'rgba(255, 255, 255, 0.36)'
        : 'rgba(255, 255, 255, 0.1)';
    drawRoundedRectPath(ctx, bx, by, barW, barH, 6);
    ctx.fill();

    ctx.fillStyle = isPeak ? '#ffffff' : 'rgba(255, 255, 255, 0.46)';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(MONTH_SHORT_NAMES[m].toUpperCase(), barAreaX + m * slotW + slotW / 2, barBaseY + 10);
  }

  // 6. Footer Summary
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.moveTo(padX, 1226);
  ctx.lineTo(width - padX, 1226);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `FRIENDS ${recap.friendsCount}  ·  SERVERS ${recap.serversCount}  ·  WORDS ${recap.wordsWritten2026.toLocaleString()}`,
    padX,
    1264,
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Outfit", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('talky', width - padX, 1264);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to export PNG image.'));
      },
      'image/png',
      1,
    );
  });

  const dataUrl = URL.createObjectURL(blob);
  return { blob, dataUrl };
}
