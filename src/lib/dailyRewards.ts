import { dbGet, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeDailyRewards,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type DailyRewardsState,
  type UserProfile,
} from './storage';
import { computeLevelProgress, computeLevelUpBonusStars } from './xp';

export interface DailyRewardTier {
  day: number; // 1..7
  label: string;
  stars: number;
  xp: number;
  isGrand?: boolean;
}

export const DAILY_REWARD_TIERS: DailyRewardTier[] = [
  { day: 1, label: 'Day 1', stars: 50, xp: 40 },
  { day: 2, label: 'Day 2', stars: 75, xp: 60 },
  { day: 3, label: 'Day 3', stars: 100, xp: 80 },
  { day: 4, label: 'Day 4', stars: 140, xp: 110 },
  { day: 5, label: 'Day 5', stars: 180, xp: 140 },
  { day: 6, label: 'Day 6', stars: 240, xp: 180 },
  { day: 7, label: 'Day 7 · Vault', stars: 500, xp: 300, isGrand: true },
];

export function getUtcDayKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPreviousUtcDayKey(ms: number): string {
  return getUtcDayKey(ms - 86_400_000);
}

export function getMsUntilNextUtcDay(ms: number): number {
  const d = new Date(ms);
  const nextMidnight = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, nextMidnight - ms);
}

export function formatDailyCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export interface DailyRewardStatus {
  canClaim: boolean;
  claimedToday: boolean;
  effectiveStreak: number;
  nextStreak: number;
  cycleDay: number; // 1..7 active or next day
  cycleIndex: number; // 0 for days 1..7, 1+ for week 2+
  hasWeekBonus: boolean;
  nextStars: number;
  nextXp: number;
  totalClaims: number;
  lastClaimDayKey: string;
  msUntilReset: number;
}

export function computeDailyRewardStatus(
  user: UserProfile | null | undefined,
  serverNowMs: number,
): DailyRewardStatus {
  const state: DailyRewardsState = normalizeDailyRewards(user?.dailyRewards);
  const todayKey = getUtcDayKey(serverNowMs);
  const yesterdayKey = getPreviousUtcDayKey(serverNowMs);
  const msUntilReset = getMsUntilNextUtcDay(serverNowMs);

  const claimedToday = state.lastClaimDayKey === todayKey;
  const keptStreak =
    state.lastClaimDayKey === todayKey || state.lastClaimDayKey === yesterdayKey;

  const effectiveStreak = keptStreak ? Math.max(1, state.streak) : 0;
  const nextStreak = claimedToday ? effectiveStreak : effectiveStreak + 1;
  const cycleDay = claimedToday
    ? ((Math.max(1, effectiveStreak) - 1) % 7) + 1
    : ((nextStreak - 1) % 7) + 1;
  const cycleIndex = Math.floor((Math.max(1, nextStreak) - 1) / 7);
  const hasWeekBonus = cycleIndex >= 1;

  const tier = DAILY_REWARD_TIERS[cycleDay - 1] ?? DAILY_REWARD_TIERS[0];
  const bonusStars = hasWeekBonus ? Math.floor(tier.stars * 0.25) : 0;

  return {
    canClaim: !claimedToday,
    claimedToday,
    effectiveStreak,
    nextStreak,
    cycleDay,
    cycleIndex,
    hasWeekBonus,
    nextStars: tier.stars + bonusStars,
    nextXp: tier.xp + (hasWeekBonus ? 25 : 0),
    totalClaims: state.totalClaims,
    lastClaimDayKey: state.lastClaimDayKey,
    msUntilReset,
  };
}

export interface ClaimDailyRewardResult {
  ok: boolean;
  alreadyClaimed?: boolean;
  starsAwarded?: number;
  xpAwarded?: number;
  levelUpBonusStars?: number;
  leveledUp?: boolean;
  newLevel?: number;
  streak?: number;
  cycleDay?: number;
  user?: UserProfile;
  error?: string;
}

export async function claimDailyReward(
  actingUser: UserProfile,
  serverNowMs: number,
): Promise<ClaimDailyRewardResult> {
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in to claim daily rewards.' };
  }

  let verifiedNowMs = serverNowMs;
  try {
    const res = await fetch('/api/time', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { nowMs?: number };
      if (typeof json.nowMs === 'number' && Number.isFinite(json.nowMs)) {
        verifiedNowMs = json.nowMs;
      }
    }
  } catch {
    // Use server-adjusted client timestamp
  }

  const todayKey = getUtcDayKey(verifiedNowMs);
  const yesterdayKey = getPreviousUtcDayKey(verifiedNowMs);

  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);

    let alreadyClaimed = false;
    let starsAwarded = 0;
    let xpAwarded = 0;
    let levelUpBonusStars = 0;
    let leveledUp = false;
    let newLevel = computeLevelProgress(actingUser.xp ?? 0).level;
    let nextStreak = 1;
    let cycleDay = 1;
    const now = Date.now();

    const txRes = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const prevDaily = normalizeDailyRewards(baseObj.dailyRewards);

      if (prevDaily.lastClaimDayKey === todayKey) {
        alreadyClaimed = true;
        return undefined;
      }

      alreadyClaimed = false;
      const keptStreak = prevDaily.lastClaimDayKey === yesterdayKey;
      nextStreak = keptStreak ? Math.max(1, prevDaily.streak) + 1 : 1;
      cycleDay = ((nextStreak - 1) % 7) + 1;
      const cycleIndex = Math.floor((nextStreak - 1) / 7);
      const hasWeekBonus = cycleIndex >= 1;

      const tier = DAILY_REWARD_TIERS[cycleDay - 1] ?? DAILY_REWARD_TIERS[0];
      starsAwarded = tier.stars + (hasWeekBonus ? Math.floor(tier.stars * 0.25) : 0);
      xpAwarded = tier.xp + (hasWeekBonus ? 25 : 0);

      const prevXp =
        typeof baseObj.xp === 'number' && Number.isFinite(baseObj.xp)
          ? Math.max(0, Math.floor(baseObj.xp))
          : 0;
      const beforeProg = computeLevelProgress(prevXp);
      const nextXp = prevXp + xpAwarded;
      const afterProg = computeLevelProgress(nextXp);

      leveledUp = afterProg.level > beforeProg.level;
      newLevel = afterProg.level;
      levelUpBonusStars = computeLevelUpBonusStars(beforeProg.level, afterProg.level);

      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;

      const nextDaily: DailyRewardsState = {
        streak: nextStreak,
        lastClaimDayKey: todayKey,
        lastClaimAt: now,
        totalClaims: prevDaily.totalClaims + 1,
      };

      return {
        ...baseObj,
        stars: currStars + starsAwarded + levelUpBonusStars,
        xp: nextXp,
        level: afterProg.level,
        dailyRewards: nextDaily,
        updatedAt: now,
      };
    });

    if (alreadyClaimed) {
      return {
        ok: true,
        alreadyClaimed: true,
        user: actingUser,
      };
    }

    if (!txRes.committed) {
      return { ok: false, error: 'Could not claim your daily reward right now.' };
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
      alreadyClaimed: false,
      starsAwarded,
      xpAwarded,
      levelUpBonusStars,
      leveledUp,
      newLevel,
      streak: nextStreak,
      cycleDay,
      user: updatedUser,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to claim daily reward.',
    };
  }
}

export function playDailyRewardChime(isGrandDay = false): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isGrandDay
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [587.33, 739.99, 880, 1174.66];
    const startAt = ctx.currentTime + 0.02;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, startAt + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.085, startAt + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + idx * 0.065 + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.065);
      osc.stop(startAt + idx * 0.065 + 0.52);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio context restrictions
  }
}
