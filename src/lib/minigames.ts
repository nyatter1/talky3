import { dbGet, dbOnValue, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';
import {
  computeLevelProgress,
  computeLevelUpBonusStars,
} from './xp';

export type MinigameId =
  | 'geometrydash'
  | 'flappybird'
  | 'snake'
  | 'pacman'
  | 'hangman'
  | 'tetris'
  | 'minesweeper'
  | 'g2048'
  | 'breakout'
  | 'wordle'
  | 'basketball';

export interface UserMinigameStats {
  gdBestPercent: number;
  gdBestCoins: number;
  gdClears: number;
  gdRuns: number;
  gdStarsEarned: number;
  flappyBestScore: number;
  flappyRuns: number;
  flappyStarsEarned: number;
  snakeBestScore: number;
  snakeRuns: number;
  snakeStarsEarned: number;
  pacmanBestScore: number;
  pacmanRuns: number;
  pacmanStarsEarned: number;
  hangmanWins: number;
  hangmanBestStreak: number;
  hangmanRuns: number;
  hangmanStarsEarned: number;
  tetrisBestScore: number;
  tetrisRuns: number;
  tetrisStarsEarned: number;
  minesweeperWins: number;
  minesweeperBestTimeSec: number;
  minesweeperRuns: number;
  minesweeperStarsEarned: number;
  g2048BestScore: number;
  g2048Runs: number;
  g2048StarsEarned: number;
  breakoutBestScore: number;
  breakoutRuns: number;
  breakoutStarsEarned: number;
  wordleWins: number;
  wordleBestStreak: number;
  wordleRuns: number;
  wordleStarsEarned: number;
  basketballBestScore: number;
  basketballBestStreak: number;
  basketballRuns: number;
  basketballStarsEarned: number;
  totalStarsEarned: number;
  lastPlayedAt: number;
}

export const EMPTY_MINIGAME_STATS: UserMinigameStats = {
  gdBestPercent: 0,
  gdBestCoins: 0,
  gdClears: 0,
  gdRuns: 0,
  gdStarsEarned: 0,
  flappyBestScore: 0,
  flappyRuns: 0,
  flappyStarsEarned: 0,
  snakeBestScore: 0,
  snakeRuns: 0,
  snakeStarsEarned: 0,
  pacmanBestScore: 0,
  pacmanRuns: 0,
  pacmanStarsEarned: 0,
  hangmanWins: 0,
  hangmanBestStreak: 0,
  hangmanRuns: 0,
  hangmanStarsEarned: 0,
  tetrisBestScore: 0,
  tetrisRuns: 0,
  tetrisStarsEarned: 0,
  minesweeperWins: 0,
  minesweeperBestTimeSec: 0,
  minesweeperRuns: 0,
  minesweeperStarsEarned: 0,
  g2048BestScore: 0,
  g2048Runs: 0,
  g2048StarsEarned: 0,
  breakoutBestScore: 0,
  breakoutRuns: 0,
  breakoutStarsEarned: 0,
  wordleWins: 0,
  wordleBestStreak: 0,
  wordleRuns: 0,
  wordleStarsEarned: 0,
  basketballBestScore: 0,
  basketballBestStreak: 0,
  basketballRuns: 0,
  basketballStarsEarned: 0,
  totalStarsEarned: 0,
  lastPlayedAt: 0,
};

export const FLAPPY_STARS_PER_PIPE = 5;
export const FLAPPY_PB_BONUS_STARS = 20;
export const FLAPPY_PB_MIN_SCORE = 3;

export const SNAKE_STARS_PER_APPLE = 3;
export const SNAKE_PB_BONUS_STARS = 15;
export const SNAKE_PB_MIN_SCORE = 5;

export const PACMAN_POINTS_PER_STAR = 100;
export const PACMAN_PB_BONUS_STARS = 25;
export const PACMAN_PB_MIN_SCORE = 500;

export const HANGMAN_WIN_BASE_STARS = 14;
export const HANGMAN_PB_BONUS_STARS = 15;

export const TETRIS_POINTS_PER_STAR = 200;
export const TETRIS_PB_BONUS_STARS = 20;
export const TETRIS_PB_MIN_SCORE = 400;

export const MINESWEEPER_PB_BONUS_STARS = 15;

export const G2048_POINTS_PER_STAR = 250;
export const G2048_PB_BONUS_STARS = 20;
export const G2048_PB_MIN_SCORE = 1000;

export const BREAKOUT_POINTS_PER_STAR = 50;
export const BREAKOUT_PB_BONUS_STARS = 20;
export const BREAKOUT_PB_MIN_SCORE = 300;

export const WORDLE_WIN_BASE_STARS = 16;
export const WORDLE_PB_BONUS_STARS = 15;

export const GD_STARS_PER_COIN = 15;
export const GD_CLEAR_BONUS_STARS = 75;
export const GD_PB_BONUS_STARS = 25;
export const GD_PB_MIN_PERCENT = 10;

export const BASKETBALL_POINTS_PER_STAR = 2;
export const BASKETBALL_PB_BONUS_STARS = 20;
export const BASKETBALL_PB_MIN_SCORE = 8;

export const MAX_STARS_PER_RUN = 1000;

export const MINIGAME_DISPLAY_NAMES: Record<MinigameId, string> = {
  geometrydash: 'Geometry Dash',
  pacman: 'Pac-Man',
  tetris: 'Tetris',
  hangman: 'Hangman',
  minesweeper: 'Minesweeper',
  flappybird: 'Flappy Bird',
  snake: 'Classic Snake',
  g2048: '2048',
  breakout: 'Breakout',
  wordle: 'Wordle',
  basketball: 'Basketball Shootout',
};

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
  const gdStarsEarned = clampNonNegativeInt(obj.gdStarsEarned);
  const flappyStarsEarned = clampNonNegativeInt(obj.flappyStarsEarned);
  const snakeStarsEarned = clampNonNegativeInt(obj.snakeStarsEarned);
  const pacmanStarsEarned = clampNonNegativeInt(obj.pacmanStarsEarned);
  const hangmanStarsEarned = clampNonNegativeInt(obj.hangmanStarsEarned);
  const tetrisStarsEarned = clampNonNegativeInt(obj.tetrisStarsEarned);
  const minesweeperStarsEarned = clampNonNegativeInt(obj.minesweeperStarsEarned);
  const g2048StarsEarned = clampNonNegativeInt(obj.g2048StarsEarned);
  const breakoutStarsEarned = clampNonNegativeInt(obj.breakoutStarsEarned);
  const wordleStarsEarned = clampNonNegativeInt(obj.wordleStarsEarned);
  const basketballStarsEarned = clampNonNegativeInt(obj.basketballStarsEarned);

  const summedStars =
    gdStarsEarned +
    flappyStarsEarned +
    snakeStarsEarned +
    pacmanStarsEarned +
    hangmanStarsEarned +
    tetrisStarsEarned +
    minesweeperStarsEarned +
    g2048StarsEarned +
    breakoutStarsEarned +
    wordleStarsEarned +
    basketballStarsEarned;

  const totalStarsEarned = Math.max(
    clampNonNegativeInt(obj.totalStarsEarned),
    summedStars,
  );

  return {
    gdBestPercent: Math.min(100, clampNonNegativeInt(obj.gdBestPercent)),
    gdBestCoins: Math.min(3, clampNonNegativeInt(obj.gdBestCoins)),
    gdClears: clampNonNegativeInt(obj.gdClears),
    gdRuns: clampNonNegativeInt(obj.gdRuns),
    gdStarsEarned,
    flappyBestScore: clampNonNegativeInt(obj.flappyBestScore),
    flappyRuns: clampNonNegativeInt(obj.flappyRuns),
    flappyStarsEarned,
    snakeBestScore: clampNonNegativeInt(obj.snakeBestScore),
    snakeRuns: clampNonNegativeInt(obj.snakeRuns),
    snakeStarsEarned,
    pacmanBestScore: clampNonNegativeInt(obj.pacmanBestScore),
    pacmanRuns: clampNonNegativeInt(obj.pacmanRuns),
    pacmanStarsEarned,
    hangmanWins: clampNonNegativeInt(obj.hangmanWins),
    hangmanBestStreak: clampNonNegativeInt(obj.hangmanBestStreak),
    hangmanRuns: clampNonNegativeInt(obj.hangmanRuns),
    hangmanStarsEarned,
    tetrisBestScore: clampNonNegativeInt(obj.tetrisBestScore),
    tetrisRuns: clampNonNegativeInt(obj.tetrisRuns),
    tetrisStarsEarned,
    minesweeperWins: clampNonNegativeInt(obj.minesweeperWins),
    minesweeperBestTimeSec: clampNonNegativeInt(obj.minesweeperBestTimeSec),
    minesweeperRuns: clampNonNegativeInt(obj.minesweeperRuns),
    minesweeperStarsEarned,
    g2048BestScore: clampNonNegativeInt(obj.g2048BestScore),
    g2048Runs: clampNonNegativeInt(obj.g2048Runs),
    g2048StarsEarned,
    breakoutBestScore: clampNonNegativeInt(obj.breakoutBestScore),
    breakoutRuns: clampNonNegativeInt(obj.breakoutRuns),
    breakoutStarsEarned,
    wordleWins: clampNonNegativeInt(obj.wordleWins),
    wordleBestStreak: clampNonNegativeInt(obj.wordleBestStreak),
    wordleRuns: clampNonNegativeInt(obj.wordleRuns),
    wordleStarsEarned,
    basketballBestScore: clampNonNegativeInt(obj.basketballBestScore),
    basketballBestStreak: clampNonNegativeInt(obj.basketballBestStreak),
    basketballRuns: clampNonNegativeInt(obj.basketballRuns),
    basketballStarsEarned,
    totalStarsEarned,
    lastPlayedAt: clampNonNegativeInt(obj.lastPlayedAt),
  };
}

export function calculateGeometryDashStars(
  rawPercent: number,
  rawCoins: number,
  cleared: boolean,
  previousBestPercent: number,
): StarBreakdown {
  const percent = Math.min(100, Math.max(0, Math.floor(rawPercent)));
  const coins = Math.min(3, Math.max(0, Math.floor(rawCoins)));
  const prevBest = Math.min(100, Math.max(0, Math.floor(previousBestPercent)));
  const progressStars = Math.floor(percent / 2);
  const coinStars = coins * GD_STARS_PER_COIN;
  const clearStars = cleared ? GD_CLEAR_BONUS_STARS : 0;
  const baseStars = progressStars + coinStars + clearStars;
  const isNewBest = percent > prevBest;
  const newBestBonus =
    isNewBest && percent >= GD_PB_MIN_PERCENT ? GD_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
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
  return { baseStars, newBestBonus, starsEarned, isNewBest };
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
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculatePacmanStars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = Math.floor(score / PACMAN_POINTS_PER_STAR);
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= PACMAN_PB_MIN_SCORE ? PACMAN_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateTetrisStars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = Math.floor(score / TETRIS_POINTS_PER_STAR);
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= TETRIS_PB_MIN_SCORE ? TETRIS_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculate2048Stars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = Math.floor(score / G2048_POINTS_PER_STAR);
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= G2048_PB_MIN_SCORE ? G2048_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateBreakoutStars(
  rawScore: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const baseStars = Math.floor(score / BREAKOUT_POINTS_PER_STAR);
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= BREAKOUT_PB_MIN_SCORE ? BREAKOUT_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateHangmanStars(
  won: boolean,
  livesRemaining: number,
  currentStreak: number,
  previousBestStreak: number,
): StarBreakdown {
  if (!won) {
    return { baseStars: 0, newBestBonus: 0, starsEarned: 0, isNewBest: false };
  }
  const cleanLives = Math.max(0, Math.min(6, Math.floor(livesRemaining)));
  const cleanStreak = Math.max(1, Math.floor(currentStreak));
  const baseStars =
    HANGMAN_WIN_BASE_STARS + cleanLives * 2 + Math.min(25, (cleanStreak - 1) * 4);
  const isNewBest = cleanStreak > previousBestStreak;
  const newBestBonus =
    isNewBest && cleanStreak >= 2 ? HANGMAN_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateWordleStars(
  won: boolean,
  guessesUsed: number,
  currentStreak: number,
  previousBestStreak: number,
): StarBreakdown {
  if (!won) {
    return { baseStars: 0, newBestBonus: 0, starsEarned: 0, isNewBest: false };
  }
  const cleanGuesses = Math.max(1, Math.min(6, Math.floor(guessesUsed)));
  const cleanStreak = Math.max(1, Math.floor(currentStreak));
  const speedBonus = (6 - cleanGuesses) * 3;
  const baseStars =
    WORDLE_WIN_BASE_STARS + speedBonus + Math.min(25, (cleanStreak - 1) * 4);
  const isNewBest = cleanStreak > previousBestStreak;
  const newBestBonus =
    isNewBest && cleanStreak >= 2 ? WORDLE_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateMinesweeperStars(
  won: boolean,
  difficulty: 'beginner' | 'intermediate' | 'expert',
  elapsedSec: number,
  previousBestSec: number,
): StarBreakdown {
  if (!won) {
    return { baseStars: 0, newBestBonus: 0, starsEarned: 0, isNewBest: false };
  }
  const baseByDiff =
    difficulty === 'expert' ? 120 : difficulty === 'intermediate' ? 60 : 25;
  const parTime =
    difficulty === 'expert' ? 240 : difficulty === 'intermediate' ? 120 : 45;
  const speedBonus = Math.max(0, Math.min(25, Math.floor((parTime - elapsedSec) / 4)));
  const baseStars = baseByDiff + speedBonus;
  const isNewBest =
    elapsedSec > 0 && (previousBestSec === 0 || elapsedSec < previousBestSec);
  const newBestBonus = isNewBest ? MINESWEEPER_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateBasketballStars(
  rawScore: number,
  maxStreak: number,
  previousBest: number,
): StarBreakdown {
  const score = Math.max(0, Math.floor(rawScore));
  const best = Math.max(0, Math.floor(previousBest));
  const streakBonus = Math.min(20, Math.max(0, Math.floor(maxStreak) - 2) * 2);
  const baseStars =
    score > 0 ? Math.floor(score / BASKETBALL_POINTS_PER_STAR) + streakBonus : 0;
  const isNewBest = score > best;
  const newBestBonus =
    isNewBest && score >= BASKETBALL_PB_MIN_SCORE ? BASKETBALL_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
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

export function subscribeToAllMinigameStats(
  onUpdate: (statsMap: Record<string, UserMinigameStats>) => void,
): () => void {
  return dbOnValue(dbRef('minigames/stats'), (snap) => {
    if (!snap.exists()) {
      onUpdate({});
      return;
    }
    const raw = snap.val() as Record<string, unknown>;
    const normalized: Record<string, UserMinigameStats> = {};
    for (const [uid, val] of Object.entries(raw)) {
      normalized[uid] = normalizeMinigameStats(val);
    }
    onUpdate(normalized);
  });
}

const submittedRunIds = new Set<string>();

export interface MinigameRunMeta {
  won?: boolean;
  coins?: number;
  livesRemaining?: number;
  guessesUsed?: number;
  streak?: number;
  maxStreak?: number;
  difficulty?: 'beginner' | 'intermediate' | 'expert';
  elapsedSec?: number;
}

export interface RecordMinigameRunParams {
  actingUser: UserProfile;
  game: MinigameId;
  score: number;
  runId: string;
  meta?: MinigameRunMeta;
}

export interface RecordMinigameRunResult {
  ok: boolean;
  starsEarned: number;
  baseStars: number;
  newBestBonus: number;
  isNewBest: boolean;
  updatedBestScore: number;
  xpEarned?: number;
  leveledUp?: boolean;
  newLevel?: number;
  levelUpBonusStars?: number;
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
  meta,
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

        if (game === 'geometrydash') {
          const cleared = Boolean(meta?.won) || cleanScore >= 100;
          const pct = cleared ? 100 : Math.min(99, cleanScore);
          const coins = Math.min(3, Math.max(0, Math.floor(meta?.coins ?? 0)));
          const breakdown = calculateGeometryDashStars(
            pct,
            coins,
            cleared,
            curr.gdBestPercent,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            gdBestPercent: Math.max(curr.gdBestPercent, pct),
            gdBestCoins: Math.max(curr.gdBestCoins, coins),
            gdClears: curr.gdClears + (cleared ? 1 : 0),
            gdRuns: curr.gdRuns + 1,
            gdStarsEarned: curr.gdStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'flappybird') {
          const breakdown = calculateFlappyStars(cleanScore, curr.flappyBestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            flappyBestScore: Math.max(curr.flappyBestScore, cleanScore),
            flappyRuns: curr.flappyRuns + 1,
            flappyStarsEarned: curr.flappyStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'snake') {
          const breakdown = calculateSnakeStars(cleanScore, curr.snakeBestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            snakeBestScore: Math.max(curr.snakeBestScore, cleanScore),
            snakeRuns: curr.snakeRuns + 1,
            snakeStarsEarned: curr.snakeStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'pacman') {
          const breakdown = calculatePacmanStars(cleanScore, curr.pacmanBestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            pacmanBestScore: Math.max(curr.pacmanBestScore, cleanScore),
            pacmanRuns: curr.pacmanRuns + 1,
            pacmanStarsEarned: curr.pacmanStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'tetris') {
          const breakdown = calculateTetrisStars(cleanScore, curr.tetrisBestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            tetrisBestScore: Math.max(curr.tetrisBestScore, cleanScore),
            tetrisRuns: curr.tetrisRuns + 1,
            tetrisStarsEarned: curr.tetrisStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'g2048') {
          const breakdown = calculate2048Stars(cleanScore, curr.g2048BestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            g2048BestScore: Math.max(curr.g2048BestScore, cleanScore),
            g2048Runs: curr.g2048Runs + 1,
            g2048StarsEarned: curr.g2048StarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'breakout') {
          const breakdown = calculateBreakoutStars(cleanScore, curr.breakoutBestScore);
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            breakoutBestScore: Math.max(curr.breakoutBestScore, cleanScore),
            breakoutRuns: curr.breakoutRuns + 1,
            breakoutStarsEarned: curr.breakoutStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'hangman') {
          const won = Boolean(meta?.won);
          const streak = won ? Math.max(1, meta?.streak ?? 1) : 0;
          const breakdown = calculateHangmanStars(
            won,
            meta?.livesRemaining ?? 0,
            streak,
            curr.hangmanBestStreak,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            hangmanWins: curr.hangmanWins + (won ? 1 : 0),
            hangmanBestStreak: Math.max(curr.hangmanBestStreak, streak),
            hangmanRuns: curr.hangmanRuns + 1,
            hangmanStarsEarned: curr.hangmanStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'wordle') {
          const won = Boolean(meta?.won);
          const streak = won ? Math.max(1, meta?.streak ?? 1) : 0;
          const breakdown = calculateWordleStars(
            won,
            meta?.guessesUsed ?? 6,
            streak,
            curr.wordleBestStreak,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            wordleWins: curr.wordleWins + (won ? 1 : 0),
            wordleBestStreak: Math.max(curr.wordleBestStreak, streak),
            wordleRuns: curr.wordleRuns + 1,
            wordleStarsEarned: curr.wordleStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'basketball') {
          const maxStreak = Math.max(0, Math.floor(meta?.maxStreak ?? meta?.streak ?? 0));
          const breakdown = calculateBasketballStars(
            cleanScore,
            maxStreak,
            curr.basketballBestScore,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            basketballBestScore: Math.max(curr.basketballBestScore, cleanScore),
            basketballBestStreak: Math.max(curr.basketballBestStreak, maxStreak),
            basketballRuns: curr.basketballRuns + 1,
            basketballStarsEarned: curr.basketballStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else {
          // Minesweeper
          const won = Boolean(meta?.won);
          const diff = meta?.difficulty ?? 'beginner';
          const elapsedSec = Math.max(1, Math.floor(meta?.elapsedSec ?? cleanScore));
          const breakdown = calculateMinesweeperStars(
            won,
            diff,
            elapsedSec,
            curr.minesweeperBestTimeSec,
          );
          computedBreakdown = breakdown;
          const nextBestTime = won
            ? curr.minesweeperBestTimeSec === 0
              ? elapsedSec
              : Math.min(curr.minesweeperBestTimeSec, elapsedSec)
            : curr.minesweeperBestTimeSec;
          nextStats = {
            ...curr,
            minesweeperWins: curr.minesweeperWins + (won ? 1 : 0),
            minesweeperBestTimeSec: nextBestTime,
            minesweeperRuns: curr.minesweeperRuns + 1,
            minesweeperStarsEarned:
              curr.minesweeperStarsEarned + breakdown.starsEarned,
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
      game === 'geometrydash'
        ? nextStats.gdBestPercent
        : game === 'flappybird'
          ? nextStats.flappyBestScore
          : game === 'snake'
            ? nextStats.snakeBestScore
            : game === 'pacman'
              ? nextStats.pacmanBestScore
              : game === 'tetris'
                ? nextStats.tetrisBestScore
                : game === 'g2048'
                  ? nextStats.g2048BestScore
                  : game === 'breakout'
                    ? nextStats.breakoutBestScore
                    : game === 'hangman'
                      ? nextStats.hangmanBestStreak
                      : game === 'wordle'
                        ? nextStats.wordleBestStreak
                        : game === 'basketball'
                          ? nextStats.basketballBestScore
                          : nextStats.minesweeperBestTimeSec;

    const xpToAdd =
      cleanScore > 0 || Boolean(meta?.won)
        ? Math.min(250, Math.max(12, computedBreakdown.starsEarned * 2 + 10))
        : 5;

    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);
    const starsToAdd = computedBreakdown.starsEarned;
    let leveledUp = false;
    let newLevel = computeLevelProgress(actingUser.xp ?? 0).level;
    let levelUpBonusStars = 0;

    const userTx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      const currXp =
        typeof baseObj.xp === 'number' && Number.isFinite(baseObj.xp)
          ? Math.max(0, Math.floor(baseObj.xp))
          : 0;
      const prevLevel = computeLevelProgress(currXp).level;
      const nextXp = currXp + xpToAdd;
      const nextProgress = computeLevelProgress(nextXp);
      const didLevel = nextProgress.level > prevLevel;
      const lvlBonus = didLevel
        ? computeLevelUpBonusStars(prevLevel, nextProgress.level)
        : 0;

      leveledUp = didLevel;
      newLevel = nextProgress.level;
      levelUpBonusStars = lvlBonus;

      return {
        ...baseObj,
        stars: currStars + starsToAdd + lvlBonus,
        xp: nextXp,
        level: nextProgress.level,
        updatedAt: now,
      };
    });

    if (!userTx.committed) {
      return {
        ok: false,
        ...computedBreakdown,
        updatedBestScore,
        stats: nextStats,
        error: 'Could not update your Stars and XP right now.',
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
          : (actingUser.stars ?? DEFAULT_STARTING_STARS) +
            starsToAdd +
            levelUpBonusStars,
    });

    syncUserProfileLocalCache(updatedUser);

    return {
      ok: true,
      ...computedBreakdown,
      starsEarned: starsToAdd + levelUpBonusStars,
      xpEarned: xpToAdd,
      leveledUp,
      newLevel,
      levelUpBonusStars,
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
