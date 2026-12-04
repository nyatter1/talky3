import { dbGet, dbOnValue, dbRef, dbRunTransaction, dbUpdate } from './rtdb';
import { normalizeUserProfile, type UserProfile } from './storage';
import {
  isTalkyHqServer,
  type GlobalServerEntry,
  type ServerProfile,
} from './servers';

export const DM_SERVER_ID = '__dm__';

export interface FriendRecord {
  userId: string;
  createdAt: number;
}

export interface FriendRequestRecord {
  fromId: string;
  toId: string;
  createdAt: number;
}

export interface BlockedRecord {
  userId: string;
  createdAt: number;
}

export interface DmThreadMeta {
  dmId: string;
  peerId: string;
  createdAt: number;
  lastMessageAt: number;
  lastMessageText: string;
  lastMessageSenderId: string;
  hidden?: boolean;
}

export interface DmReceiptState {
  lastDeliveredAt: number;
  lastReadAt: number;
}

export interface GroupDmThread {
  groupId: string;
  name: string;
  ownerId: string;
  memberIds: string[];
  iconColor: string;
  createdAt: number;
  lastMessageAt: number;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageSenderName: string;
}

export interface SocialState {
  friendIds: Set<string>;
  friends: FriendRecord[];
  incomingRequests: FriendRequestRecord[];
  outgoingRequests: FriendRequestRecord[];
  blockedIds: Set<string>;
  blockedByIds: Set<string>;
  dmThreads: DmThreadMeta[];
  groupDms: GroupDmThread[];
}

export const EMPTY_SOCIAL_STATE: SocialState = {
  friendIds: new Set(),
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  blockedIds: new Set(),
  blockedByIds: new Set(),
  dmThreads: [],
  groupDms: [],
};

export function getDmChannelId(userA: string, userB: string): string {
  const [first, second] = [userA, userB].sort();
  return `dm_${first}__${second}`;
}

export function getSharedServers(
  userAId: string,
  userBId: string,
  globalServers: GlobalServerEntry[],
  ownServers: ServerProfile[] = [],
  options?: { excludeDefaultHq?: boolean },
): ServerProfile[] {
  const byId = new Map<string, ServerProfile>();
  for (const entry of globalServers) {
    if (options?.excludeDefaultHq && isTalkyHqServer(entry.server)) {
      continue;
    }
    const hasA = entry.isMember || entry.memberIds.includes(userAId);
    const hasB = entry.memberIds.includes(userBId);
    if (hasA && hasB) {
      byId.set(entry.server.id, entry.server);
    }
  }
  for (const srv of ownServers) {
    if (options?.excludeDefaultHq && isTalkyHqServer(srv)) {
      continue;
    }
    if (byId.has(srv.id)) continue;
    const membersA =
      srv.ownerId === userAId || Boolean(srv.memberRoles?.[userAId]);
    const membersB =
      srv.ownerId === userBId || Boolean(srv.memberRoles?.[userBId]);
    if (membersA && membersB) {
      byId.set(srv.id, srv);
    }
  }
  return Array.from(byId.values());
}

export interface SocialPermissionContext {
  areFriends: boolean;
  shareCustomServer: boolean;
  hasBlockedTarget: boolean;
  isBlockedByTarget: boolean;
  hasIncomingRequest?: boolean;
  hasOutgoingRequest?: boolean;
}

export function buildSocialPermissionContext(
  currentUserId: string,
  targetUserId: string,
  social: SocialState,
  globalServers: GlobalServerEntry[],
  ownServers: ServerProfile[] = [],
): SocialPermissionContext {
  const sharedCustom = getSharedServers(
    currentUserId,
    targetUserId,
    globalServers,
    ownServers,
    { excludeDefaultHq: true },
  );
  return {
    areFriends: social.friendIds.has(targetUserId),
    shareCustomServer: sharedCustom.length > 0,
    hasBlockedTarget: social.blockedIds.has(targetUserId),
    isBlockedByTarget: social.blockedByIds.has(targetUserId),
    hasIncomingRequest: social.incomingRequests.some((r) => r.fromId === targetUserId),
    hasOutgoingRequest: social.outgoingRequests.some((r) => r.toId === targetUserId),
  };
}

export function computeDmPermission(
  sender: UserProfile,
  target: UserProfile,
  ctx: SocialPermissionContext,
): { allowed: boolean; reason?: string } {
  if (sender.id === target.id) {
    return { allowed: false, reason: 'You cannot send direct messages to yourself.' };
  }
  if (ctx.hasBlockedTarget) {
    return {
      allowed: false,
      reason: `You blocked ${target.displayName || target.username}. Unblock them to send messages.`,
    };
  }
  if (ctx.isBlockedByTarget) {
    return {
      allowed: false,
      reason: 'Your message could not be delivered because this user has blocked you.',
    };
  }
  const setting = target.privacy?.whoCanDm ?? 'everyone';
  const name = target.displayName || target.username;
  if (setting === 'nobody') {
    return {
      allowed: false,
      reason: `${name} has disabled incoming direct messages in their privacy settings.`,
    };
  }
  if (setting === 'friends' && !ctx.areFriends) {
    return {
      allowed: false,
      reason: `${name} only accepts direct messages from friends.`,
    };
  }
  if (setting === 'mutual_servers' && !ctx.areFriends && !ctx.shareCustomServer) {
    return {
      allowed: false,
      reason: `${name} only accepts direct messages from friends or shared community server members.`,
    };
  }
  return { allowed: true };
}

export function computeFriendRequestPermission(
  sender: UserProfile,
  target: UserProfile,
  ctx: SocialPermissionContext,
): { allowed: boolean; reason?: string } {
  if (sender.id === target.id) {
    return { allowed: false, reason: 'You cannot send a friend request to yourself.' };
  }
  if (ctx.areFriends) {
    return { allowed: false, reason: 'You are already friends with this user.' };
  }
  if (ctx.hasBlockedTarget) {
    return { allowed: false, reason: 'Unblock this user first to add them as a friend.' };
  }
  if (ctx.isBlockedByTarget) {
    return { allowed: false, reason: 'Could not send friend request to this user.' };
  }
  if (ctx.hasOutgoingRequest) {
    return { allowed: false, reason: 'Friend request already sent.' };
  }
  if (ctx.hasIncomingRequest) {
    return { allowed: true };
  }
  const setting = target.privacy?.whoCanAddFriend ?? 'everyone';
  const name = target.displayName || target.username;
  if (setting === 'nobody') {
    return {
      allowed: false,
      reason: `${name} is not accepting friend requests right now.`,
    };
  }
  if (setting === 'mutual_servers' && !ctx.shareCustomServer) {
    return {
      allowed: false,
      reason: `${name} only accepts friend requests from shared community server members.`,
    };
  }
  return { allowed: true };
}

export function subscribeToAllUsers(
  onChange: (users: UserProfile[]) => void,
): () => void {
  return dbOnValue(dbRef('users'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<UserProfile>>;
    const list: UserProfile[] = [];
    for (const [uid, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object') continue;
      list.push(normalizeUserProfile({ ...entry, id: uid }));
    }
    onChange(list);
  });
}

export function subscribeToUserSocialState(
  userId: string,
  onChange: (state: SocialState) => void,
): () => void {
  if (!userId) {
    onChange(EMPTY_SOCIAL_STATE);
    return () => {};
  }

  let friends: FriendRecord[] = [];
  let incomingRequests: FriendRequestRecord[] = [];
  let outgoingRequests: FriendRequestRecord[] = [];
  let blockedIds = new Set<string>();
  let blockedByIds = new Set<string>();
  let dmThreads: DmThreadMeta[] = [];
  let groupDms: GroupDmThread[] = [];

  function emit() {
    onChange({
      friendIds: new Set(friends.map((f) => f.userId)),
      friends,
      incomingRequests,
      outgoingRequests,
      blockedIds,
      blockedByIds,
      dmThreads,
      groupDms,
    });
  }

  const unsubFriends = dbOnValue(dbRef(`social/friends/${userId}`), (snap) => {
    if (!snap.exists()) {
      friends = [];
      emit();
      return;
    }
    const raw = snap.val() as Record<string, Partial<FriendRecord>>;
    const list: FriendRecord[] = [];
    for (const [peerId, entry] of Object.entries(raw)) {
      if (!entry) continue;
      list.push({
        userId: entry.userId || peerId,
        createdAt: Number(entry.createdAt) || 0,
      });
    }
    friends = list;
    emit();
  });

  const unsubIncoming = dbOnValue(
    dbRef(`social/friendRequests/incoming/${userId}`),
    (snap) => {
      if (!snap.exists()) {
        incomingRequests = [];
        emit();
        return;
      }
      const raw = snap.val() as Record<string, Partial<FriendRequestRecord>>;
      const list: FriendRequestRecord[] = [];
      for (const [fromId, entry] of Object.entries(raw)) {
        if (!entry) continue;
        list.push({
          fromId: entry.fromId || fromId,
          toId: entry.toId || userId,
          createdAt: Number(entry.createdAt) || 0,
        });
      }
      list.sort((a, b) => b.createdAt - a.createdAt);
      incomingRequests = list;
      emit();
    },
  );

  const unsubOutgoing = dbOnValue(
    dbRef(`social/friendRequests/outgoing/${userId}`),
    (snap) => {
      if (!snap.exists()) {
        outgoingRequests = [];
        emit();
        return;
      }
      const raw = snap.val() as Record<string, Partial<FriendRequestRecord>>;
      const list: FriendRequestRecord[] = [];
      for (const [toId, entry] of Object.entries(raw)) {
        if (!entry) continue;
        list.push({
          fromId: entry.fromId || userId,
          toId: entry.toId || toId,
          createdAt: Number(entry.createdAt) || 0,
        });
      }
      list.sort((a, b) => b.createdAt - a.createdAt);
      outgoingRequests = list;
      emit();
    },
  );

  const unsubBlocked = dbOnValue(dbRef(`social/blocked/${userId}`), (snap) => {
    if (!snap.exists()) {
      blockedIds = new Set();
      emit();
      return;
    }
    const raw = snap.val() as Record<string, unknown>;
    blockedIds = new Set(Object.keys(raw));
    emit();
  });

  const unsubBlockedBy = dbOnValue(dbRef(`social/blockedBy/${userId}`), (snap) => {
    if (!snap.exists()) {
      blockedByIds = new Set();
      emit();
      return;
    }
    const raw = snap.val() as Record<string, unknown>;
    blockedByIds = new Set(Object.keys(raw));
    emit();
  });

  const unsubDms = dbOnValue(dbRef(`social/dms/${userId}`), (snap) => {
    if (!snap.exists()) {
      dmThreads = [];
      emit();
      return;
    }
    const raw = snap.val() as Record<string, Partial<DmThreadMeta>>;
    const list: DmThreadMeta[] = [];
    for (const [dmId, entry] of Object.entries(raw)) {
      if (!entry || !entry.peerId) continue;
      list.push({
        dmId: entry.dmId || dmId,
        peerId: entry.peerId,
        createdAt: Number(entry.createdAt) || 0,
        lastMessageAt: Number(entry.lastMessageAt) || Number(entry.createdAt) || 0,
        lastMessageText: typeof entry.lastMessageText === 'string' ? entry.lastMessageText : '',
        lastMessageSenderId: entry.lastMessageSenderId || '',
        hidden: Boolean(entry.hidden),
      });
    }
    list.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
    dmThreads = list;
    emit();
  });

  const unsubGroupDms = dbOnValue(dbRef('social/groupDms'), (snap) => {
    if (!snap.exists()) {
      groupDms = [];
      emit();
      return;
    }
    const raw = snap.val() as Record<string, Partial<GroupDmThread> | undefined>;
    const list: GroupDmThread[] = [];
    for (const [gid, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object') continue;
      const memberList = Array.isArray(entry.memberIds)
        ? entry.memberIds
        : entry.memberIds && typeof entry.memberIds === 'object'
          ? Object.values(entry.memberIds as Record<string, unknown>).filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0,
            )
          : [];
      const uniqueMembers = Array.from(new Set(memberList));
      if (!uniqueMembers.includes(userId)) continue;
      list.push({
        groupId: entry.groupId || gid,
        name:
          typeof entry.name === 'string' && entry.name.trim()
            ? entry.name.trim().slice(0, 60)
            : 'Group Chat',
        ownerId: entry.ownerId || uniqueMembers[0] || userId,
        memberIds: uniqueMembers,
        iconColor:
          typeof entry.iconColor === 'string' && entry.iconColor.trim()
            ? entry.iconColor.trim()
            : '#38bdf8',
        createdAt: Number(entry.createdAt) || 0,
        lastMessageAt: Number(entry.lastMessageAt) || Number(entry.createdAt) || 0,
        lastMessageText:
          typeof entry.lastMessageText === 'string' ? entry.lastMessageText : '',
        lastMessageSenderId: entry.lastMessageSenderId || '',
        lastMessageSenderName:
          typeof entry.lastMessageSenderName === 'string' ? entry.lastMessageSenderName : '',
      });
    }
    list.sort((a, b) => b.lastMessageAt - a.lastMessageAt);
    groupDms = list;
    emit();
  });

  return () => {
    unsubFriends();
    unsubIncoming();
    unsubOutgoing();
    unsubBlocked();
    unsubBlockedBy();
    unsubDms();
    unsubGroupDms();
  };
}

export async function sendFriendRequest(
  sender: UserProfile,
  target: UserProfile,
  ctx: SocialPermissionContext,
): Promise<{ ok: boolean; autoAccepted?: boolean; error?: string }> {
  const perm = computeFriendRequestPermission(sender, target, ctx);
  if (!perm.allowed) {
    return { ok: false, error: perm.reason || 'Cannot send friend request.' };
  }

  try {
    // Live-verify latest target profile & blocks before writing
    const [targetSnap, targetBlockedSnap] = await Promise.all([
      dbGet(dbRef(`users/${target.id}`)),
      dbGet(dbRef(`social/blocked/${target.id}/${sender.id}`)),
    ]);
    if (!targetSnap.exists()) {
      return { ok: false, error: 'User account no longer exists.' };
    }
    const freshTarget = normalizeUserProfile({
      ...(targetSnap.val() as Partial<UserProfile>),
      id: target.id,
    });
    const freshCheck = computeFriendRequestPermission(sender, freshTarget, {
      ...ctx,
      isBlockedByTarget: targetBlockedSnap.exists(),
    });
    if (!freshCheck.allowed) {
      return { ok: false, error: freshCheck.reason || 'Cannot send friend request.' };
    }

    const now = Date.now();
    // If target already sent an incoming request to sender, auto-accept!
    const existingIncoming = await dbGet(
      dbRef(`social/friendRequests/incoming/${sender.id}/${target.id}`),
    );
    if (existingIncoming.exists() || ctx.hasIncomingRequest) {
      await acceptFriendRequest(sender, target.id);
      return { ok: true, autoAccepted: true };
    }

    const reqPayload: FriendRequestRecord = {
      fromId: sender.id,
      toId: target.id,
      createdAt: now,
    };

    await dbUpdate(dbRef(), {
      [`social/friendRequests/incoming/${target.id}/${sender.id}`]: reqPayload,
      [`social/friendRequests/outgoing/${sender.id}/${target.id}`]: reqPayload,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not send friend request.';
    return { ok: false, error: msg };
  }
}

export async function acceptFriendRequest(
  actingUser: UserProfile,
  requesterId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!actingUser?.id || !requesterId) {
    return { ok: false, error: 'Invalid request.' };
  }
  const now = Date.now();
  try {
    await dbUpdate(dbRef(), {
      [`social/friends/${actingUser.id}/${requesterId}`]: {
        userId: requesterId,
        createdAt: now,
      },
      [`social/friends/${requesterId}/${actingUser.id}`]: {
        userId: actingUser.id,
        createdAt: now,
      },
      [`social/friendRequests/incoming/${actingUser.id}/${requesterId}`]: null,
      [`social/friendRequests/outgoing/${requesterId}/${actingUser.id}`]: null,
      [`social/friendRequests/incoming/${requesterId}/${actingUser.id}`]: null,
      [`social/friendRequests/outgoing/${actingUser.id}/${requesterId}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not accept friend request.';
    return { ok: false, error: msg };
  }
}

export async function declineFriendRequest(
  actingUser: UserProfile,
  requesterId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await dbUpdate(dbRef(), {
      [`social/friendRequests/incoming/${actingUser.id}/${requesterId}`]: null,
      [`social/friendRequests/outgoing/${requesterId}/${actingUser.id}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not decline friend request.';
    return { ok: false, error: msg };
  }
}

export async function cancelFriendRequest(
  actingUser: UserProfile,
  targetId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await dbUpdate(dbRef(), {
      [`social/friendRequests/incoming/${targetId}/${actingUser.id}`]: null,
      [`social/friendRequests/outgoing/${actingUser.id}/${targetId}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not cancel friend request.';
    return { ok: false, error: msg };
  }
}

export async function removeFriend(
  actingUser: UserProfile,
  friendId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await dbUpdate(dbRef(), {
      [`social/friends/${actingUser.id}/${friendId}`]: null,
      [`social/friends/${friendId}/${actingUser.id}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not remove friend.';
    return { ok: false, error: msg };
  }
}

export async function blockUser(
  actingUser: UserProfile,
  targetId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!actingUser?.id || !targetId || actingUser.id === targetId) {
    return { ok: false, error: 'Invalid user.' };
  }
  const now = Date.now();
  try {
    await dbUpdate(dbRef(), {
      [`social/blocked/${actingUser.id}/${targetId}`]: {
        userId: targetId,
        createdAt: now,
      },
      [`social/blockedBy/${targetId}/${actingUser.id}`]: true,
      [`social/friends/${actingUser.id}/${targetId}`]: null,
      [`social/friends/${targetId}/${actingUser.id}`]: null,
      [`social/friendRequests/incoming/${actingUser.id}/${targetId}`]: null,
      [`social/friendRequests/outgoing/${targetId}/${actingUser.id}`]: null,
      [`social/friendRequests/incoming/${targetId}/${actingUser.id}`]: null,
      [`social/friendRequests/outgoing/${actingUser.id}/${targetId}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not block user.';
    return { ok: false, error: msg };
  }
}

export async function unblockUser(
  actingUser: UserProfile,
  targetId: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await dbUpdate(dbRef(), {
      [`social/blocked/${actingUser.id}/${targetId}`]: null,
      [`social/blockedBy/${targetId}/${actingUser.id}`]: null,
    });
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not unblock user.';
    return { ok: false, error: msg };
  }
}

export async function openOrCreateDmThread(
  actingUser: UserProfile,
  peer: UserProfile,
): Promise<{ ok: boolean; dmId: string; error?: string }> {
  const dmId = getDmChannelId(actingUser.id, peer.id);
  const now = Date.now();
  try {
    const existingSnap = await dbGet(dbRef(`social/dms/${actingUser.id}/${dmId}`));
    if (existingSnap.exists()) {
      const existing = existingSnap.val() as Partial<DmThreadMeta>;
      if (existing.hidden) {
        await dbUpdate(dbRef(`social/dms/${actingUser.id}/${dmId}`), {
          hidden: false,
        });
      }
      return { ok: true, dmId };
    }

    const thread: DmThreadMeta = {
      dmId,
      peerId: peer.id,
      createdAt: now,
      lastMessageAt: now,
      lastMessageText: '',
      lastMessageSenderId: '',
      hidden: false,
    };
    await dbUpdate(dbRef(), {
      [`social/dms/${actingUser.id}/${dmId}`]: thread,
    });
    return { ok: true, dmId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not open direct message.';
    return { ok: false, dmId, error: msg };
  }
}

export async function hideDmThread(
  actingUserId: string,
  dmId: string,
): Promise<void> {
  if (!actingUserId || !dmId) return;
  try {
    await dbUpdate(dbRef(`social/dms/${actingUserId}/${dmId}`), {
      hidden: true,
    });
  } catch {
    // Ignore hide errors
  }
}

export async function recordDmMessageActivity(
  senderId: string,
  peerId: string,
  dmId: string,
  previewText: string,
): Promise<void> {
  if (!senderId || !peerId || !dmId) return;
  const now = Date.now();
  const cleanPreview = previewText.trim().slice(0, 140);
  try {
    await dbUpdate(dbRef(), {
      [`social/dms/${senderId}/${dmId}/dmId`]: dmId,
      [`social/dms/${senderId}/${dmId}/peerId`]: peerId,
      [`social/dms/${senderId}/${dmId}/lastMessageAt`]: now,
      [`social/dms/${senderId}/${dmId}/lastMessageText`]: cleanPreview,
      [`social/dms/${senderId}/${dmId}/lastMessageSenderId`]: senderId,
      [`social/dms/${senderId}/${dmId}/hidden`]: false,
      [`social/dms/${peerId}/${dmId}/dmId`]: dmId,
      [`social/dms/${peerId}/${dmId}/peerId`]: senderId,
      [`social/dms/${peerId}/${dmId}/lastMessageAt`]: now,
      [`social/dms/${peerId}/${dmId}/lastMessageText`]: cleanPreview,
      [`social/dms/${peerId}/${dmId}/lastMessageSenderId`]: senderId,
      [`social/dms/${peerId}/${dmId}/hidden`]: false,
    });
  } catch {
    // Ignore transient thread metadata update issues
  }
}

export async function markDmDelivered(
  dmId: string,
  userId: string,
  timestamp: number,
): Promise<void> {
  if (!dmId || !userId || !Number.isFinite(timestamp) || timestamp <= 0) return;
  try {
    await dbRunTransaction(dbRef(`dmReceipts/${dmId}/${userId}`), (raw) => {
      const curr =
        raw && typeof raw === 'object' ? (raw as Partial<DmReceiptState>) : {};
      const prevDelivered =
        typeof curr.lastDeliveredAt === 'number' && Number.isFinite(curr.lastDeliveredAt)
          ? curr.lastDeliveredAt
          : 0;
      const prevRead =
        typeof curr.lastReadAt === 'number' && Number.isFinite(curr.lastReadAt)
          ? curr.lastReadAt
          : 0;
      if (prevDelivered >= timestamp) {
        return undefined;
      }
      return {
        lastDeliveredAt: Math.max(prevDelivered, timestamp),
        lastReadAt: prevRead,
      };
    });
  } catch {
    // Ignore transient receipt sync issues
  }
}

export async function markDmRead(
  dmId: string,
  userId: string,
  timestamp: number,
): Promise<void> {
  if (!dmId || !userId || !Number.isFinite(timestamp) || timestamp <= 0) return;
  try {
    await dbRunTransaction(dbRef(`dmReceipts/${dmId}/${userId}`), (raw) => {
      const curr =
        raw && typeof raw === 'object' ? (raw as Partial<DmReceiptState>) : {};
      const prevDelivered =
        typeof curr.lastDeliveredAt === 'number' && Number.isFinite(curr.lastDeliveredAt)
          ? curr.lastDeliveredAt
          : 0;
      const prevRead =
        typeof curr.lastReadAt === 'number' && Number.isFinite(curr.lastReadAt)
          ? curr.lastReadAt
          : 0;
      if (prevRead >= timestamp && prevDelivered >= timestamp) {
        return undefined;
      }
      return {
        lastDeliveredAt: Math.max(prevDelivered, timestamp),
        lastReadAt: Math.max(prevRead, timestamp),
      };
    });
  } catch {
    // Ignore transient receipt sync issues
  }
}

export function subscribeToDmPeerReceipt(
  dmId: string,
  peerId: string,
  onChange: (receipt: DmReceiptState) => void,
): () => void {
  if (!dmId || !peerId) {
    onChange({ lastDeliveredAt: 0, lastReadAt: 0 });
    return () => {};
  }
  return dbOnValue(dbRef(`dmReceipts/${dmId}/${peerId}`), (snap) => {
    const raw = snap.exists() ? (snap.val() as Partial<DmReceiptState>) : null;
    const lastDeliveredAt =
      typeof raw?.lastDeliveredAt === 'number' && Number.isFinite(raw.lastDeliveredAt)
        ? raw.lastDeliveredAt
        : 0;
    const lastReadAt =
      typeof raw?.lastReadAt === 'number' && Number.isFinite(raw.lastReadAt)
        ? raw.lastReadAt
        : 0;
    onChange({
      lastDeliveredAt: Math.max(lastDeliveredAt, lastReadAt),
      lastReadAt,
    });
  });
}

const GROUP_DM_COLORS = [
  '#38bdf8',
  '#34d399',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#fb923c',
];

export const MAX_GROUP_DM_MEMBERS = 25;

export function buildDefaultGroupDmName(
  creator: UserProfile,
  otherMembers: UserProfile[],
): string {
  const names = [creator, ...otherMembers]
    .map((u) => (u.displayName || u.username || 'Member').trim())
    .filter(Boolean);
  if (names.length === 0) return 'Group Chat';
  if (names.length <= 3) return names.join(', ').slice(0, 60);
  return `${names.slice(0, 2).join(', ')} +${names.length - 2}`.slice(0, 60);
}

export async function createGroupDm(params: {
  creator: UserProfile;
  members: UserProfile[];
  name?: string;
}): Promise<{ ok: boolean; group?: GroupDmThread; error?: string }> {
  const { creator, members, name } = params;
  if (!creator?.id) {
    return { ok: false, error: 'You must be signed in to create a group DM.' };
  }

  const uniqueOthers = Array.from(
    new Map(
      members.filter((m) => m && m.id && m.id !== creator.id).map((m) => [m.id, m]),
    ).values(),
  );

  if (uniqueOthers.length < 1) {
    return { ok: false, error: 'Select at least 1 friend or member to start a group DM.' };
  }
  if (uniqueOthers.length + 1 > MAX_GROUP_DM_MEMBERS) {
    return {
      ok: false,
      error: `Group DMs support up to ${MAX_GROUP_DM_MEMBERS} members.`,
    };
  }

  const now = Date.now();
  const groupId = `gdm_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanName = (name ?? '').trim().slice(0, 60) || buildDefaultGroupDmName(creator, uniqueOthers);
  const memberIds = [creator.id, ...uniqueOthers.map((m) => m.id)];
  const iconColor = GROUP_DM_COLORS[Math.floor(Math.random() * GROUP_DM_COLORS.length)];

  const group: GroupDmThread = {
    groupId,
    name: cleanName,
    ownerId: creator.id,
    memberIds,
    iconColor,
    createdAt: now,
    lastMessageAt: now,
    lastMessageText: `${creator.displayName || creator.username} created the group`,
    lastMessageSenderId: '',
    lastMessageSenderName: '',
  };

  try {
    const updates: Record<string, unknown> = {
      [`social/groupDms/${groupId}`]: group,
    };
    for (const uid of memberIds) {
      updates[`social/userGroupDms/${uid}/${groupId}`] = {
        groupId,
        joinedAt: now,
      };
    }
    await dbUpdate(dbRef(), updates);
    return { ok: true, group };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not create group DM.',
    };
  }
}

export async function renameGroupDm(
  groupId: string,
  actingUserId: string,
  newName: string,
): Promise<{ ok: boolean; error?: string }> {
  const clean = newName.trim().slice(0, 60);
  if (!groupId || !actingUserId || !clean) {
    return { ok: false, error: 'Please enter a valid group name.' };
  }
  try {
    const snap = await dbGet(dbRef(`social/groupDms/${groupId}`));
    if (!snap.exists()) {
      return { ok: false, error: 'Group DM no longer exists.' };
    }
    const existing = snap.val() as Partial<GroupDmThread>;
    const memberIds = Array.isArray(existing.memberIds) ? existing.memberIds : [];
    if (!memberIds.includes(actingUserId)) {
      return { ok: false, error: 'You are not a member of this group DM.' };
    }
    await dbUpdate(dbRef(`social/groupDms/${groupId}`), {
      name: clean,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not rename group DM.',
    };
  }
}

export async function addMembersToGroupDm(
  groupId: string,
  actingUserId: string,
  newMemberIds: string[],
): Promise<{ ok: boolean; error?: string }> {
  if (!groupId || !actingUserId || newMemberIds.length === 0) {
    return { ok: false, error: 'Select at least one member to add.' };
  }
  try {
    const snap = await dbGet(dbRef(`social/groupDms/${groupId}`));
    if (!snap.exists()) {
      return { ok: false, error: 'Group DM not found.' };
    }
    const existing = snap.val() as Partial<GroupDmThread>;
    const currIds = Array.isArray(existing.memberIds) ? existing.memberIds : [];
    if (!currIds.includes(actingUserId)) {
      return { ok: false, error: 'Only group members can add people.' };
    }
    const merged = Array.from(new Set([...currIds, ...newMemberIds]));
    if (merged.length > MAX_GROUP_DM_MEMBERS) {
      return {
        ok: false,
        error: `Group DMs support up to ${MAX_GROUP_DM_MEMBERS} members.`,
      };
    }
    const now = Date.now();
    const updates: Record<string, unknown> = {
      [`social/groupDms/${groupId}/memberIds`]: merged,
    };
    for (const uid of newMemberIds) {
      if (!currIds.includes(uid)) {
        updates[`social/userGroupDms/${uid}/${groupId}`] = {
          groupId,
          joinedAt: now,
        };
      }
    }
    await dbUpdate(dbRef(), updates);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not add members.',
    };
  }
}

export async function removeOrLeaveGroupDm(
  groupId: string,
  actingUserId: string,
  targetUserId: string,
): Promise<{ ok: boolean; dissolved?: boolean; error?: string }> {
  if (!groupId || !actingUserId || !targetUserId) {
    return { ok: false, error: 'Invalid group action.' };
  }
  try {
    const snap = await dbGet(dbRef(`social/groupDms/${groupId}`));
    if (!snap.exists()) {
      return { ok: true, dissolved: true };
    }
    const existing = snap.val() as Partial<GroupDmThread>;
    const currIds = Array.isArray(existing.memberIds) ? existing.memberIds : [];
    const isSelf = actingUserId === targetUserId;
    if (!isSelf && existing.ownerId !== actingUserId) {
      return { ok: false, error: 'Only the group creator can remove other members.' };
    }

    const nextIds = currIds.filter((id) => id !== targetUserId);
    const updates: Record<string, unknown> = {
      [`social/userGroupDms/${targetUserId}/${groupId}`]: null,
    };

    if (nextIds.length === 0) {
      updates[`social/groupDms/${groupId}`] = null;
      await dbUpdate(dbRef(), updates);
      return { ok: true, dissolved: true };
    }

    updates[`social/groupDms/${groupId}/memberIds`] = nextIds;
    if (existing.ownerId === targetUserId) {
      updates[`social/groupDms/${groupId}/ownerId`] = nextIds[0];
    }
    await dbUpdate(dbRef(), updates);
    return { ok: true, dissolved: false };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update group membership.',
    };
  }
}

export async function recordGroupDmMessageActivity(
  sender: UserProfile,
  groupId: string,
  previewText: string,
): Promise<void> {
  if (!sender?.id || !groupId) return;
  const now = Date.now();
  const cleanPreview = previewText.trim().slice(0, 140);
  try {
    await dbUpdate(dbRef(`social/groupDms/${groupId}`), {
      lastMessageAt: now,
      lastMessageText: cleanPreview,
      lastMessageSenderId: sender.id,
      lastMessageSenderName: sender.displayName || sender.username || 'Member',
    });
  } catch {
    // Ignore transient group metadata errors
  }
}
