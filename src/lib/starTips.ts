import {
  dbGet,
  dbLimitToLast,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbRunTransaction,
  dbSet,
} from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';

export interface StarTipInboxEntry {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string | null;
  amount: number;
  serverId?: string;
  channelId?: string;
  messageId?: string;
  preview?: string;
  createdAt: number;
}

export const STAR_TIP_PRESETS = [10, 25, 50, 100] as const;

export async function sendStarTip(params: {
  sender: UserProfile;
  recipientId: string;
  recipientName: string;
  amount: number;
  serverId?: string;
  channelId?: string;
  messageId?: string;
  preview?: string;
}): Promise<{
  ok: boolean;
  updatedSender?: UserProfile;
  error?: string;
}> {
  const {
    sender,
    recipientId,
    recipientName,
    serverId,
    channelId,
    messageId,
    preview,
  } = params;
  const amount = Math.floor(params.amount);

  if (!sender?.id || !recipientId) {
    return { ok: false, error: 'Missing sender or recipient.' };
  }
  if (sender.id === recipientId) {
    return { ok: false, error: 'You cannot tip Stars to yourself.' };
  }
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
    return { ok: false, error: 'Tip amount must be between 1 and 10,000 Stars.' };
  }

  let senderPaid = false;
  let updatedSender: UserProfile | undefined;

  try {
    await dbGet(dbRef(`users/${sender.id}`)).catch(() => null);
    let insufficient = false;

    const senderTx = await dbRunTransaction(dbRef(`users/${sender.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : sender;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      if (currStars < amount) {
        insufficient = true;
        return undefined;
      }
      return {
        ...baseObj,
        stars: currStars - amount,
        updatedAt: Date.now(),
      };
    });

    if (insufficient || !senderTx.committed) {
      return {
        ok: false,
        error: insufficient
          ? `You need at least ${amount.toLocaleString()} Stars to send this tip.`
          : 'Could not process Star tip right now.',
      };
    }

    senderPaid = true;
    const rawVal =
      senderTx.value && typeof senderTx.value === 'object'
        ? (senderTx.value as Partial<UserProfile>)
        : {};
    updatedSender = normalizeUserProfile({
      ...sender,
      ...rawVal,
      id: sender.id,
      stars:
        typeof rawVal.stars === 'number'
          ? rawVal.stars
          : Math.max(0, (sender.stars ?? DEFAULT_STARTING_STARS) - amount),
    });
    syncUserProfileLocalCache(updatedSender);

    await dbGet(dbRef(`users/${recipientId}`)).catch(() => null);
    const recipientTx = await dbRunTransaction(dbRef(`users/${recipientId}`), (raw) => {
      if (!raw || typeof raw !== 'object') {
        return {
          id: recipientId,
          displayName: recipientName,
          stars: DEFAULT_STARTING_STARS + amount,
          updatedAt: Date.now(),
        };
      }
      const baseObj = raw as Partial<UserProfile>;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      return {
        ...baseObj,
        stars: currStars + amount,
        updatedAt: Date.now(),
      };
    });

    if (!recipientTx.committed) {
      throw new Error('Could not credit recipient Stars balance.');
    }

    const now = Date.now();
    const inboxListRef = dbRef(`starTips/inbox/${recipientId}`);
    const newRef = dbPush(inboxListRef);
    const tipId = newRef.key || `tip_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const entry: StarTipInboxEntry = {
      id: tipId,
      senderId: sender.id,
      senderName: sender.displayName || sender.username,
      senderAvatarUrl: sender.avatarUrl ?? null,
      amount,
      ...(serverId ? { serverId } : {}),
      ...(channelId ? { channelId } : {}),
      ...(messageId ? { messageId } : {}),
      ...(preview ? { preview: preview.slice(0, 100) } : {}),
      createdAt: now,
    };
    await dbSet(dbRef(`starTips/inbox/${recipientId}/${tipId}`), entry);

    if (serverId && channelId && messageId) {
      await dbRunTransaction(
        dbRef(`messages/${serverId}/${channelId}/${messageId}/starTipsTotal`),
        (curr) => {
          const prev =
            typeof curr === 'number' && Number.isFinite(curr)
              ? Math.max(0, Math.floor(curr))
              : 0;
          return prev + amount;
        },
      ).catch(() => {});
    }

    return { ok: true, updatedSender };
  } catch (err) {
    if (senderPaid) {
      await dbRunTransaction(dbRef(`users/${sender.id}`), (raw) => {
        const baseObj =
          raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : sender;
        const currStars =
          typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
            ? Math.max(0, Math.floor(baseObj.stars))
            : DEFAULT_STARTING_STARS;
        return {
          ...baseObj,
          stars: currStars + amount,
          updatedAt: Date.now(),
        };
      })
        .then((tx) => {
          if (tx.committed && tx.value && typeof tx.value === 'object') {
            syncUserProfileLocalCache(
              normalizeUserProfile({
                ...sender,
                ...(tx.value as Partial<UserProfile>),
                id: sender.id,
              }),
            );
          }
        })
        .catch(() => {});
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send Star tip.',
    };
  }
}

export function subscribeToStarTipInbox(
  userId: string,
  onUpdate: (tips: StarTipInboxEntry[]) => void,
): () => void {
  if (!userId) {
    onUpdate([]);
    return () => {};
  }
  const q = dbQuery(dbRef(`starTips/inbox/${userId}`), dbLimitToLast(40));
  return dbOnValue(q, (snap) => {
    if (!snap.exists()) {
      onUpdate([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<StarTipInboxEntry>>;
    const list: StarTipInboxEntry[] = [];
    for (const [id, item] of Object.entries(raw)) {
      if (!item || !item.senderId || typeof item.amount !== 'number') continue;
      list.push({
        id,
        senderId: item.senderId,
        senderName: item.senderName || 'Member',
        senderAvatarUrl: item.senderAvatarUrl ?? null,
        amount: Math.max(1, Math.floor(item.amount)),
        serverId: item.serverId,
        channelId: item.channelId,
        messageId: item.messageId,
        preview: item.preview,
        createdAt: Number(item.createdAt) || 0,
      });
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    onUpdate(list);
  });
}
