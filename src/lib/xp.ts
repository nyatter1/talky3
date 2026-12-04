import { dbGet, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';

export const MESSAGE_XP_AMOUNT = 15;
export const MESSAGE_XP_COOLDOWN_MS = 15_000;

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  remainingXp: number;
  progressPct: number;
  tierTitle: string;
  tierColor: string;
}

export function xpRequiredForLevelStep(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 60 + Math.floor((safeLevel - 1) ** 1.45 * 20);
}

export function getLevelTierInfo(level: number): {
  title: string;
  color: string;
} {
  if (level >= 50) return { title: 'Legend', color: '#fbbf24' };
  if (level >= 35) return { title: 'Elite', color: '#f472b6' };
  if (level >= 20) return { title: 'Veteran', color: '#a78bfa' };
  if (level >= 10) return { title: 'Active', color: '#34d399' };
  if (level >= 5) return { title: 'Regular', color: '#38bdf8' };
  return { title: 'Newcomer', color: '#a3a3a3' };
}

export function computeLevelProgress(rawTotalXp: unknown): LevelProgress {
  const totalXp =
    typeof rawTotalXp === 'number' && Number.isFinite(rawTotalXp)
      ? Math.max(0, Math.floor(rawTotalXp))
      : 0;

  let level = 1;
  let remaining = totalXp;
  let stepNeed = xpRequiredForLevelStep(level);

  while (remaining >= stepNeed && level < 500) {
    remaining -= stepNeed;
    level += 1;
    stepNeed = xpRequiredForLevelStep(level);
  }

  const progressPct =
    stepNeed > 0 ? Math.min(100, Math.max(0, Math.round((remaining / stepNeed) * 100))) : 0;
  const tier = getLevelTierInfo(level);

  return {
    level,
    totalXp,
    currentLevelXp: remaining,
    nextLevelXp: stepNeed,
    remainingXp: Math.max(0, stepNeed - remaining),
    progressPct,
    tierTitle: tier.title,
    tierColor: tier.color,
  };
}

export function computeLevelUpBonusStars(oldLevel: number, newLevel: number): number {
  if (newLevel <= oldLevel) return 0;
  let bonus = 0;
  for (let lv = oldLevel + 1; lv <= newLevel; lv += 1) {
    bonus += 25;
    if (lv % 10 === 0) {
      bonus += 150;
    } else if (lv % 5 === 0) {
      bonus += 50;
    }
  }
  return bonus;
}

export interface AwardXpResult {
  ok: boolean;
  xpEarned: number;
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  levelUpBonusStars: number;
  cooldownSkipped?: boolean;
  user?: UserProfile;
  error?: string;
}

const lastClientMessageXpMap = new Map<string, number>();

export async function awardUserXp(
  actingUser: UserProfile,
  amount: number,
  options?: {
    source?: 'message' | 'minigame' | 'daily' | 'bonus';
    enforceMessageCooldown?: boolean;
  },
): Promise<AwardXpResult> {
  const cleanAmount = Math.max(0, Math.floor(amount));
  const currentProgress = computeLevelProgress(actingUser?.xp ?? 0);

  if (!actingUser?.id || cleanAmount <= 0) {
    return {
      ok: true,
      xpEarned: 0,
      leveledUp: false,
      oldLevel: currentProgress.level,
      newLevel: currentProgress.level,
      levelUpBonusStars: 0,
      user: actingUser,
    };
  }

  const now = Date.now();
  if (options?.enforceMessageCooldown) {
    const clientPrev = lastClientMessageXpMap.get(actingUser.id) ?? 0;
    const profilePrev =
      typeof actingUser.lastMessageXpAt === 'number' ? actingUser.lastMessageXpAt : 0;
    const latestPrev = Math.max(clientPrev, profilePrev);
    if (latestPrev > 0 && now - latestPrev < MESSAGE_XP_COOLDOWN_MS) {
      return {
        ok: true,
        xpEarned: 0,
        leveledUp: false,
        oldLevel: currentProgress.level,
        newLevel: currentProgress.level,
        levelUpBonusStars: 0,
        cooldownSkipped: true,
        user: actingUser,
      };
    }
    lastClientMessageXpMap.set(actingUser.id, now);
  }

  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);

    let cooldownRejected = false;
    let oldLv = currentProgress.level;
    let newLv = currentProgress.level;
    let bonusStars = 0;

    const txRes = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const prevXp =
        typeof baseObj.xp === 'number' && Number.isFinite(baseObj.xp)
          ? Math.max(0, Math.floor(baseObj.xp))
          : 0;

      if (options?.enforceMessageCooldown) {
        const dbLast =
          typeof baseObj.lastMessageXpAt === 'number' && Number.isFinite(baseObj.lastMessageXpAt)
            ? baseObj.lastMessageXpAt
            : 0;
        if (dbLast > 0 && now - dbLast < MESSAGE_XP_COOLDOWN_MS) {
          cooldownRejected = true;
          return undefined;
        }
      }

      cooldownRejected = false;
      const beforeProg = computeLevelProgress(prevXp);
      const nextXp = prevXp + cleanAmount;
      const afterProg = computeLevelProgress(nextXp);

      oldLv = beforeProg.level;
      newLv = afterProg.level;
      bonusStars = computeLevelUpBonusStars(oldLv, newLv);

      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;

      return {
        ...baseObj,
        xp: nextXp,
        level: afterProg.level,
        stars: currStars + bonusStars,
        ...(options?.enforceMessageCooldown ? { lastMessageXpAt: now } : {}),
        updatedAt: now,
      };
    });

    if (cooldownRejected) {
      return {
        ok: true,
        xpEarned: 0,
        leveledUp: false,
        oldLevel: currentProgress.level,
        newLevel: currentProgress.level,
        levelUpBonusStars: 0,
        cooldownSkipped: true,
        user: actingUser,
      };
    }

    if (!txRes.committed) {
      return {
        ok: false,
        xpEarned: 0,
        leveledUp: false,
        oldLevel: currentProgress.level,
        newLevel: currentProgress.level,
        levelUpBonusStars: 0,
        error: 'Could not award XP right now.',
      };
    }

    const committedRaw =
      txRes.value && typeof txRes.value === 'object'
        ? (txRes.value as Partial<UserProfile>)
        : null;

    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...(committedRaw ?? {}),
      id: actingUser.id,
    });
    syncUserProfileLocalCache(updatedUser);

    return {
      ok: true,
      xpEarned: cleanAmount,
      leveledUp: newLv > oldLv,
      oldLevel: oldLv,
      newLevel: newLv,
      levelUpBonusStars: bonusStars,
      user: updatedUser,
    };
  } catch (err) {
    return {
      ok: false,
      xpEarned: 0,
      leveledUp: false,
      oldLevel: currentProgress.level,
      newLevel: currentProgress.level,
      levelUpBonusStars: 0,
      error: err instanceof Error ? err.message : 'Failed to award XP.',
    };
  }
}
