import { dbGet, dbOnValue, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';

export type MinigameId = 'flappybird' | 'snake';

export interface UserMinigameStats {
  flappyBestScore: number;
  flappyRuns: number;
  flappyStarsEarned: number;
  snakeBestScore: number;
  snakeRuns: number;
  snakeStarsEarned: number;
  totalStarsEarned: number;
  lastPlayedAt: number;
}

export const EMPTY_MINIGAME_STATS: UserMinigameStats = {
  flappyBestScore: 0,
  flappyRuns: 0,
  flappyStarsEarned: 0,
  snakeBestScore: 0,
  snakeRuns: 0,
  snakeStarsEarned: 0,
  totalStarsEarned: 0,
  lastPlayedAt: 0,
};

export const FLAPPY_STARS_PER_PIPE = 5;
export const FLAPPY_PB_BONUS_STARS = 20;
export const FLAPPY_PB_MIN_SCORE = 3;

export const SNAKE_STARS_PER_APPLE = 3;
export const SNAKE_PB_BONUS_STARS = 15;
export const SNAKE_PB_MIN_SCORE = 5;

export const MAX_STARS_PER_RUN = 1000;

export interface StarBreakdown {
  baseStars: number;
  newBestBonus: number;
  starsEarned: number;
  isNewBest: boolean;
}

function clampNonNegativeInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.max(0, Math.floor(val))
    : 0;
}

export function normalizeMinigameStats(raw: unknown): UserMinigameStats {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_MINIGAME_STATS };
  }
  const obj = raw as Partial<UserMinigameStats>;
  const flappyStarsEarned = clampNonNegativeInt(obj.flappyStarsEarned);
  const snakeStarsEarned = clampNonNegativeInt(obj.snakeStarsEarned);
  const totalStarsEarned = Math.max(
    clampNonNegativeInt(obj.totalStarsEarned),
    flappyStarsEarned + snakeStarsEarned,
  );
  return {
    flappyBestScore: clampNonNegativeInt(obj.flappyBestScore),
    flappyRuns: clampNonNegativeInt(obj.flappyRuns),
    flappyStarsEarned,
    snakeBestScore: clampNonNegativeInt(obj.snakeBestScore),
    snakeRuns: clampNonNegativeInt(obj.snakeRuns),
    snakeStarsEarned,
    totalStarsEarned,
    lastPlayedAt: clampNonNegativeInt(obj.lastPlayedAt),
  };
}

export function calculateFlappyStars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = score * FLAPPY_STARS_PER_PIPE;
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= FLAPPY_PB_MIN_SCORE ? FLAPPY_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return {
    baseStars,
    newBestBonus,
    starsEarned,
    isNewBest,
  };
}

export function calculateSnakeStars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = score * SNAKE_STARS_PER_APPLE;
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= SNAKE_PB_MIN_SCORE ? SNAKE_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return {
    baseStars,
    newBestBonus,
    starsEarned,
    isNewBest,
  };
}

export function calculateMinigameStars(
  game: MinigameId,
  score: number,
  previousBest: number,
): StarBreakdown {
  return game === 'flappybird'
    ? calculateFlappyStars(score, previousBest)
    : calculateSnakeStars(score, previousBest);
}

export async function fetchUserMinigameStats(
  userId: string,
): Promise<UserMinigameStats> {
  if (!userId) return { ...EMPTY_MINIGAME_STATS };
  try {
    const snap = await dbGet(dbRef(`minigames/stats/${userId}`));
    return snap.exists()
      ? normalizeMinigameStats(snap.val())
      : { ...EMPTY_MINIGAME_STATS };
  } catch {
    return { ...EMPTY_MINIGAME_STATS };
  }
}

export function subscribeToUserMinigameStats(
  userId: string,
  onUpdate: (stats: UserMinigameStats) => void,
): () => void {
  if (!userId) {
    onUpdate({ ...EMPTY_MINIGAME_STATS });
    return () => {};
  }
  return dbOnValue(dbRef(`minigames/stats/${userId}`), (snap) => {
    onUpdate(
      snap.exists()
        ? normalizeMinigameStats(snap.val())
        : { ...EMPTY_MINIGAME_STATS },
    );
  });
}

const submittedRunIds = new Set<string>();

export interface RecordMinigameRunParams {
  actingUser: UserProfile;
  game: MinigameId;
  score: number;
  runId: string;
}

export interface RecordMinigameRunResult {
  ok: boolean;
  starsEarned: number;
  baseStars: number;
  newBestBonus: number;
  isNewBest: boolean;
  updatedBestScore: number;
  stats?: UserMinigameStats;
  user?: UserProfile;
  duplicate?: boolean;
  error?: string;
}

export async function recordMinigameRun({
  actingUser,
  game,
  score,
  runId,
}: RecordMinigameRunParams): Promise<RecordMinigameRunResult> {
  const cleanScore = Math.max(0, Math.floor(score));

  if (!actingUser?.id) {
    return {
      ok: false,
      starsEarned: 0,
      baseStars: 0,
      newBestBonus: 0,
      isNewBest: false,
      updatedBestScore: cleanScore,
      error: 'You must be signed in to earn Stars.',
    };
  }

  const dedupeKey = `${actingUser.id}:${game}:${runId}`;
  if (submittedRunIds.has(dedupeKey)) {
    return {
      ok: true,
      duplicate: true,
      starsEarned: 0,
      baseStars: 0,
      newBestBonus: 0,
      isNewBest: false,
      updatedBestScore: cleanScore,
      user: actingUser,
    };
  }
  submittedRunIds.add(dedupeKey);
  if (submittedRunIds.size > 400) {
    const first = submittedRunIds.values().next().value;
    if (first) submittedRunIds.delete(first);
  }

  const now = Date.now();
  let computedBreakdown: StarBreakdown = {
    baseStars: 0,
    newBestBonus: 0,
    starsEarned: 0,
    isNewBest: false,
  };
  let nextStats: UserMinigameStats = { ...EMPTY_MINIGAME_STATS };

  try {
    await dbGet(dbRef(`minigames/stats/${actingUser.id}`)).catch(() => null);

    const statsTx = await dbRunTransaction(
      dbRef(`minigames/stats/${actingUser.id}`),
      (raw) => {
        const curr = normalizeMinigameStats(raw);
        const prevBest =
          game === 'flappybird' ? curr.flappyBestScore : curr.snakeBestScore;
        const breakdown = calculateMinigameStars(game, cleanScore, prevBest);
        computedBreakdown = breakdown;

        if (game === 'flappybird') {
          nextStats = {
            ...curr,
            flappyBestScore: Math.max(curr.flappyBestScore, cleanScore),
            flappyRuns: curr.flappyRuns + 1,
            flappyStarsEarned: curr.flappyStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else {
          nextStats = {
            ...curr,
            snakeBestScore: Math.max(curr.snakeBestScore, cleanScore),
            snakeRuns: curr.snakeRuns + 1,
            snakeStarsEarned: curr.snakeStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        }
        return nextStats;
      },
    );

    if (statsTx.committed && statsTx.value) {
      nextStats = normalizeMinigameStats(statsTx.value);
    }

    const updatedBestScore =
      game === 'flappybird'
        ? nextStats.flappyBestScore
        : nextStats.snakeBestScore;

    if (computedBreakdown.starsEarned <= 0) {
      return {
        ok: true,
        ...computedBreakdown,
        updatedBestScore,
        stats: nextStats,
        user: actingUser,
      };
    }

    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);
    const starsToAdd = computedBreakdown.starsEarned;

    const userTx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;

      return {
        ...baseObj,
        stars: currStars + starsToAdd,
        updatedAt: now,
      };
    });

    if (!userTx.committed) {
      return {
        ok: false,
        ...computedBreakdown,
        updatedBestScore,
        stats: nextStats,
        error: 'Could not update your Stars balance right now.',
      };
    }

    const committedRaw =
      userTx.value && typeof userTx.value === 'object'
        ? (userTx.value as Partial<UserProfile>)
        : null;

    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...(committedRaw ?? {}),
      id: actingUser.id,
      stars:
        typeof committedRaw?.stars === 'number'
          ? committedRaw.stars
          : (actingUser.stars ?? DEFAULT_STARTING_STARS) + starsToAdd,
    });

    syncUserProfileLocalCache(updatedUser);

    return {
      ok: true,
      ...computedBreakdown,
      updatedBestScore,
      stats: nextStats,
      user: updatedUser,
    };
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Failed to save minigame reward.';
    return {
      ok: false,
      ...computedBreakdown,
      updatedBestScore: cleanScore,
      error: msg,
    };
  }
}
