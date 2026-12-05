import { useCallback, useEffect, useState } from 'react';
import {
  Bomb,
  ChevronRight,
  Grid2x2,
  Hash,
  Layers,
  Pickaxe,
  Sparkles,
  Timer,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  BASKETBALL_POINTS_PER_STAR,
  BREAKOUT_POINTS_PER_STAR,
  EMPTY_MINIGAME_STATS,
  FLAPPY_PB_BONUS_STARS,
  FLAPPY_REVIVE_COST_STARS,
  FLAPPY_STARS_PER_PIPE,
  G2048_POINTS_PER_STAR,
  GD_CLEAR_BONUS_STARS,
  GD_STARS_PER_COIN,
  HANGMAN_WIN_BASE_STARS,
  MCWORDLE_WIN_BASE_STARS,
  MINIGAME_DISPLAY_NAMES,
  PACMAN_POINTS_PER_STAR,
  SNAKE_PB_BONUS_STARS,
  SNAKE_STARS_PER_APPLE,
  STOP_TIMER_EXACT_STARS,
  TETRIS_POINTS_PER_STAR,
  WORDLE_WIN_BASE_STARS,
  payFlappyBirdRevive,
  recordMinigameRun,
  subscribeToUserMinigameStats,
  type MinigameId,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
  type UserMinigameStats,
} from '../lib/minigames';
import { updateOwnPresenceActivity } from '../lib/servers';
import { GeometryDashGame } from './GeometryDashGame';
import { BasketballGame } from './BasketballGame';
import { FlappyBirdGame } from './FlappyBirdGame';
import { SnakeGame } from './SnakeGame';
import { PacManGame } from './PacManGame';
import { HangmanGame } from './HangmanGame';
import { TetrisGame } from './TetrisGame';
import { MinesweeperGame } from './MinesweeperGame';
import { Game2048 } from './Game2048';
import { BreakoutGame } from './BreakoutGame';
import { WordleGame } from './WordleGame';
import { StopTimerGame } from './StopTimerGame';
import { MinecraftWordleGame } from './MinecraftWordleGame';
import { CheatTokenUnlockOverlay } from './CheatTokenUnlockOverlay';
import { useCheatTokenUnlock } from '../lib/useCheatTokenTrigger';

interface MinigamesHubViewProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore: () => void;
}

export function MinigamesHubView({
  user,
  onUserUpdated,
  onOpenStore,
}: MinigamesHubViewProps) {
  const [activeGame, setActiveGame] = useState<MinigameId>('geometrydash');
  const [muted, setMuted] = useState(false);
  const [stats, setStats] = useState<UserMinigameStats>(EMPTY_MINIGAME_STATS);
  const [bannerMsg, setBannerMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    return subscribeToUserMinigameStats(user.id, setStats);
  }, [user.id]);

  // Broadcast "Now Playing" activity while in Minigames Arcade
  useEffect(() => {
    const gameName = MINIGAME_DISPLAY_NAMES[activeGame] || 'Minigames';
    void updateOwnPresenceActivity(user.id, { gameId: activeGame, gameName });
    const heartbeat = window.setInterval(() => {
      void updateOwnPresenceActivity(user.id, { gameId: activeGame, gameName });
    }, 45_000);
    return () => {
      window.clearInterval(heartbeat);
      void updateOwnPresenceActivity(user.id, null);
    };
  }, [user.id, activeGame]);

  useEffect(() => {
    if (!bannerMsg) return;
    const timer = window.setTimeout(() => setBannerMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [bannerMsg]);

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const userCheatTokens =
    typeof user.cheatTokens === 'number' && Number.isFinite(user.cheatTokens)
      ? Math.max(0, Math.floor(user.cheatTokens))
      : 0;

  const {
    overlayState: cheatOverlay,
    triggerCheatTokenCinematic,
    closeCheatTokenCinematic,
    rollEarlyRoundDeath,
  } = useCheatTokenUnlock({
    user,
    activeGame,
    keyboardActive: true,
    onUserUpdated,
  });

  const handleRunComplete = useCallback(
    async (
      game: MinigameId,
      score: number,
      runId: string,
      meta?: MinigameRunMeta,
    ): Promise<RecordMinigameRunResult | null> => {
      const res = await recordMinigameRun({
        actingUser: user,
        game,
        score,
        runId,
        meta,
      });

      if (res.stats) {
        setStats(res.stats);
      }

      if (res.ok && res.user) {
        onUserUpdated(res.user);
        if (res.cheatTokenAwarded) {
          triggerCheatTokenCinematic(res.user.cheatTokens ?? 1);
        }
        const xpNote = res.xpEarned ? ` · +${res.xpEarned} XP` : '';
        const lvlNote = res.leveledUp ? ` · Level Up! Lv ${res.newLevel}` : '';
        if (res.starsEarned > 0) {
          setBannerMsg({
            text:
              res.newBestBonus > 0
                ? `New personal best! Earned +${res.starsEarned.toLocaleString()} Stars (+${res.newBestBonus} PB)${xpNote}${lvlNote}`
                : `Run complete — earned +${res.starsEarned.toLocaleString()} Stars${xpNote}${lvlNote}`,
          });
        } else if (res.xpEarned) {
          setBannerMsg({
            text: `Run complete — earned +${res.xpEarned} XP${lvlNote}`,
          });
        }
      } else if (!res.ok && res.error) {
        setBannerMsg({ text: res.error, isError: true });
      }

      return res;
    },
    [onUserUpdated, triggerCheatTokenCinematic, user],
  );

  const handleFlappyRevive = useCallback(async () => {
    const res = await payFlappyBirdRevive(user, FLAPPY_REVIVE_COST_STARS);
    if (res.ok && res.user) {
      onUserUpdated(res.user);
      setBannerMsg({
        text: `Revived in Flappy Bird! ${FLAPPY_REVIVE_COST_STARS} Stars sent to developer@gmail.com.`,
      });
    } else if (!res.ok && res.error) {
      setBannerMsg({ text: res.error, isError: true });
    }
    return { ok: res.ok, error: res.error };
  }, [onUserUpdated, user]);

  return (
    <div className="space-y-5 pb-8">
      {/* Header Row */}
      <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Minigames Arcade
          </h1>
          <p className="text-xs sm:text-sm text-white/60">
            Play 13 arcade &amp; puzzle games to earn Stars and XP · Total
            earned:{' '}
            <span className="text-amber-200 font-semibold tabular-nums">
              {stats.totalStarsEarned.toLocaleString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {userCheatTokens > 0 && (
            <div
              title="Cheat Token"
              className="h-9 px-3 rounded-xl bg-amber-500/15 border border-amber-400/35 inline-flex items-center gap-2 text-xs font-bold text-amber-200 tabular-nums"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Cheat Token ×{userCheatTokens.toLocaleString()}</span>
            </div>
          )}

          <div className="h-9 px-3 rounded-xl bg-white/[0.05] border border-white/12 inline-flex items-center gap-2 text-xs font-semibold text-amber-200 tabular-nums">
            <img
              src="/stars.png"
              alt=""
              className="w-4 h-4 object-contain shrink-0"
            />
            <span>{userStars.toLocaleString()} Stars</span>
          </div>

          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            title={muted ? 'Unmute game audio' : 'Mute game audio'}
            className="h-9 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-white/60" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-white" />
            )}
            <span>{muted ? 'Muted' : 'Sound On'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenStore}
            className="h-9 px-3 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-1 hover:bg-white/90 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Vitro Store</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Featured Geometry Dash + Classic Replicas Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {/* Geometry Dash: Stereo Madness (Featured Full-Width Card) */}
        <button
          type="button"
          onClick={() => setActiveGame('geometrydash')}
          className={`sm:col-span-2 lg:col-span-3 rounded-2xl border p-3.5 sm:p-4 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
            activeGame === 'geometrydash'
              ? 'border-emerald-400/60 bg-gradient-to-r from-[#1a33ff]/25 via-[#7b1aff]/20 to-emerald-500/15 shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-[#00ff00] border-2 border-[#00ffff] shadow-[0_0_14px_rgba(0,255,255,0.35)] flex flex-col items-center justify-center shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 bg-[#00ffff] block" />
              <span className="w-1.5 h-1.5 bg-[#00ffff] block" />
            </div>
            <span className="w-5 h-1.5 bg-[#00ffff] mt-1.5 block" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm sm:text-base font-bold text-white truncate">
                Geometry Dash · Stereo Madness
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-emerald-300 tabular-nums shrink-0">
                Best {stats.gdBestPercent}% · {stats.gdBestCoins}/3 coins
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-white/65 truncate">
              1:1 Stereo Madness replica · +1 Star / 2% · +{GD_STARS_PER_COIN} / coin · +{GD_CLEAR_BONUS_STARS} Clear
            </p>
          </div>
        </button>

        {/* Basketball Shootout */}
        <button
          type="button"
          onClick={() => setActiveGame('basketball')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'basketball'
              ? 'border-orange-400/50 bg-orange-500/[0.12] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center shrink-0">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-400 to-orange-700 border border-orange-950 block" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white truncate">
                Basketball
              </span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums shrink-0">
                Best {stats.basketballBestScore}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +1 Star / {BASKETBALL_POINTS_PER_STAR} pts · Swishes &amp; streaks
            </p>
          </div>
        </button>

        {/* Pac-Man */}
        <button
          type="button"
          onClick={() => setActiveGame('pacman')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'pacman'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-yellow-400/15 border border-white/12 flex items-center justify-center shrink-0">
            <span
              className="w-6 h-6 rounded-full bg-yellow-400 block"
              style={{
                clipPath:
                  'polygon(100% 20%, 50% 50%, 100% 80%, 100% 100%, 0 100%, 0 0, 100% 0)',
              }}
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Pac-Man</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.pacmanBestScore.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +1 Star per {PACMAN_POINTS_PER_STAR} pts · 28×31 arcade
            </p>
          </div>
        </button>

        {/* Tetris */}
        <button
          type="button"
          onClick={() => setActiveGame('tetris')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'tetris'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <Grid2x2 className="w-5 h-5 text-cyan-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Tetris</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.tetrisBestScore.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +1 Star per {TETRIS_POINTS_PER_STAR} pts · 7-bag SRS
            </p>
          </div>
        </button>

        {/* 2048 */}
        <button
          type="button"
          onClick={() => setActiveGame('g2048')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'g2048'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-white/12 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">2048</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.g2048BestScore.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +1 Star per {G2048_POINTS_PER_STAR} pts · 4×4 merge
            </p>
          </div>
        </button>

        {/* Breakout */}
        <button
          type="button"
          onClick={() => setActiveGame('breakout')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'breakout'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-orange-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Breakout</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.breakoutBestScore.toLocaleString()}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +1 Star per {BREAKOUT_POINTS_PER_STAR} pts · Brick waves
            </p>
          </div>
        </button>

        {/* Wordle */}
        <button
          type="button"
          onClick={() => setActiveGame('wordle')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'wordle'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-white/12 flex items-center justify-center shrink-0">
            <Hash className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Wordle</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Streak {stats.wordleBestStreak}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +{WORDLE_WIN_BASE_STARS}+ Stars per solve · 6 guesses
            </p>
          </div>
        </button>

        {/* Hangman */}
        <button
          type="button"
          onClick={() => setActiveGame('hangman')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'hangman'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <Type className="w-5 h-5 text-violet-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Hangman</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Streak {stats.hangmanBestStreak}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +{HANGMAN_WIN_BASE_STARS}+ Stars per solve · 5 categories
            </p>
          </div>
        </button>

        {/* Minesweeper */}
        <button
          type="button"
          onClick={() => setActiveGame('minesweeper')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'minesweeper'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <Bomb className="w-5 h-5 text-rose-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Minesweeper</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                {stats.minesweeperWins} wins
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +25 to +120+ Stars per clear
            </p>
          </div>
        </button>

        {/* Flappy Bird */}
        <button
          type="button"
          onClick={() => setActiveGame('flappybird')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'flappybird'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <img
              src="/games/flappybird/sprites/yellowbird-midflap.png"
              alt="Flappy Bird"
              className="w-7 h-5 object-contain [image-rendering:pixelated]"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Flappy Bird</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.flappyBestScore}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +{FLAPPY_STARS_PER_PIPE} Stars per pipe · +{FLAPPY_PB_BONUS_STARS}{' '}
              PB
            </p>
          </div>
        </button>

        {/* Classic Snake */}
        <button
          type="button"
          onClick={() => setActiveGame('snake')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'snake'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <img
              src="/games/snake/graphics/apple.png"
              alt="Snake"
              className="w-6 h-6 object-contain"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Classic Snake</span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums">
                Best {stats.snakeBestScore}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              +{SNAKE_STARS_PER_APPLE} Stars per apple · +{SNAKE_PB_BONUS_STARS}{' '}
              PB
            </p>
          </div>
        </button>

        {/* Stop the Timer */}
        <button
          type="button"
          onClick={() => setActiveGame('stoptimer')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'stoptimer'
              ? 'border-amber-400/55 bg-amber-500/[0.12] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
            <Timer className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white truncate">
                Stop the Timer
              </span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums shrink-0">
                {stats.stopTimerExactHits} exact
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              Hit exact target time · +{STOP_TIMER_EXACT_STARS} ⭐ · Blind Mode
            </p>
          </div>
        </button>

        {/* Minecraft Wordle */}
        <button
          type="button"
          onClick={() => setActiveGame('mcwordle')}
          className={`rounded-2xl border p-3.5 text-left flex items-center gap-3 transition-all cursor-pointer ${
            activeGame === 'mcwordle'
              ? 'border-emerald-400/55 bg-emerald-500/[0.12] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <Pickaxe className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white truncate">
                Minecraft Wordle
              </span>
              <span className="text-[11px] font-semibold text-amber-200 tabular-nums shrink-0">
                Streak {stats.mcWordleBestStreak}
              </span>
            </div>
            <p className="text-[11px] text-white/60 truncate">
              Craft the mystery block · 5 tries · +{MCWORDLE_WIN_BASE_STARS}+ ⭐
            </p>
          </div>
        </button>
      </div>

      {bannerMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-center gap-2 ${
            bannerMsg.isError
              ? 'bg-rose-500/15 border-rose-400/30 text-rose-100'
              : 'bg-amber-500/10 border-amber-400/25 text-amber-100'
          }`}
        >
          {!bannerMsg.isError && (
            <img
              src="/stars.png"
              alt=""
              className="w-4 h-4 object-contain shrink-0"
            />
          )}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* Active Game Cabinet */}
      <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-4 sm:p-6">
        {activeGame === 'geometrydash' ? (
          <GeometryDashGame
            bestPercent={stats.gdBestPercent}
            bestCoins={stats.gdBestCoins}
            clears={stats.gdClears}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('geometrydash', score, runId, meta)
            }
            onEarlyDeathRoll={rollEarlyRoundDeath}
          />
        ) : activeGame === 'basketball' ? (
          <BasketballGame
            bestScore={stats.basketballBestScore}
            bestStreak={stats.basketballBestStreak}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('basketball', score, runId, meta)
            }
          />
        ) : activeGame === 'pacman' ? (
          <PacManGame
            bestScore={stats.pacmanBestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('pacman', score, runId)
            }
          />
        ) : activeGame === 'tetris' ? (
          <TetrisGame
            bestScore={stats.tetrisBestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('tetris', score, runId)
            }
          />
        ) : activeGame === 'g2048' ? (
          <Game2048
            bestScore={stats.g2048BestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('g2048', score, runId)
            }
          />
        ) : activeGame === 'breakout' ? (
          <BreakoutGame
            bestScore={stats.breakoutBestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('breakout', score, runId)
            }
          />
        ) : activeGame === 'wordle' ? (
          <WordleGame
            bestStreak={stats.wordleBestStreak}
            totalWins={stats.wordleWins}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('wordle', score, runId, meta)
            }
          />
        ) : activeGame === 'hangman' ? (
          <HangmanGame
            bestStreak={stats.hangmanBestStreak}
            totalWins={stats.hangmanWins}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('hangman', score, runId, meta)
            }
          />
        ) : activeGame === 'minesweeper' ? (
          <MinesweeperGame
            totalWins={stats.minesweeperWins}
            bestTimeSec={stats.minesweeperBestTimeSec}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('minesweeper', score, runId, meta)
            }
          />
        ) : activeGame === 'flappybird' ? (
          <FlappyBirdGame
            bestScore={stats.flappyBestScore}
            userStars={userStars}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('flappybird', score, runId, meta)
            }
            onReviveWithStars={handleFlappyRevive}
          />
        ) : activeGame === 'stoptimer' ? (
          <StopTimerGame
            bestScore={stats.stopTimerBestScore}
            exactHits={stats.stopTimerExactHits}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('stoptimer', score, runId, meta)
            }
          />
        ) : activeGame === 'mcwordle' ? (
          <MinecraftWordleGame
            bestStreak={stats.mcWordleBestStreak}
            totalWins={stats.mcWordleWins}
            muted={muted}
            onRunComplete={(score, runId, meta) =>
              handleRunComplete('mcwordle', score, runId, meta)
            }
          />
        ) : (
          <SnakeGame
            bestScore={stats.snakeBestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('snake', score, runId)
            }
          />
        )}
      </div>

      <CheatTokenUnlockOverlay
        open={cheatOverlay.open}
        totalTokens={cheatOverlay.totalTokens}
        muted={muted}
        onComplete={closeCheatTokenCinematic}
      />
    </div>
  );
}
