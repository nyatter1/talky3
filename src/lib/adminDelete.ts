import { dbGet, dbRef, dbUpdate } from './rtdb';
import { isAdminUser, isSuperAdmin } from './badges';
import { recordAdminLog } from './adminLogs';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { DEFAULT_SERVER_ID, isTalkyHqName } from './servers';
import type { UserProfile } from './storage';

function toSafeRtdbKey(value: string): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/%/g, '_25')
    .replace(/\./g, ',')
    .replace(/#/g, '_23')
    .replace(/\$/g, '_24')
    .replace(/\[/g, '_5B')
    .replace(/\]/g, '_5D')
    .replace(/\//g, '_2F');
}

function collectProfileMediaUrls(raw: Partial<UserProfile> | null | undefined, out: Set<string>) {
  if (!raw || typeof raw !== 'object') return;
  if (typeof raw.avatarUrl === 'string' && raw.avatarUrl.trim()) out.add(raw.avatarUrl.trim());
  if (typeof raw.bannerUrl === 'string' && raw.bannerUrl.trim()) out.add(raw.bannerUrl.trim());
  if (typeof raw.profileBgUrl === 'string' && raw.profileBgUrl.trim()) out.add(raw.profileBgUrl.trim());
  if (typeof raw.profileMusicUrl === 'string' && raw.profileMusicUrl.trim()) {
    out.add(raw.profileMusicUrl.trim());
  }
  if (Array.isArray(raw.profileGallery)) {
    for (const item of raw.profileGallery) {
      if (item && typeof item.url === 'string' && item.url.trim()) {
        out.add(item.url.trim());
      }
    }
  }
}

async function applyMultiPathUpdateChunked(
  updates: Record<string, unknown>,
  chunkSize = 400,
): Promise<void> {
  const entries = Object.entries(updates);
  if (entries.length === 0) return;
  if (entries.length <= chunkSize) {
    await dbUpdate(dbRef(), updates);
    return;
  }
  for (let i = 0; i < entries.length; i += chunkSize) {
    const sliceObj: Record<string, unknown> = {};
    for (const [k, v] of entries.slice(i, i + chunkSize)) {
      sliceObj[k] = v;
    }
    await dbUpdate(dbRef(), sliceObj);
  }
}

/**
 * Instant, zero-confirmation full database + bot wipe for any user or bot account.
 * Authorized strictly for platform Admins / Developer.
 * Also wipes all bots owned by the target user, server memberships, messages, DMs, social links,
 * guestbook notes, profile views, art projects, custom accessories, duels, and auth indexes.
 */
export async function adminInstantDeleteAccountAndData(
  actingUser: UserProfile | null | undefined,
  targetUser: Pick<
    UserProfile,
    'id' | 'username' | 'displayName' | 'email' | 'isBot' | 'botOwnerId'
  > | null | undefined,
): Promise<{
  ok: boolean;
  wipedIds?: string[];
  deletedBotCount?: number;
  error?: string;
}> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Unauthorized: admin access required.' };
  }
  if (!targetUser?.id) {
    return { ok: false, error: 'Target account not found.' };
  }
  if (targetUser.id === actingUser!.id) {
    return { ok: false, error: 'Cannot delete your currently signed-in account.' };
  }
  if (isSuperAdmin(targetUser)) {
    return { ok: false, error: 'The primary Super Admin account cannot be deleted.' };
  }

  try {
    const [
      usersSnap,
      serversSnap,
      socialSnap,
      badgesSnap,
      badgeAppsSnap,
      customAccSnap,
      guestbookSnap,
      duelsSnap,
      bugReportsSnap,
      suggestionsSnap,
      indexSnap,
      voiceRoomsSnap,
      botInteractionsSnap,
      messagesSnap,
    ] = await Promise.all([
      dbGet(dbRef('users')).catch(() => null),
      dbGet(dbRef('servers')).catch(() => null),
      dbGet(dbRef('social')).catch(() => null),
      dbGet(dbRef('badges')).catch(() => null),
      dbGet(dbRef('badgeApplications')).catch(() => null),
      dbGet(dbRef('customAccessories')).catch(() => null),
      dbGet(dbRef('guestbook')).catch(() => null),
      dbGet(dbRef('duels')).catch(() => null),
      dbGet(dbRef('bugReports')).catch(() => null),
      dbGet(dbRef('suggestions')).catch(() => null),
      dbGet(dbRef('index')).catch(() => null),
      dbGet(dbRef('voiceRooms')).catch(() => null),
      dbGet(dbRef('botInteractions')).catch(() => null),
      dbGet(dbRef('messages')).catch(() => null),
    ]);

    const usersMap = usersSnap?.exists()
      ? (usersSnap.val() as Record<string, Partial<UserProfile> | undefined>)
      : {};

    const idsToWipe = new Set<string>([targetUser.id]);
    let deletedBotCount = targetUser.isBot ? 1 : 0;

    // Also wipe every bot owned by this user
    for (const [uid, raw] of Object.entries(usersMap)) {
      if (!raw || typeof raw !== 'object') continue;
      if (raw.isBot && raw.botOwnerId === targetUser.id && !idsToWipe.has(uid)) {
        idsToWipe.add(uid);
        deletedBotCount += 1;
      }
    }

    const mediaUrlsToClean = new Set<string>();
    const updates: Record<string, unknown> = {};

    for (const uid of idsToWipe) {
      const profile = usersMap[uid];
      collectProfileMediaUrls(profile, mediaUrlsToClean);

      updates[`users/${uid}`] = null;
      updates[`auth/${uid}`] = null;
      updates[`presence/${uid}`] = null;
      updates[`platformAdmins/${uid}`] = null;
      updates[`profileViews/${uid}`] = null;
      updates[`guestbook/${uid}`] = null;
      updates[`artStudioProjects/${uid}`] = null;
      updates[`botScripts/${uid}`] = null;
      updates[`botReactionRoles/${uid}`] = null;
      updates[`botStorage/${uid}`] = null;
      updates[`botLocks/${uid}`] = null;

      const uname = profile?.username || (uid === targetUser.id ? targetUser.username : '');
      const uemail = profile?.email || (uid === targetUser.id ? targetUser.email : '');
      if (uname) updates[`index/byUsername/${toSafeRtdbKey(uname)}`] = null;
      if (uemail) updates[`index/byEmail/${toSafeRtdbKey(uemail)}`] = null;
    }

    // Clean index/byUsername, index/byEmail, index/byIp
    if (indexSnap?.exists()) {
      const idxRoot = indexSnap.val() as {
        byUsername?: Record<string, unknown>;
        byEmail?: Record<string, unknown>;
        byIp?: Record<string, Record<string, unknown>>;
      };
      if (idxRoot.byUsername && typeof idxRoot.byUsername === 'object') {
        for (const [k, v] of Object.entries(idxRoot.byUsername)) {
          const mappedId =
            typeof v === 'string'
              ? v
              : v && typeof v === 'object' && 'userId' in v
                ? String((v as { userId?: unknown }).userId || '')
                : '';
          if (idsToWipe.has(mappedId)) {
            updates[`index/byUsername/${k}`] = null;
          }
        }
      }
      if (idxRoot.byEmail && typeof idxRoot.byEmail === 'object') {
        for (const [k, v] of Object.entries(idxRoot.byEmail)) {
          const mappedId =
            typeof v === 'string'
              ? v
              : v && typeof v === 'object' && 'userId' in v
                ? String((v as { userId?: unknown }).userId || '')
                : '';
          if (idsToWipe.has(mappedId)) {
            updates[`index/byEmail/${k}`] = null;
          }
        }
      }
      if (idxRoot.byIp && typeof idxRoot.byIp === 'object') {
        for (const [ipHash, uidMap] of Object.entries(idxRoot.byIp)) {
          if (!uidMap || typeof uidMap !== 'object') continue;
          for (const uid of idsToWipe) {
            if (uid in uidMap) {
              updates[`index/byIp/${ipHash}/${uid}`] = null;
            }
          }
        }
      }
    }

    // Clean servers (delete personal servers owned by target user; remove membership/roles from all others)
    const deletedServerIds = new Set<string>();
    if (serversSnap?.exists()) {
      const serversMap = serversSnap.val() as Record<
        string,
        { ownerId?: string; name?: string } | undefined
      >;
      for (const [srvId, srv] of Object.entries(serversMap)) {
        if (!srv || typeof srv !== 'object') continue;
        if (
          srv.ownerId &&
          idsToWipe.has(srv.ownerId) &&
          srvId !== DEFAULT_SERVER_ID &&
          !isTalkyHqName(srv.name)
        ) {
          deletedServerIds.add(srvId);
          updates[`servers/${srvId}`] = null;
          updates[`messages/${srvId}`] = null;
          updates[`voiceRooms/${srvId}`] = null;
          updates[`botInteractions/${srvId}`] = null;
          continue;
        }
        for (const uid of idsToWipe) {
          updates[`servers/${srvId}/members/${uid}`] = null;
          updates[`servers/${srvId}/memberRoles/${uid}`] = null;
          updates[`servers/${srvId}/memberNicknames/${uid}`] = null;
          updates[`servers/${srvId}/memberTimeouts/${uid}`] = null;
          updates[`servers/${srvId}/bannedUsers/${uid}`] = null;
          updates[`servers/${srvId}/onboardingProgress/${uid}`] = null;
        }
      }
    }

    // Clean active voice rooms
    if (voiceRoomsSnap?.exists()) {
      const voiceMap = voiceRoomsSnap.val() as Record<
        string,
        Record<
          string,
          {
            participants?: Record<string, unknown>;
            signals?: Record<string, unknown>;
          }
        >
      >;
      for (const [srvId, chMap] of Object.entries(voiceMap)) {
        if (deletedServerIds.has(srvId) || !chMap || typeof chMap !== 'object') continue;
        for (const [chId, chData] of Object.entries(chMap)) {
          if (!chData || typeof chData !== 'object') continue;
          for (const uid of idsToWipe) {
            if (chData.participants && uid in chData.participants) {
              updates[`voiceRooms/${srvId}/${chId}/participants/${uid}`] = null;
            }
            if (chData.signals && uid in chData.signals) {
              updates[`voiceRooms/${srvId}/${chId}/signals/${uid}`] = null;
            }
          }
        }
      }
    }

    // Clean botInteractions
    if (botInteractionsSnap?.exists()) {
      const biMap = botInteractionsSnap.val() as Record<
        string,
        Record<string, { botId?: string; userId?: string }>
      >;
      for (const [srvId, intMap] of Object.entries(biMap)) {
        if (deletedServerIds.has(srvId) || !intMap || typeof intMap !== 'object') continue;
        for (const [intId, rec] of Object.entries(intMap)) {
          if (!rec || typeof rec !== 'object') continue;
          if (
            (rec.botId && idsToWipe.has(rec.botId)) ||
            (rec.userId && idsToWipe.has(rec.userId))
          ) {
            updates[`botInteractions/${srvId}/${intId}`] = null;
          }
        }
      }
    }

    // Clean social (friends, requests, blocks, DMs, Group DMs)
    const wipedDmIds = new Set<string>();
    if (socialSnap?.exists()) {
      const social = socialSnap.val() as {
        friends?: Record<string, Record<string, unknown>>;
        friendRequests?: {
          incoming?: Record<string, Record<string, unknown>>;
          outgoing?: Record<string, Record<string, unknown>>;
        };
        blocked?: Record<string, Record<string, unknown>>;
        blockedBy?: Record<string, Record<string, unknown>>;
        dms?: Record<string, Record<string, { peerId?: string }>>;
        groupDms?: Record<string, { memberIds?: string[] }>;
      };

      for (const uid of idsToWipe) {
        updates[`social/friends/${uid}`] = null;
        updates[`social/friendRequests/incoming/${uid}`] = null;
        updates[`social/friendRequests/outgoing/${uid}`] = null;
        updates[`social/blocked/${uid}`] = null;
        updates[`social/blockedBy/${uid}`] = null;
        updates[`social/dms/${uid}`] = null;
      }

      const cleanPeerNested = (
        basePath: string,
        mapObj?: Record<string, Record<string, unknown>>,
      ) => {
        if (!mapObj || typeof mapObj !== 'object') return;
        for (const [peerId, inner] of Object.entries(mapObj)) {
          if (idsToWipe.has(peerId) || !inner || typeof inner !== 'object') continue;
          for (const uid of idsToWipe) {
            if (uid in inner) {
              updates[`${basePath}/${peerId}/${uid}`] = null;
            }
          }
        }
      };

      cleanPeerNested('social/friends', social.friends);
      cleanPeerNested('social/friendRequests/incoming', social.friendRequests?.incoming);
      cleanPeerNested('social/friendRequests/outgoing', social.friendRequests?.outgoing);
      cleanPeerNested('social/blocked', social.blocked);
      cleanPeerNested('social/blockedBy', social.blockedBy);

      if (social.dms && typeof social.dms === 'object') {
        for (const [ownerUid, dmMap] of Object.entries(social.dms)) {
          if (!dmMap || typeof dmMap !== 'object') continue;
          for (const [dmId, meta] of Object.entries(dmMap)) {
            if (
              idsToWipe.has(ownerUid) ||
              (meta?.peerId && idsToWipe.has(meta.peerId))
            ) {
              wipedDmIds.add(dmId);
              updates[`social/dms/${ownerUid}/${dmId}`] = null;
              updates[`dmReceipts/${dmId}`] = null;
              updates[`messages/dm/${dmId}`] = null;
            }
          }
        }
      }

      if (social.groupDms && typeof social.groupDms === 'object') {
        for (const [groupId, grp] of Object.entries(social.groupDms)) {
          if (!grp || !Array.isArray(grp.memberIds)) continue;
          if (grp.memberIds.some((id) => idsToWipe.has(id))) {
            const remaining = grp.memberIds.filter((id) => !idsToWipe.has(id));
            if (remaining.length === 0) {
              updates[`social/groupDms/${groupId}`] = null;
              updates[`messages/dm/${groupId}`] = null;
              updates[`messages/group/${groupId}`] = null;
            } else {
              updates[`social/groupDms/${groupId}/memberIds`] = remaining;
            }
          }
        }
      }
    }

    // Clean guestbook notes authored by wiped accounts
    if (guestbookSnap?.exists()) {
      const gbMap = guestbookSnap.val() as Record<
        string,
        Record<string, { authorId?: string }>
      >;
      for (const [profileUid, notes] of Object.entries(gbMap)) {
        if (idsToWipe.has(profileUid) || !notes || typeof notes !== 'object') continue;
        for (const [noteId, note] of Object.entries(notes)) {
          if (note?.authorId && idsToWipe.has(note.authorId)) {
            updates[`guestbook/${profileUid}/${noteId}`] = null;
          }
        }
      }
    }

    // Clean badges assignedUserIds
    if (badgesSnap?.exists()) {
      const bMap = badgesSnap.val() as Record<string, { assignedUserIds?: unknown }>;
      for (const [badgeId, b] of Object.entries(bMap)) {
        if (!b || !Array.isArray(b.assignedUserIds)) continue;
        const filtered = b.assignedUserIds.filter(
          (id): id is string => typeof id === 'string' && !idsToWipe.has(id),
        );
        if (filtered.length !== b.assignedUserIds.length) {
          updates[`badges/${badgeId}/assignedUserIds`] = filtered;
        }
      }
    }

    // Clean badge applications
    if (badgeAppsSnap?.exists()) {
      const apps = badgeAppsSnap.val() as Record<string, { userId?: string }>;
      for (const [appId, app] of Object.entries(apps)) {
        if (app?.userId && idsToWipe.has(app.userId)) {
          updates[`badgeApplications/${appId}`] = null;
        }
      }
    }

    // Clean custom accessories created by wiped accounts
    if (customAccSnap?.exists()) {
      const accMap = customAccSnap.val() as Record<
        string,
        { creatorId?: string; assetUrl?: string }
      >;
      for (const [accId, acc] of Object.entries(accMap)) {
        if (acc?.creatorId && idsToWipe.has(acc.creatorId)) {
          updates[`customAccessories/${accId}`] = null;
          if (acc.assetUrl) mediaUrlsToClean.add(acc.assetUrl);
        }
      }
    }

    // Clean duels
    if (duelsSnap?.exists()) {
      const duelsMap = duelsSnap.val() as Record<
        string,
        { challengerId?: string; opponentId?: string }
      >;
      for (const [duelId, duel] of Object.entries(duelsMap)) {
        if (
          (duel?.challengerId && idsToWipe.has(duel.challengerId)) ||
          (duel?.opponentId && idsToWipe.has(duel.opponentId))
        ) {
          updates[`duels/${duelId}`] = null;
        }
      }
    }

    // Clean feedback submissions
    if (bugReportsSnap?.exists()) {
      const brMap = bugReportsSnap.val() as Record<string, { userId?: string }>;
      for (const [id, rep] of Object.entries(brMap)) {
        if (rep?.userId && idsToWipe.has(rep.userId)) {
          updates[`bugReports/${id}`] = null;
        }
      }
    }
    if (suggestionsSnap?.exists()) {
      const sgMap = suggestionsSnap.val() as Record<string, { userId?: string }>;
      for (const [id, sg] of Object.entries(sgMap)) {
        if (sg?.userId && idsToWipe.has(sg.userId)) {
          updates[`suggestions/${id}`] = null;
        }
      }
    }

    // Clean messages authored by wiped accounts across channels
    if (messagesSnap?.exists()) {
      const msgRoot = messagesSnap.val() as Record<
        string,
        Record<string, Record<string, { authorId?: string }>>
      >;
      for (const [srvId, chMap] of Object.entries(msgRoot)) {
        if (deletedServerIds.has(srvId)) continue;
        if (srvId === 'dm' || srvId === 'group') {
          if (chMap && typeof chMap === 'object') {
            for (const [threadId, msgs] of Object.entries(chMap)) {
              if (wipedDmIds.has(threadId) || !msgs || typeof msgs !== 'object') continue;
              for (const [msgId, msg] of Object.entries(msgs)) {
                if (msg?.authorId && idsToWipe.has(msg.authorId)) {
                  updates[`messages/${srvId}/${threadId}/${msgId}`] = null;
                }
              }
            }
          }
          continue;
        }
        if (!chMap || typeof chMap !== 'object') continue;
        for (const [chId, msgs] of Object.entries(chMap)) {
          if (!msgs || typeof msgs !== 'object') continue;
          for (const [msgId, msg] of Object.entries(msgs)) {
            if (msg?.authorId && idsToWipe.has(msg.authorId)) {
              updates[`messages/${srvId}/${chId}/${msgId}`] = null;
            }
          }
        }
      }
    }

    await applyMultiPathUpdateChunked(updates);

    for (const url of mediaUrlsToClean) {
      removeMediaFromRegistryAndCloudinary(url).catch(() => {});
    }

    await recordAdminLog({
      category: 'admin',
      action: targetUser.isBot
        ? `Instantly wiped bot @${targetUser.username} (${targetUser.displayName || targetUser.username})`
        : `Instantly wiped user @${targetUser.username} + ${deletedBotCount} bot(s) from database`,
      actor: actingUser!,
      targetId: targetUser.id,
      targetName: `${targetUser.displayName || targetUser.username} (@${targetUser.username})`,
      details: `${idsToWipe.size} account(s) wiped`,
    }).catch(() => {});

    return {
      ok: true,
      wipedIds: Array.from(idsToWipe),
      deletedBotCount,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to wipe account from database.',
    };
  }
}
