import { dbGet, dbOnValue, dbPush, dbRef, dbRunTransaction, dbSet } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';
import { isSuperAdmin } from './badges';
import { recordAdminLog } from './adminLogs';
import {
  EMPTY_MINIGAME_STATS,
  MINIGAME_DISPLAY_NAMES,
  normalizeMinigameStats,
  type MinigameId,
  type UserMinigameStats,
} from './minigames';

export const CHEAT_TOKEN_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days
export const CHEAT_TOKEN_CLAWBACK_RATIO = 0.8; // 80% lost on expiration
export const CHEAT_TOKEN_DAILY_SHARD_LIMIT = 100_000;
export const CHEAT_ANNOUNCEMENT_TTL_MS = 18_000;

export type CheatTokenAnnouncementSource =
  | 'drop'
  | 'developer_code'
  | 'admin_grant';

export interface CheatTokenAnnouncement {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  game?: MinigameId | null;
  gameName?: string | null;
  source: CheatTokenAnnouncementSource;
  createdAt: number;
  expiresAt: number;
}

export function getCheatTokenDayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

export function isDeveloperCheatUser(
  user: Partial<Pick<UserProfile, 'email'>> | null | undefined,
): boolean {
  if (!user?.email) return false;
  return isSuperAdmin({ email: user.email });
}

export function getEffectiveCheatTokenExpiresAt(
  user:
    | Partial<
        Pick<
          UserProfile,
          'email' | 'cheatTokens' | 'cheatTokenUnlockedAt' | 'cheatTokenExpiresAt'
        >
      >
    | null
    | undefined,
): number | null {
  if (!user) return null;
  if (isDeveloperCheatUser(user)) return null;
  if ((user.cheatTokens ?? 0) <= 0) return null;
  if (
    typeof user.cheatTokenExpiresAt === 'number' &&
    Number.isFinite(user.cheatTokenExpiresAt) &&
    user.cheatTokenExpiresAt > 0
  ) {
    return user.cheatTokenExpiresAt;
  }
  if (
    typeof user.cheatTokenUnlockedAt === 'number' &&
    Number.isFinite(user.cheatTokenUnlockedAt) &&
    user.cheatTokenUnlockedAt > 0
  ) {
    return user.cheatTokenUnlockedAt + CHEAT_TOKEN_DURATION_MS;
  }
  return null;
}

export function hasActiveCheatToken(
  user:
    | Partial<
        Pick<
          UserProfile,
          'email' | 'cheatTokens' | 'cheatTokenUnlockedAt' | 'cheatTokenExpiresAt'
        >
      >
    | null
    | undefined,
  now = Date.now(),
): boolean {
  if (!user) return false;
  if (isDeveloperCheatUser(user)) return true;
  if ((user.cheatTokens ?? 0) <= 0) return false;
  const expiresAt = getEffectiveCheatTokenExpiresAt(user);
  if (expiresAt === null) {
    // Legacy token without timestamp yet: active until settled
    return true;
  }
  return now < expiresAt;
}

export function getCheatTokenRemainingDailyLimit(
  user:
    | Partial<Pick<UserProfile, 'cheatTokenDailyDate' | 'cheatTokenDailyUsed'>>
    | null
    | undefined,
  now = Date.now(),
): {
  dateKey: string;
  usedToday: number;
  remainingToday: number;
  dailyLimit: number;
} {
  const dateKey = getCheatTokenDayKey(now);
  const usedToday =
    user?.cheatTokenDailyDate === dateKey &&
    typeof user.cheatTokenDailyUsed === 'number' &&
    Number.isFinite(user.cheatTokenDailyUsed)
      ? Math.max(0, Math.floor(user.cheatTokenDailyUsed))
      : 0;
  return {
    dateKey,
    usedToday,
    remainingToday: Math.max(0, CHEAT_TOKEN_DAILY_SHARD_LIMIT - usedToday),
    dailyLimit: CHEAT_TOKEN_DAILY_SHARD_LIMIT,
  };
}

export async function publishCheatTokenAnnouncement(params: {
  userId: string;
  username: string;
  displayName?: string;
  game?: MinigameId | null;
  source: CheatTokenAnnouncementSource;
  createdAt?: number;
}): Promise<void> {
  const now = params.createdAt ?? Date.now();
  const gameName = params.game ? MINIGAME_DISPLAY_NAMES[params.game] ?? null : null;
  const id = `ct_alert_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const payload: CheatTokenAnnouncement = {
    id,
    userId: params.userId,
    username: (params.username || 'player').replace(/^@+/, ''),
    displayName: (params.displayName || params.username || 'Player').slice(0, 60),
    game: params.game ?? null,
    gameName,
    source: params.source,
    createdAt: now,
    expiresAt: now + CHEAT_ANNOUNCEMENT_TTL_MS,
  };

  try {
    await dbSet(dbRef('cheatTokens/latestAnnouncement'), payload);
  } catch {
    // Non-critical announcement broadcast
  }
}

export function subscribeToGlobalCheatTokenAnnouncement(
  onChange: (announcement: CheatTokenAnnouncement | null) => void,
): () => void {
  return dbOnValue(dbRef('cheatTokens/latestAnnouncement'), (snap) => {
    if (!snap.exists()) {
      onChange(null);
      return;
    }
    const raw = snap.val() as Partial<CheatTokenAnnouncement> | null;
    if (!raw || typeof raw !== 'object' || !raw.id || !raw.username) {
      onChange(null);
      return;
    }
    const createdAt =
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : 0;
    const expiresAt =
      typeof raw.expiresAt === 'number' && Number.isFinite(raw.expiresAt)
        ? raw.expiresAt
        : createdAt + CHEAT_ANNOUNCEMENT_TTL_MS;

    onChange({
      id: String(raw.id),
      userId: String(raw.userId || ''),
      username: String(raw.username || 'player'),
      displayName: String(raw.displayName || raw.username || 'Player'),
      game: (raw.game as MinigameId | null | undefined) ?? null,
      gameName: raw.gameName ? String(raw.gameName) : null,
      source:
        raw.source === 'developer_code' || raw.source === 'admin_grant'
          ? raw.source
          : 'drop',
      createdAt,
      expiresAt,
    });
  });
}

const settlingUsersInFlight = new Set<string>();

export async function settleExpiredCheatTokenIfNeeded(
  user: UserProfile,
): Promise<{
  settled: boolean;
  clawbackAmount: number;
  user: UserProfile;
}> {
  if (!user?.id || isDeveloperCheatUser(user)) {
    return { settled: false, clawbackAmount: 0, user };
  }

  const now = Date.now();
  const exp = getEffectiveCheatTokenExpiresAt(user);
  if (!exp || now < exp || (user.cheatTokens ?? 0) <= 0) {
    return { settled: false, clawbackAmount: 0, user };
  }

  if (settlingUsersInFlight.has(user.id)) {
    return { settled: false, clawbackAmount: 0, user };
  }
  settlingUsersInFlight.add(user.id);

  try {
    await dbGet(dbRef(`users/${user.id}`)).catch(() => null);
    let clawbackApplied = 0;
    let didSettle = false;

    const tx = await dbRunTransaction(dbRef(`users/${user.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : user;
      if (isDeveloperCheatUser(baseObj)) return undefined;

      const tokens =
        typeof baseObj.cheatTokens === 'number' && Number.isFinite(baseObj.cheatTokens)
          ? Math.max(0, Math.floor(baseObj.cheatTokens))
          : 0;
      const baseExp = getEffectiveCheatTokenExpiresAt(baseObj);
      if (tokens <= 0 || !baseExp || now < baseExp) {
        return undefined;
      }

      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      const cheated =
        typeof baseObj.cheatTokenCheatedShards === 'number' &&
        Number.isFinite(baseObj.cheatTokenCheatedShards)
          ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
          : 0;
      const clawback = Math.floor(cheated * CHEAT_TOKEN_CLAWBACK_RATIO);
      const nextStars = Math.max(0, currStars - clawback);

      clawbackApplied = clawback;
      didSettle = true;

      return {
        ...baseObj,
        stars: nextStars,
        cheatTokens: 0,
        cheatTokenUnlockedAt: null,
        cheatTokenExpiresAt: null,
        cheatTokenCheatedShards: 0,
        cheatTokenDailyDate: null,
        cheatTokenDailyUsed: 0,
        cheatTokenLastClawbackAmount: clawback,
        cheatTokenLastClawbackAt: now,
        updatedAt: now,
      };
    });

    if (!tx.committed || !didSettle) {
      return { settled: false, clawbackAmount: 0, user };
    }

    const committedRaw =
      tx.value && typeof tx.value === 'object'
        ? (tx.value as Partial<UserProfile>)
        : {};
    const updatedUser = normalizeUserProfile({
      ...user,
      ...committedRaw,
      id: user.id,
    });
    syncUserProfileLocalCache(updatedUser);

    return {
      settled: true,
      clawbackAmount: clawbackApplied,
      user: updatedUser,
    };
  } catch {
    return { settled: false, clawbackAmount: 0, user };
  } finally {
    settlingUsersInFlight.delete(user.id);
  }
}

export async function cheatGiveShards(
  actingUser: UserProfile,
  rawAmount: number,
): Promise<{
  ok: boolean;
  added: number;
  user?: UserProfile;
  error?: string;
}> {
  if (!actingUser?.id) {
    return { ok: false, added: 0, error: 'You must be signed in.' };
  }

  const isDev = isDeveloperCheatUser(actingUser);
  const amount = Math.floor(Number(rawAmount));
  if (!Number.isFinite(amount) || amount < 1) {
    return {
      ok: false,
      added: 0,
      error: 'Enter at least 1 Shard.',
    };
  }

  if (!isDev) {
    const settlement = await settleExpiredCheatTokenIfNeeded(actingUser);
    const activeUser = settlement.user;
    if (settlement.settled || !hasActiveCheatToken(activeUser)) {
      return {
        ok: false,
        added: 0,
        user: activeUser,
        error: settlement.settled
          ? `Your 3-day Cheat Token expired. ${settlement.clawbackAmount.toLocaleString()} cheated Shards (80%) were deducted.`
          : 'You need an active Cheat Token to use the Cheat Menu.',
      };
    }

    if (amount > CHEAT_TOKEN_DAILY_SHARD_LIMIT) {
      return {
        ok: false,
        added: 0,
        error: `Cheat Token users can claim up to ${CHEAT_TOKEN_DAILY_SHARD_LIMIT.toLocaleString()} Shards per day.`,
      };
    }
  } else if (amount > 1_000_000_000) {
    return {
      ok: false,
      added: 0,
      error: 'Maximum single grant is 1,000,000,000 Shards.',
    };
  }

  const now = Date.now();
  const today = getCheatTokenDayKey(now);

  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);

    let rejectionReason = '';

    const tx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      rejectionReason = '';
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;

      if (isDeveloperCheatUser(baseObj)) {
        return {
          ...baseObj,
          stars: currStars + amount,
          updatedAt: now,
        };
      }

      const tokens =
        typeof baseObj.cheatTokens === 'number' && Number.isFinite(baseObj.cheatTokens)
          ? Math.max(0, Math.floor(baseObj.cheatTokens))
          : 0;
      const exp = getEffectiveCheatTokenExpiresAt(baseObj);
      if (tokens <= 0 || (exp !== null && now >= exp)) {
        rejectionReason = 'Your 3-day Cheat Token has expired.';
        return undefined;
      }

      const prevUsed =
        baseObj.cheatTokenDailyDate === today &&
        typeof baseObj.cheatTokenDailyUsed === 'number' &&
        Number.isFinite(baseObj.cheatTokenDailyUsed)
          ? Math.max(0, Math.floor(baseObj.cheatTokenDailyUsed))
          : 0;
      const remaining = Math.max(0, CHEAT_TOKEN_DAILY_SHARD_LIMIT - prevUsed);
      if (amount > remaining) {
        rejectionReason =
          remaining <= 0
            ? `Daily limit reached (${CHEAT_TOKEN_DAILY_SHARD_LIMIT.toLocaleString()}/${CHEAT_TOKEN_DAILY_SHARD_LIMIT.toLocaleString()} used today). Try again tomorrow.`
            : `Only ${remaining.toLocaleString()} Shards remaining in today's 100,000 daily Cheat Token limit.`;
        return undefined;
      }

      const prevCheated =
        typeof baseObj.cheatTokenCheatedShards === 'number' &&
        Number.isFinite(baseObj.cheatTokenCheatedShards)
          ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
          : 0;

      return {
        ...baseObj,
        stars: currStars + amount,
        cheatTokenCheatedShards: prevCheated + amount,
        cheatTokenDailyDate: today,
        cheatTokenDailyUsed: prevUsed + amount,
        cheatTokenExpiresAt: exp ?? now + CHEAT_TOKEN_DURATION_MS,
        updatedAt: now,
      };
    });

    if (!tx.committed) {
      return {
        ok: false,
        added: 0,
        error: rejectionReason || 'Could not credit Shards right now.',
      };
    }

    const committedRaw =
      tx.value && typeof tx.value === 'object'
        ? (tx.value as Partial<UserProfile>)
        : {};
    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...committedRaw,
      id: actingUser.id,
    });
    syncUserProfileLocalCache(updatedUser);

    return {
      ok: true,
      added: amount,
      user: updatedUser,
    };
  } catch (err) {
    return {
      ok: false,
      added: 0,
      error: err instanceof Error ? err.message : 'Failed to credit Shards.',
    };
  }
}

export async function adminSetOwnShards(
  actingUser: UserProfile,
  exactAmount: number,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  if (!isDeveloperCheatUser(actingUser)) {
    return { ok: false, error: 'Only developer@gmail.com can set exact Shards.' };
  }
  const cleanAmount = Math.max(0, Math.min(2_000_000_000, Math.floor(exactAmount)));
  if (!Number.isFinite(cleanAmount)) {
    return { ok: false, error: 'Invalid Shard amount.' };
  }

  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);
    const now = Date.now();
    const tx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      return {
        ...baseObj,
        stars: cleanAmount,
        updatedAt: now,
      };
    });
    if (!tx.committed) {
      return { ok: false, error: 'Could not update Shards.' };
    }
    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...((tx.value as Partial<UserProfile>) ?? {}),
      id: actingUser.id,
      stars: cleanAmount,
    });
    syncUserProfileLocalCache(updatedUser);
    return { ok: true, user: updatedUser };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not set Shards.',
    };
  }
}

export async function adminGrantCheatToken(
  actingUser: UserProfile,
  targetUser: Pick<UserProfile, 'id' | 'username' | 'displayName' | 'email'>,
): Promise<{ ok: boolean; error?: string }> {
  if (!isDeveloperCheatUser(actingUser)) {
    return { ok: false, error: 'Only developer@gmail.com can grant Cheat Tokens.' };
  }
  if (!targetUser?.id) {
    return { ok: false, error: 'Invalid target user.' };
  }

  const now = Date.now();
  try {
    await dbGet(dbRef(`users/${targetUser.id}`)).catch(() => null);

    let grantedTotal = 1;

    const tx = await dbRunTransaction(dbRef(`users/${targetUser.id}`), (raw) => {
      const baseObj: Partial<UserProfile> =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : targetUser;
      const isTargetDev = isDeveloperCheatUser(baseObj);
      const currTokens =
        typeof baseObj.cheatTokens === 'number' && Number.isFinite(baseObj.cheatTokens)
          ? Math.max(0, Math.floor(baseObj.cheatTokens))
          : 0;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      const prevExp = getEffectiveCheatTokenExpiresAt(baseObj);

      // If previous token was already expired, apply 80% clawback before issuing fresh 3d token
      if (!isTargetDev && currTokens > 0 && prevExp !== null && now >= prevExp) {
        const prevCheated =
          typeof baseObj.cheatTokenCheatedShards === 'number' &&
          Number.isFinite(baseObj.cheatTokenCheatedShards)
            ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
            : 0;
        const clawback = Math.floor(prevCheated * CHEAT_TOKEN_CLAWBACK_RATIO);
        grantedTotal = 1;
        return {
          ...baseObj,
          stars: Math.max(0, currStars - clawback),
          cheatTokens: 1,
          cheatTokenUnlockedAt: now,
          cheatTokenExpiresAt: now + CHEAT_TOKEN_DURATION_MS,
          cheatTokenCheatedShards: 0,
          cheatTokenDailyDate: null,
          cheatTokenDailyUsed: 0,
          cheatTokenLastClawbackAmount: clawback,
          cheatTokenLastClawbackAt: now,
          updatedAt: now,
        };
      }

      grantedTotal = currTokens + 1;
      const baseExpiryStart =
        !isTargetDev && prevExp !== null && prevExp > now ? prevExp : now;

      return {
        ...baseObj,
        cheatTokens: grantedTotal,
        cheatTokenUnlockedAt: baseObj.cheatTokenUnlockedAt ?? now,
        cheatTokenExpiresAt: isTargetDev
          ? null
          : baseExpiryStart + CHEAT_TOKEN_DURATION_MS,
        updatedAt: now,
      };
    });

    if (!tx.committed) {
      return { ok: false, error: 'Could not grant Cheat Token right now.' };
    }

    await publishCheatTokenAnnouncement({
      userId: targetUser.id,
      username: targetUser.username,
      displayName: targetUser.displayName,
      source: 'admin_grant',
      createdAt: now,
    });

    try {
      const logRef = dbPush(dbRef('cheatTokens/history'));
      const logId = logRef.key || `ct_admin_${now}`;
      await dbSet(dbRef(`cheatTokens/history/${logId}`), {
        id: logId,
        userId: targetUser.id,
        username: targetUser.username,
        source: 'admin_grant',
        grantedBy: actingUser.id,
        totalTokens: grantedTotal,
        createdAt: now,
      });
    } catch {
      // Non-critical history write
    }

    await recordAdminLog({
      category: 'admin',
      action: `Granted Cheat Token (3d) to @${targetUser.username}`,
      actor: actingUser,
      targetId: targetUser.id,
      targetName: targetUser.displayName || targetUser.username,
    });

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to grant Cheat Token.',
    };
  }
}

export async function adminRevokeCheatToken(
  actingUser: UserProfile,
  targetUser: Pick<UserProfile, 'id' | 'username' | 'displayName' | 'email'>,
  applyClawback = true,
): Promise<{ ok: boolean; clawbackAmount: number; error?: string }> {
  if (!isDeveloperCheatUser(actingUser)) {
    return {
      ok: false,
      clawbackAmount: 0,
      error: 'Only developer@gmail.com can revoke Cheat Tokens.',
    };
  }

  const now = Date.now();
  let clawbackAmount = 0;

  try {
    await dbGet(dbRef(`users/${targetUser.id}`)).catch(() => null);
    const tx = await dbRunTransaction(dbRef(`users/${targetUser.id}`), (raw) => {
      const baseObj: Partial<UserProfile> =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : targetUser;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      const cheated =
        typeof baseObj.cheatTokenCheatedShards === 'number' &&
        Number.isFinite(baseObj.cheatTokenCheatedShards)
          ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
          : 0;
      const clawback = applyClawback
        ? Math.floor(cheated * CHEAT_TOKEN_CLAWBACK_RATIO)
        : 0;
      clawbackAmount = clawback;

      return {
        ...baseObj,
        stars: Math.max(0, currStars - clawback),
        cheatTokens: 0,
        cheatTokenUnlockedAt: null,
        cheatTokenExpiresAt: null,
        cheatTokenCheatedShards: 0,
        cheatTokenDailyDate: null,
        cheatTokenDailyUsed: 0,
        ...(applyClawback && clawback > 0
          ? {
              cheatTokenLastClawbackAmount: clawback,
              cheatTokenLastClawbackAt: now,
            }
          : {}),
        updatedAt: now,
      };
    });

    if (!tx.committed) {
      return { ok: false, clawbackAmount: 0, error: 'Could not revoke token.' };
    }

    await recordAdminLog({
      category: 'admin',
      action: `Revoked Cheat Token from @${targetUser.username}${
        clawbackAmount > 0 ? ` (-${clawbackAmount.toLocaleString()} Shards)` : ''
      }`,
      actor: actingUser,
      targetId: targetUser.id,
      targetName: targetUser.displayName || targetUser.username,
    });

    return { ok: true, clawbackAmount };
  } catch (err) {
    return {
      ok: false,
      clawbackAmount: 0,
      error: err instanceof Error ? err.message : 'Failed to revoke token.',
    };
  }
}

async function fetchAllStatsMapExcluding(
  excludeUserId: string,
): Promise<UserMinigameStats[]> {
  try {
    const snap = await dbGet(dbRef('minigames/stats'));
    if (!snap.exists()) return [];
    const raw = snap.val() as Record<string, unknown>;
    const out: UserMinigameStats[] = [];
    for (const [uid, val] of Object.entries(raw)) {
      if (uid === excludeUserId) continue;
      out.push(normalizeMinigameStats(val));
    }
    return out;
  } catch {
    return [];
  }
}

function getFieldMax(
  list: UserMinigameStats[],
  getter: (s: UserMinigameStats) => number,
): number {
  let best = 0;
  for (const s of list) {
    const val = getter(s);
    if (val > best) best = val;
  }
  return best;
}

export async function adminMaxOutAllMinigames(
  actingUser: UserProfile,
): Promise<{ ok: boolean; stats?: UserMinigameStats; error?: string }> {
  if (!isDeveloperCheatUser(actingUser)) {
    return {
      ok: false,
      error: 'Only developer@gmail.com can max out every minigame.',
    };
  }

  try {
    const [others, ownSnap] = await Promise.all([
      fetchAllStatsMapExcluding(actingUser.id),
      dbGet(dbRef(`minigames/stats/${actingUser.id}`)).catch(() => null),
    ]);
    const curr = ownSnap?.exists()
      ? normalizeMinigameStats(ownSnap.val())
      : { ...EMPTY_MINIGAME_STATS };
    const now = Date.now();

    const maxed: UserMinigameStats = {
      // Geometry Dash (capped at 100% / 3 coins; tie-break by clears)
      gdBestPercent: 100,
      gdBestCoins: 3,
      gdClears: Math.max(
        curr.gdClears,
        999,
        getFieldMax(others, (s) => s.gdClears) + 10,
      ),
      gdRuns: Math.max(curr.gdRuns, 999),
      gdStarsEarned: Math.max(curr.gdStarsEarned, 100_000),

      // Flappy Bird
      flappyBestScore: Math.max(
        curr.flappyBestScore,
        99_999,
        getFieldMax(others, (s) => s.flappyBestScore) + 100,
      ),
      flappyRuns: Math.max(curr.flappyRuns, 999),
      flappyStarsEarned: Math.max(curr.flappyStarsEarned, 100_000),

      // Classic Snake
      snakeBestScore: Math.max(
        curr.snakeBestScore,
        99_999,
        getFieldMax(others, (s) => s.snakeBestScore) + 100,
      ),
      snakeRuns: Math.max(curr.snakeRuns, 999),
      snakeStarsEarned: Math.max(curr.snakeStarsEarned, 100_000),

      // Pac-Man
      pacmanBestScore: Math.max(
        curr.pacmanBestScore,
        9_999_999,
        getFieldMax(others, (s) => s.pacmanBestScore) + 10_000,
      ),
      pacmanRuns: Math.max(curr.pacmanRuns, 999),
      pacmanStarsEarned: Math.max(curr.pacmanStarsEarned, 100_000),

      // Hangman
      hangmanWins: Math.max(curr.hangmanWins, 999),
      hangmanBestStreak: Math.max(
        curr.hangmanBestStreak,
        999,
        getFieldMax(others, (s) => s.hangmanBestStreak) + 10,
      ),
      hangmanRuns: Math.max(curr.hangmanRuns, 999),
      hangmanStarsEarned: Math.max(curr.hangmanStarsEarned, 100_000),

      // Tetris
      tetrisBestScore: Math.max(
        curr.tetrisBestScore,
        9_999_999,
        getFieldMax(others, (s) => s.tetrisBestScore) + 10_000,
      ),
      tetrisRuns: Math.max(curr.tetrisRuns, 999),
      tetrisStarsEarned: Math.max(curr.tetrisStarsEarned, 100_000),

      // Minesweeper (1s fastest possible time; tie-break by wins)
      minesweeperWins: Math.max(
        curr.minesweeperWins,
        999,
        getFieldMax(others, (s) => s.minesweeperWins) + 10,
      ),
      minesweeperBestTimeSec: 1,
      minesweeperRuns: Math.max(curr.minesweeperRuns, 999),
      minesweeperStarsEarned: Math.max(curr.minesweeperStarsEarned, 100_000),

      // 2048
      g2048BestScore: Math.max(
        curr.g2048BestScore,
        9_999_999,
        getFieldMax(others, (s) => s.g2048BestScore) + 10_000,
      ),
      g2048Runs: Math.max(curr.g2048Runs, 999),
      g2048StarsEarned: Math.max(curr.g2048StarsEarned, 100_000),

      // Breakout
      breakoutBestScore: Math.max(
        curr.breakoutBestScore,
        9_999_999,
        getFieldMax(others, (s) => s.breakoutBestScore) + 10_000,
      ),
      breakoutRuns: Math.max(curr.breakoutRuns, 999),
      breakoutStarsEarned: Math.max(curr.breakoutStarsEarned, 100_000),

      // Wordle
      wordleWins: Math.max(curr.wordleWins, 999),
      wordleBestStreak: Math.max(
        curr.wordleBestStreak,
        999,
        getFieldMax(others, (s) => s.wordleBestStreak) + 10,
      ),
      wordleRuns: Math.max(curr.wordleRuns, 999),
      wordleStarsEarned: Math.max(curr.wordleStarsEarned, 100_000),

      // Basketball
      basketballBestScore: Math.max(
        curr.basketballBestScore,
        99_999,
        getFieldMax(others, (s) => s.basketballBestScore) + 100,
      ),
      basketballBestStreak: Math.max(
        curr.basketballBestStreak,
        9_999,
        getFieldMax(others, (s) => s.basketballBestStreak) + 10,
      ),
      basketballRuns: Math.max(curr.basketballRuns, 999),
      basketballStarsEarned: Math.max(curr.basketballStarsEarned, 100_000),

      // Stop the Timer (capped at 1000 accuracy; tie-break by exact hits)
      stopTimerBestScore: 1000,
      stopTimerExactHits: Math.max(
        curr.stopTimerExactHits,
        999,
        getFieldMax(others, (s) => s.stopTimerExactHits) + 10,
      ),
      stopTimerRuns: Math.max(curr.stopTimerRuns, 999),
      stopTimerStarsEarned: Math.max(curr.stopTimerStarsEarned, 100_000),

      // Minecraft Wordle
      mcWordleWins: Math.max(curr.mcWordleWins, 999),
      mcWordleBestStreak: Math.max(
        curr.mcWordleBestStreak,
        999,
        getFieldMax(others, (s) => s.mcWordleBestStreak) + 10,
      ),
      mcWordleRuns: Math.max(curr.mcWordleRuns, 999),
      mcWordleStarsEarned: Math.max(curr.mcWordleStarsEarned, 100_000),

      // Backrooms PSX
      backroomsKeysFound: Math.max(
        curr.backroomsKeysFound,
        99_999,
        getFieldMax(others, (s) => s.backroomsKeysFound) + 100,
      ),
      backroomsBestKeys: Math.max(
        curr.backroomsBestKeys,
        9_999,
        getFieldMax(others, (s) => s.backroomsBestKeys) + 10,
      ),
      backroomsRuns: Math.max(curr.backroomsRuns, 999),
      backroomsStarsEarned: Math.max(curr.backroomsStarsEarned, 100_000),

      totalStarsEarned: 1_400_000,
      lastPlayedAt: now,
    };

    const normalized = normalizeMinigameStats(maxed);
    await dbSet(dbRef(`minigames/stats/${actingUser.id}`), normalized);

    await recordAdminLog({
      category: 'admin',
      action: 'Maxed out all 14 minigames via Cheat Menu',
      actor: actingUser,
    });

    return { ok: true, stats: normalized };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to max out minigames.',
    };
  }
}

export async function adminClaimFirstInMinigame(
  actingUser: UserProfile,
  game: MinigameId,
): Promise<{
  ok: boolean;
  stats?: UserMinigameStats;
  newMetricLabel?: string;
  error?: string;
}> {
  if (!isDeveloperCheatUser(actingUser)) {
    return {
      ok: false,
      error: 'Only developer@gmail.com can claim #1 on minigames.',
    };
  }

  try {
    const [others, ownSnap] = await Promise.all([
      fetchAllStatsMapExcluding(actingUser.id),
      dbGet(dbRef(`minigames/stats/${actingUser.id}`)).catch(() => null),
    ]);
    const curr = ownSnap?.exists()
      ? normalizeMinigameStats(ownSnap.val())
      : { ...EMPTY_MINIGAME_STATS };
    const now = Date.now();
    const next: UserMinigameStats = { ...curr, lastPlayedAt: now };
    let newMetricLabel = '';

    switch (game) {
      case 'geometrydash': {
        const topClears = getFieldMax(others, (s) => s.gdClears);
        next.gdBestPercent = 100;
        next.gdBestCoins = 3;
        next.gdClears = Math.max(curr.gdClears, topClears + 1, 1);
        next.gdRuns = Math.max(curr.gdRuns, next.gdClears);
        newMetricLabel = `100% (${next.gdClears} clears, 3/3 coins)`;
        break;
      }
      case 'flappybird': {
        const top = getFieldMax(others, (s) => s.flappyBestScore);
        next.flappyBestScore = Math.max(curr.flappyBestScore, top + 1, 50);
        next.flappyRuns = Math.max(curr.flappyRuns, 1);
        newMetricLabel = `${next.flappyBestScore.toLocaleString()} pipes`;
        break;
      }
      case 'snake': {
        const top = getFieldMax(others, (s) => s.snakeBestScore);
        next.snakeBestScore = Math.max(curr.snakeBestScore, top + 1, 50);
        next.snakeRuns = Math.max(curr.snakeRuns, 1);
        newMetricLabel = `${next.snakeBestScore.toLocaleString()} apples`;
        break;
      }
      case 'pacman': {
        const top = getFieldMax(others, (s) => s.pacmanBestScore);
        next.pacmanBestScore = Math.max(curr.pacmanBestScore, top + 100, 10_000);
        next.pacmanRuns = Math.max(curr.pacmanRuns, 1);
        newMetricLabel = `${next.pacmanBestScore.toLocaleString()} pts`;
        break;
      }
      case 'hangman': {
        const top = getFieldMax(others, (s) => s.hangmanBestStreak);
        next.hangmanBestStreak = Math.max(curr.hangmanBestStreak, top + 1, 10);
        next.hangmanWins = Math.max(curr.hangmanWins, next.hangmanBestStreak);
        next.hangmanRuns = Math.max(curr.hangmanRuns, next.hangmanWins);
        newMetricLabel = `${next.hangmanBestStreak.toLocaleString()} streak`;
        break;
      }
      case 'tetris': {
        const top = getFieldMax(others, (s) => s.tetrisBestScore);
        next.tetrisBestScore = Math.max(curr.tetrisBestScore, top + 100, 10_000);
        next.tetrisRuns = Math.max(curr.tetrisRuns, 1);
        newMetricLabel = `${next.tetrisBestScore.toLocaleString()} pts`;
        break;
      }
      case 'minesweeper': {
        const topWins = getFieldMax(others, (s) => s.minesweeperWins);
        next.minesweeperBestTimeSec = 1;
        next.minesweeperWins = Math.max(curr.minesweeperWins, topWins + 1, 1);
        next.minesweeperRuns = Math.max(curr.minesweeperRuns, next.minesweeperWins);
        newMetricLabel = `1 sec (${next.minesweeperWins} wins)`;
        break;
      }
      case 'g2048': {
        const top = getFieldMax(others, (s) => s.g2048BestScore);
        next.g2048BestScore = Math.max(curr.g2048BestScore, top + 100, 20_000);
        next.g2048Runs = Math.max(curr.g2048Runs, 1);
        newMetricLabel = `${next.g2048BestScore.toLocaleString()} pts`;
        break;
      }
      case 'breakout': {
        const top = getFieldMax(others, (s) => s.breakoutBestScore);
        next.breakoutBestScore = Math.max(curr.breakoutBestScore, top + 100, 5_000);
        next.breakoutRuns = Math.max(curr.breakoutRuns, 1);
        newMetricLabel = `${next.breakoutBestScore.toLocaleString()} pts`;
        break;
      }
      case 'wordle': {
        const top = getFieldMax(others, (s) => s.wordleBestStreak);
        next.wordleBestStreak = Math.max(curr.wordleBestStreak, top + 1, 10);
        next.wordleWins = Math.max(curr.wordleWins, next.wordleBestStreak);
        next.wordleRuns = Math.max(curr.wordleRuns, next.wordleWins);
        newMetricLabel = `${next.wordleBestStreak.toLocaleString()} streak`;
        break;
      }
      case 'basketball': {
        const top = getFieldMax(others, (s) => s.basketballBestScore);
        const topStreak = getFieldMax(others, (s) => s.basketballBestStreak);
        next.basketballBestScore = Math.max(curr.basketballBestScore, top + 1, 50);
        next.basketballBestStreak = Math.max(
          curr.basketballBestStreak,
          topStreak + 1,
          10,
        );
        next.basketballRuns = Math.max(curr.basketballRuns, 1);
        newMetricLabel = `${next.basketballBestScore.toLocaleString()} pts`;
        break;
      }
      case 'stoptimer': {
        const topExact = getFieldMax(others, (s) => s.stopTimerExactHits);
        next.stopTimerBestScore = 1000;
        next.stopTimerExactHits = Math.max(curr.stopTimerExactHits, topExact + 1, 1);
        next.stopTimerRuns = Math.max(curr.stopTimerRuns, next.stopTimerExactHits);
        newMetricLabel = `1000 acc (${next.stopTimerExactHits} exact)`;
        break;
      }
      case 'mcwordle': {
        const top = getFieldMax(others, (s) => s.mcWordleBestStreak);
        next.mcWordleBestStreak = Math.max(curr.mcWordleBestStreak, top + 1, 10);
        next.mcWordleWins = Math.max(curr.mcWordleWins, next.mcWordleBestStreak);
        next.mcWordleRuns = Math.max(curr.mcWordleRuns, next.mcWordleWins);
        newMetricLabel = `${next.mcWordleBestStreak.toLocaleString()} streak`;
        break;
      }
      case 'backrooms': {
        const top = getFieldMax(others, (s) => s.backroomsKeysFound);
        const topRun = getFieldMax(others, (s) => s.backroomsBestKeys);
        next.backroomsKeysFound = Math.max(curr.backroomsKeysFound, top + 1, 50);
        next.backroomsBestKeys = Math.max(curr.backroomsBestKeys, topRun + 1, 10);
        next.backroomsRuns = Math.max(curr.backroomsRuns, 1);
        newMetricLabel = `${next.backroomsKeysFound.toLocaleString()} keys`;
        break;
      }
    }

    const normalized = normalizeMinigameStats(next);
    await dbSet(dbRef(`minigames/stats/${actingUser.id}`), normalized);

    await recordAdminLog({
      category: 'admin',
      action: `Claimed #1 spot in ${MINIGAME_DISPLAY_NAMES[game]} (${newMetricLabel})`,
      actor: actingUser,
    });

    return { ok: true, stats: normalized, newMetricLabel };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to claim #1 spot.',
    };
  }
}
