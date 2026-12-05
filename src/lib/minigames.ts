import { dbGet, dbOnValue, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  toSafeRtdbKey,
  type UserProfile,
} from './storage';
import { dbPush, dbSet } from './rtdb';
import {
  computeLevelProgress,
  computeLevelUpBonusStars,
} from './xp';
import {
  CHEAT_TOKEN_CLAWBACK_RATIO,
  CHEAT_TOKEN_DURATION_MS,
  getEffectiveCheatTokenExpiresAt,
  isDeveloperCheatUser,
  publishCheatTokenAnnouncement,
} from './cheatMenu';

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
  | 'basketball'
  | 'stoptimer'
  | 'mcwordle'
  | 'backrooms';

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
  stopTimerBestScore: number;
  stopTimerExactHits: number;
  stopTimerRuns: number;
  stopTimerStarsEarned: number;
  mcWordleWins: number;
  mcWordleBestStreak: number;
  mcWordleRuns: number;
  mcWordleStarsEarned: number;
  backroomsKeysFound: number;
  backroomsBestKeys: number;
  backroomsRuns: number;
  backroomsStarsEarned: number;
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
  stopTimerBestScore: 0,
  stopTimerExactHits: 0,
  stopTimerRuns: 0,
  stopTimerStarsEarned: 0,
  mcWordleWins: 0,
  mcWordleBestStreak: 0,
  mcWordleRuns: 0,
  mcWordleStarsEarned: 0,
  backroomsKeysFound: 0,
  backroomsBestKeys: 0,
  backroomsRuns: 0,
  backroomsStarsEarned: 0,
  totalStarsEarned: 0,
  lastPlayedAt: 0,
};

export const FLAPPY_STARS_PER_PIPE = 5;
export const FLAPPY_PB_BONUS_STARS = 20;
export const FLAPPY_PB_MIN_SCORE = 3;
export const FLAPPY_REVIVE_COST_STARS = 100;
export const FLAPPY_REVIVE_RECIPIENT_EMAIL = 'developer@gmail.com';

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

export const STOP_TIMER_EXACT_STARS = 50;
export const STOP_TIMER_PB_BONUS_STARS = 15;

export const MCWORDLE_WIN_BASE_STARS = 22;
export const MCWORDLE_PB_BONUS_STARS = 18;

export const BACKROOMS_STARS_PER_KEY = 100;

export const MAX_STARS_PER_RUN = 1000;

export const CHEAT_TOKEN_DROP_ODDS = 100_000;
export const CHEAT_TOKEN_DEV_EMAIL = 'developer@gmail.com';
export const CHEAT_TOKEN_SECRET_WORD = 'developer';

export function rollCheatTokenChance(odds = CHEAT_TOKEN_DROP_ODDS): boolean {
  const cleanOdds = Math.max(1, Math.floor(odds));
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    const maxUnbiased = Math.floor(0x1_0000_0000 / cleanOdds) * cleanOdds;
    let val = 0;
    do {
      crypto.getRandomValues(buf);
      val = buf[0] ?? 0;
    } while (val >= maxUnbiased);
    return val % cleanOdds === 0;
  }
  return Math.floor(Math.random() * cleanOdds) === 0;
}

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
  stoptimer: 'Stop the Timer',
  mcwordle: 'Minecraft Wordle',
  backrooms: 'The Backrooms (PSX)',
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
  const stopTimerStarsEarned = clampNonNegativeInt(obj.stopTimerStarsEarned);
  const mcWordleStarsEarned = clampNonNegativeInt(obj.mcWordleStarsEarned);
  const backroomsStarsEarned = clampNonNegativeInt(obj.backroomsStarsEarned);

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
    basketballStarsEarned +
    stopTimerStarsEarned +
    mcWordleStarsEarned +
    backroomsStarsEarned;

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
    stopTimerBestScore: Math.min(1000, clampNonNegativeInt(obj.stopTimerBestScore)),
    stopTimerExactHits: clampNonNegativeInt(obj.stopTimerExactHits),
    stopTimerRuns: clampNonNegativeInt(obj.stopTimerRuns),
    stopTimerStarsEarned,
    mcWordleWins: clampNonNegativeInt(obj.mcWordleWins),
    mcWordleBestStreak: clampNonNegativeInt(obj.mcWordleBestStreak),
    mcWordleRuns: clampNonNegativeInt(obj.mcWordleRuns),
    mcWordleStarsEarned,
    backroomsKeysFound: clampNonNegativeInt(obj.backroomsKeysFound),
    backroomsBestKeys: clampNonNegativeInt(obj.backroomsBestKeys),
    backroomsRuns: clampNonNegativeInt(obj.backroomsRuns),
    backroomsStarsEarned,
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

export function calculateStopTimerStars(
  rawDiffMs: number,
  blindMode: boolean,
  previousBestScore: number,
): StarBreakdown {
  const diffMs = Math.max(0, Math.round(rawDiffMs));
  const accuracyScore = Math.max(0, 1000 - diffMs);
  let baseStars = 0;
  if (diffMs <= 9) baseStars = STOP_TIMER_EXACT_STARS;
  else if (diffMs <= 25) baseStars = 30;
  else if (diffMs <= 55) baseStars = 20;
  else if (diffMs <= 110) baseStars = 12;
  else if (diffMs <= 250) baseStars = 6;
  else if (diffMs <= 500) baseStars = 2;

  if (blindMode && baseStars > 0) {
    baseStars = Math.round(baseStars * 1.5);
  }
  const isNewBest = accuracyScore > previousBestScore;
  const newBestBonus =
    isNewBest && accuracyScore >= 950 ? STOP_TIMER_PB_BONUS_STARS : 0;
  const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
  return { baseStars, newBestBonus, starsEarned, isNewBest };
}

export function calculateMcWordleStars(
  won: boolean,
  guessesUsed: number,
  currentStreak: number,
  previousBestStreak: number,
): StarBreakdown {
  if (!won) {
    return { baseStars: 0, newBestBonus: 0, starsEarned: 0, isNewBest: false };
  }
  const cleanGuesses = Math.max(1, Math.min(5, Math.floor(guessesUsed)));
  const cleanStreak = Math.max(1, Math.floor(currentStreak));
  const speedBonus = (5 - cleanGuesses) * 5;
  const baseStars =
    MCWORDLE_WIN_BASE_STARS + speedBonus + Math.min(25, (cleanStreak - 1) * 4);
  const isNewBest = cleanStreak > previousBestStreak;
  const newBestBonus =
    isNewBest && cleanStreak >= 2 ? MCWORDLE_PB_BONUS_STARS : 0;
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
  alreadyCreditedPipes?: number;
  pbBonusClaimed?: boolean;
  isReviveContinuation?: boolean;
  diffMs?: number;
  blindMode?: boolean;
  keysDelta?: number;
  isNewSession?: boolean;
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
  cheatTokenAwarded?: boolean;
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
          const alreadyCredited = Math.max(
            0,
            Math.floor(meta?.alreadyCreditedPipes ?? 0),
          );
          const pbAlreadyClaimed = Boolean(meta?.pbBonusClaimed);
          const isReviveCont = Boolean(meta?.isReviveContinuation);
          const deltaPipes = Math.max(0, cleanScore - alreadyCredited);
          const baseStars = deltaPipes * FLAPPY_STARS_PER_PIPE;
          const isNewBest = cleanScore > curr.flappyBestScore;
          const newBestBonus =
            !pbAlreadyClaimed && isNewBest && cleanScore >= FLAPPY_PB_MIN_SCORE
              ? FLAPPY_PB_BONUS_STARS
              : 0;
          const starsEarned = Math.min(MAX_STARS_PER_RUN, baseStars + newBestBonus);
          const breakdown: StarBreakdown = {
            baseStars,
            newBestBonus,
            starsEarned,
            isNewBest,
          };
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            flappyBestScore: Math.max(curr.flappyBestScore, cleanScore),
            flappyRuns: curr.flappyRuns + (isReviveCont ? 0 : 1),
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
        } else if (game === 'stoptimer') {
          const diffMs = Math.max(0, Math.round(meta?.diffMs ?? Math.max(0, 1000 - cleanScore)));
          const blindMode = Boolean(meta?.blindMode);
          const accuracyScore = Math.max(0, 1000 - diffMs);
          const isExact = diffMs <= 9;
          const breakdown = calculateStopTimerStars(
            diffMs,
            blindMode,
            curr.stopTimerBestScore,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            stopTimerBestScore: Math.max(curr.stopTimerBestScore, accuracyScore),
            stopTimerExactHits: curr.stopTimerExactHits + (isExact ? 1 : 0),
            stopTimerRuns: curr.stopTimerRuns + 1,
            stopTimerStarsEarned: curr.stopTimerStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'mcwordle') {
          const won = Boolean(meta?.won);
          const streak = won ? Math.max(1, meta?.streak ?? 1) : 0;
          const breakdown = calculateMcWordleStars(
            won,
            meta?.guessesUsed ?? 5,
            streak,
            curr.mcWordleBestStreak,
          );
          computedBreakdown = breakdown;
          nextStats = {
            ...curr,
            mcWordleWins: curr.mcWordleWins + (won ? 1 : 0),
            mcWordleBestStreak: Math.max(curr.mcWordleBestStreak, streak),
            mcWordleRuns: curr.mcWordleRuns + 1,
            mcWordleStarsEarned: curr.mcWordleStarsEarned + breakdown.starsEarned,
            totalStarsEarned: curr.totalStarsEarned + breakdown.starsEarned,
            lastPlayedAt: now,
          };
        } else if (game === 'backrooms') {
          const keysDelta = Math.max(0, Math.floor(meta?.keysDelta ?? 1));
          const starsEarned = Math.min(
            MAX_STARS_PER_RUN,
            keysDelta * BACKROOMS_STARS_PER_KEY,
          );
          const isNewBest = cleanScore > curr.backroomsBestKeys;
          computedBreakdown = {
            baseStars: starsEarned,
            newBestBonus: 0,
            starsEarned,
            isNewBest,
          };
          nextStats = {
            ...curr,
            backroomsKeysFound: curr.backroomsKeysFound + keysDelta,
            backroomsBestKeys: Math.max(curr.backroomsBestKeys, cleanScore),
            backroomsRuns: curr.backroomsRuns + (meta?.isNewSession ? 1 : 0),
            backroomsStarsEarned: curr.backroomsStarsEarned + starsEarned,
            totalStarsEarned: curr.totalStarsEarned + starsEarned,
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
                          : game === 'stoptimer'
                            ? nextStats.stopTimerBestScore
                            : game === 'mcwordle'
                              ? nextStats.mcWordleBestStreak
                              : game === 'backrooms'
                                ? nextStats.backroomsBestKeys
                                : nextStats.minesweeperBestTimeSec;

    const xpToAdd =
      cleanScore > 0 || Boolean(meta?.won)
        ? Math.min(250, Math.max(12, computedBreakdown.starsEarned * 2 + 10))
        : 5;

    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);
    const starsToAdd = computedBreakdown.starsEarned;
    const cheatTokenAwarded = rollCheatTokenChance();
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
      const currCheatTokens =
        typeof baseObj.cheatTokens === 'number' && Number.isFinite(baseObj.cheatTokens)
          ? Math.max(0, Math.floor(baseObj.cheatTokens))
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

      const isDev = isDeveloperCheatUser(baseObj);
      const currExp = getEffectiveCheatTokenExpiresAt(baseObj);
      let nextStars = currStars + starsToAdd + lvlBonus;
      let tokenUpdates: Partial<UserProfile> = {};

      if (cheatTokenAwarded) {
        if (!isDev && currCheatTokens > 0 && currExp !== null && now >= currExp) {
          const prevCheated =
            typeof baseObj.cheatTokenCheatedShards === 'number' &&
            Number.isFinite(baseObj.cheatTokenCheatedShards)
              ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
              : 0;
          const clawback = Math.floor(prevCheated * CHEAT_TOKEN_CLAWBACK_RATIO);
          nextStars = Math.max(0, nextStars - clawback);
          tokenUpdates = {
            cheatTokens: 1,
            cheatTokenUnlockedAt: now,
            cheatTokenExpiresAt: now + CHEAT_TOKEN_DURATION_MS,
            cheatTokenCheatedShards: 0,
            cheatTokenDailyDate: null,
            cheatTokenDailyUsed: 0,
            cheatTokenLastClawbackAmount: clawback,
            cheatTokenLastClawbackAt: now,
          };
        } else {
          const baseExpStart =
            !isDev && currExp !== null && currExp > now ? currExp : now;
          tokenUpdates = {
            cheatTokens: currCheatTokens + 1,
            cheatTokenUnlockedAt: baseObj.cheatTokenUnlockedAt ?? now,
            cheatTokenExpiresAt: isDev
              ? null
              : baseExpStart + CHEAT_TOKEN_DURATION_MS,
          };
        }
      }

      return {
        ...baseObj,
        stars: nextStars,
        xp: nextXp,
        level: nextProgress.level,
        ...tokenUpdates,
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
      cheatTokens:
        typeof committedRaw?.cheatTokens === 'number'
          ? committedRaw.cheatTokens
          : (actingUser.cheatTokens ?? 0) + (cheatTokenAwarded ? 1 : 0),
    });

    syncUserProfileLocalCache(updatedUser);

    if (cheatTokenAwarded) {
      await publishCheatTokenAnnouncement({
        userId: actingUser.id,
        username: actingUser.username,
        displayName: actingUser.displayName,
        game,
        source: 'drop',
        createdAt: now,
      });
    }

    return {
      ok: true,
      ...computedBreakdown,
      starsEarned: starsToAdd + levelUpBonusStars,
      xpEarned: xpToAdd,
      leveledUp,
      newLevel,
      levelUpBonusStars,
      cheatTokenAwarded,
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

async function resolveUserIdByEmail(targetEmail: string): Promise<string | null> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  if (!cleanEmail) return null;

  try {
    const emailSnap = await dbGet(dbRef(`index/byEmail/${toSafeRtdbKey(cleanEmail)}`));
    if (emailSnap.exists()) {
      const uid = String(emailSnap.val() || '').trim();
      if (uid) return uid;
    }
  } catch {
    // Fallback to scanning users
  }

  try {
    const usersSnap = await dbGet(dbRef('users'));
    if (usersSnap.exists()) {
      const users = usersSnap.val() as Record<string, Partial<UserProfile> | undefined>;
      for (const [uid, rec] of Object.entries(users)) {
        if (rec?.email && rec.email.trim().toLowerCase() === cleanEmail) {
          return uid;
        }
      }
    }
  } catch {
    // Ignore scan failure
  }

  return null;
}

export async function payFlappyBirdRevive(
  actingUser: UserProfile,
  cost = FLAPPY_REVIVE_COST_STARS,
): Promise<{
  ok: boolean;
  user?: UserProfile;
  developerCredited?: boolean;
  error?: string;
}> {
  const reviveCost = Math.max(1, Math.floor(cost));
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in to revive.' };
  }

  let debited = false;
  let updatedSender: UserProfile | undefined;

  try {
    const preSnap = await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);
    const preVal =
      preSnap && preSnap.exists() && typeof preSnap.val() === 'object'
        ? (preSnap.val() as Partial<UserProfile>)
        : null;
    let insufficient = false;

    const debitTx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      insufficient = false;
      const baseObj =
        raw && typeof raw === 'object'
          ? (raw as Partial<UserProfile>)
          : preVal ?? actingUser;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      if (currStars < reviveCost) {
        insufficient = true;
        return undefined;
      }
      return {
        ...baseObj,
        stars: currStars - reviveCost,
        updatedAt: Date.now(),
      };
    });

    if (insufficient || !debitTx.committed) {
      return {
        ok: false,
        error: insufficient
          ? `You need at least ${reviveCost} Stars to revive.`
          : 'Could not process Flappy Bird revive right now.',
      };
    }

    debited = true;
    const committedRaw =
      debitTx.value && typeof debitTx.value === 'object'
        ? (debitTx.value as Partial<UserProfile>)
        : {};
    updatedSender = normalizeUserProfile({
      ...actingUser,
      ...committedRaw,
      id: actingUser.id,
      stars:
        typeof committedRaw.stars === 'number'
          ? committedRaw.stars
          : Math.max(0, (actingUser.stars ?? DEFAULT_STARTING_STARS) - reviveCost),
    });
    syncUserProfileLocalCache(updatedSender);

    const devUserId = await resolveUserIdByEmail(FLAPPY_REVIVE_RECIPIENT_EMAIL);
    const now = Date.now();
    let developerCredited = false;

    if (devUserId) {
      try {
        const devSnap = await dbGet(dbRef(`users/${devUserId}`)).catch(() => null);
        const devPreVal =
          devSnap && devSnap.exists() && typeof devSnap.val() === 'object'
            ? (devSnap.val() as Partial<UserProfile>)
            : null;

        const devTx = await dbRunTransaction(dbRef(`users/${devUserId}`), (raw) => {
          const source =
            raw && typeof raw === 'object'
              ? (raw as Partial<UserProfile>)
              : devPreVal;
          if (!source || typeof source !== 'object') {
            return {
              id: devUserId,
              email: FLAPPY_REVIVE_RECIPIENT_EMAIL,
              stars: DEFAULT_STARTING_STARS + reviveCost,
              updatedAt: now,
            };
          }
          const currStars =
            typeof source.stars === 'number' && Number.isFinite(source.stars)
              ? Math.max(0, Math.floor(source.stars))
              : DEFAULT_STARTING_STARS;
          return {
            ...source,
            stars: currStars + reviveCost,
            updatedAt: now,
          };
        });

        developerCredited = Boolean(devTx.committed);

        if (
          developerCredited &&
          devUserId === actingUser.id &&
          devTx.value &&
          typeof devTx.value === 'object'
        ) {
          const selfUpdated = normalizeUserProfile({
            ...updatedSender,
            ...(devTx.value as Partial<UserProfile>),
            id: actingUser.id,
          });
          updatedSender = selfUpdated;
          syncUserProfileLocalCache(selfUpdated);
        }

        if (developerCredited && devUserId !== actingUser.id) {
          const inboxRef = dbPush(dbRef(`starTips/inbox/${devUserId}`));
          const tipId =
            inboxRef.key || `revive_${now}_${Math.random().toString(36).slice(2, 6)}`;
          await dbSet(dbRef(`starTips/inbox/${devUserId}/${tipId}`), {
            id: tipId,
            senderId: actingUser.id,
            senderName: actingUser.displayName || actingUser.username,
            senderAvatarUrl: actingUser.avatarUrl ?? null,
            amount: reviveCost,
            preview: 'Flappy Bird Revive',
            createdAt: now,
          }).catch(() => {});
        }
      } catch {
        developerCredited = false;
      }
    }

    if (!developerCredited) {
      await dbRunTransaction(
        dbRef('flappyRevives/unclaimedDeveloperStars'),
        (curr) => {
          const prev =
            typeof curr === 'number' && Number.isFinite(curr)
              ? Math.max(0, Math.floor(curr))
              : 0;
          return prev + reviveCost;
        },
      ).catch(() => {});
    }

    try {
      const logRef = dbPush(dbRef('flappyRevives/history'));
      const logId = logRef.key || `rev_${now}`;
      await dbSet(dbRef(`flappyRevives/history/${logId}`), {
        id: logId,
        userId: actingUser.id,
        username: actingUser.username,
        recipientEmail: FLAPPY_REVIVE_RECIPIENT_EMAIL,
        recipientUserId: devUserId ?? null,
        amount: reviveCost,
        developerCredited,
        createdAt: now,
      });
    } catch {
      // Ignore non-critical history logging failures
    }

    return {
      ok: true,
      user: updatedSender,
      developerCredited,
    };
  } catch (err) {
    if (debited) {
      await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
        const baseObj =
          raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
        const currStars =
          typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
            ? Math.max(0, Math.floor(baseObj.stars))
            : DEFAULT_STARTING_STARS;
        return {
          ...baseObj,
          stars: currStars + reviveCost,
          updatedAt: Date.now(),
        };
      })
        .then((tx) => {
          if (tx.committed && tx.value && typeof tx.value === 'object') {
            syncUserProfileLocalCache(
              normalizeUserProfile({
                ...actingUser,
                ...(tx.value as Partial<UserProfile>),
                id: actingUser.id,
              }),
            );
          }
        })
        .catch(() => {});
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not complete revive.',
    };
  }
}

export async function grantCheatToken(
  actingUser: UserProfile,
  source: 'drop' | 'developer_code',
  game?: MinigameId,
): Promise<{
  ok: boolean;
  cheatTokens: number;
  user?: UserProfile;
  error?: string;
}> {
  if (!actingUser?.id) {
    return {
      ok: false,
      cheatTokens: 0,
      error: 'You must be signed in to receive the Cheat Token.',
    };
  }

  const now = Date.now();
  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);

    const tx = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const isDev = isDeveloperCheatUser(baseObj);
      const currTokens =
        typeof baseObj.cheatTokens === 'number' && Number.isFinite(baseObj.cheatTokens)
          ? Math.max(0, Math.floor(baseObj.cheatTokens))
          : 0;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      const currExp = getEffectiveCheatTokenExpiresAt(baseObj);

      if (!isDev && currTokens > 0 && currExp !== null && now >= currExp) {
        const prevCheated =
          typeof baseObj.cheatTokenCheatedShards === 'number' &&
          Number.isFinite(baseObj.cheatTokenCheatedShards)
            ? Math.max(0, Math.floor(baseObj.cheatTokenCheatedShards))
            : 0;
        const clawback = Math.floor(prevCheated * CHEAT_TOKEN_CLAWBACK_RATIO);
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

      const baseExpStart = !isDev && currExp !== null && currExp > now ? currExp : now;

      return {
        ...baseObj,
        cheatTokens: currTokens + 1,
        cheatTokenUnlockedAt: baseObj.cheatTokenUnlockedAt ?? now,
        cheatTokenExpiresAt: isDev ? null : baseExpStart + CHEAT_TOKEN_DURATION_MS,
        updatedAt: now,
      };
    });

    if (!tx.committed) {
      return {
        ok: false,
        cheatTokens: actingUser.cheatTokens ?? 0,
        error: 'Could not save Cheat Token right now.',
      };
    }

    const committedRaw =
      tx.value && typeof tx.value === 'object'
        ? (tx.value as Partial<UserProfile>)
        : null;

    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...(committedRaw ?? {}),
      id: actingUser.id,
      cheatTokens:
        typeof committedRaw?.cheatTokens === 'number'
          ? committedRaw.cheatTokens
          : (actingUser.cheatTokens ?? 0) + 1,
    });

    syncUserProfileLocalCache(updatedUser);

    await publishCheatTokenAnnouncement({
      userId: actingUser.id,
      username: actingUser.username,
      displayName: actingUser.displayName,
      game,
      source,
      createdAt: now,
    });

    try {
      const logRef = dbPush(dbRef('cheatTokens/history'));
      const logId = logRef.key || `ct_${now}`;
      await dbSet(dbRef(`cheatTokens/history/${logId}`), {
        id: logId,
        userId: actingUser.id,
        username: actingUser.username,
        source,
        game: game ?? null,
        totalTokens: updatedUser.cheatTokens ?? 1,
        createdAt: now,
      });
    } catch {
      // Non-critical history log
    }

    return {
      ok: true,
      cheatTokens: updatedUser.cheatTokens ?? 1,
      user: updatedUser,
    };
  } catch (err) {
    return {
      ok: false,
      cheatTokens: actingUser.cheatTokens ?? 0,
      error: err instanceof Error ? err.message : 'Failed to grant Cheat Token.',
    };
  }
}
