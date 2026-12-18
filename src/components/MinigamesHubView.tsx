import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bomb,
  ChevronRight,
  Compass,
  Grid2x2,
  Hash,
  Layers,
  Pickaxe,
  Play,
  Search,
  Sparkles,
  Timer,
  Trophy,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  BACKROOMS_STARS_PER_KEY,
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
import { BackroomsPsxGame } from './BackroomsPsxGame';
import { CheatTokenUnlockOverlay } from './CheatTokenUnlockOverlay';
import { useCheatTokenUnlock } from '../lib/useCheatTokenTrigger';

type GameCategory = 'all' | 'arcade' | 'puzzle' | 'skill';

interface GameCatalogItem {
  id: MinigameId;
  title: string;
  category: Exclude<GameCategory, 'all'>;
  subtitle: string;
  reward: string;
  iconBg: string;
  getStatLabel: (s: UserMinigameStats) => string;
  renderIcon: () => React.ReactNode;
}

const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'geometrydash',
    title: 'Geometry Dash',
    category: 'arcade',
    subtitle: 'Stereo Madness rhythm run with coins & portals',
    reward: `+1 Star / 2% · +${GD_STARS_PER_COIN}/coin · +${GD_CLEAR_BONUS_STARS} clear`,
    iconBg: 'bg-emerald-500/15 border-emerald-400/25',
    getStatLabel: (s) => (s.gdBestPercent > 0 ? `${s.gdBestPercent}% · ${s.gdBestCoins}/3` : 'No record yet'),
    renderIcon: () => (
      <div className="w-6 h-6 rounded-[5px] bg-[#00e676] border border-[#00ffff] flex flex-col items-center justify-center">
        <div className="flex gap-1">
          <span className="w-1 h-1 bg-[#052e2b] block" />
          <span className="w-1 h-1 bg-[#052e2b] block" />
        </div>
        <span className="w-3.5 h-1 bg-[#052e2b] mt-1 block" />
      </div>
    ),
  },
  {
    id: 'backrooms',
    title: 'The Backrooms',
    category: 'skill',
    subtitle: '3D PS1 survival horror · hunt hidden Level 0 keys',
    reward: `+${BACKROOMS_STARS_PER_KEY} Stars per key`,
    iconBg: 'bg-amber-500/15 border-amber-400/25',
    getStatLabel: (s) => (s.backroomsKeysFound > 0 ? `${s.backroomsKeysFound} keys found` : 'Unexplored'),
    renderIcon: () => <Compass className="w-5 h-5 text-amber-300" />,
  },
  {
    id: 'pacman',
    title: 'Pac-Man',
    category: 'arcade',
    subtitle: 'Classic 28×31 maze chase with ghosts & pellets',
    reward: `+1 Star / ${PACMAN_POINTS_PER_STAR} pts`,
    iconBg: 'bg-yellow-400/15 border-yellow-400/25',
    getStatLabel: (s) => (s.pacmanBestScore > 0 ? `${s.pacmanBestScore.toLocaleString()} pts` : 'No record yet'),
    renderIcon: () => (
      <span
        className="w-5 h-5 rounded-full bg-yellow-400 block"
        style={{ clipPath: 'polygon(100% 20%, 50% 50%, 100% 80%, 100% 100%, 0 100%, 0 0, 100% 0)' }}
      />
    ),
  },
  {
    id: 'flappybird',
    title: 'Flappy Bird',
    category: 'arcade',
    subtitle: 'Tap through pipes · revive with Stars',
    reward: `+${FLAPPY_STARS_PER_PIPE}/pipe · +${FLAPPY_PB_BONUS_STARS} PB`,
    iconBg: 'bg-sky-500/15 border-sky-400/25',
    getStatLabel: (s) => (s.flappyBestScore > 0 ? `${s.flappyBestScore} pipes` : 'No record yet'),
    renderIcon: () => (
      <img
        src="/games/flappybird/sprites/yellowbird-midflap.png"
        alt=""
        className="w-6 h-5 object-contain [image-rendering:pixelated]"
      />
    ),
  },
  {
    id: 'basketball',
    title: 'Basketball',
    category: 'arcade',
    subtitle: 'Arc shots, swishes & hot streak multipliers',
    reward: `+1 Star / ${BASKETBALL_POINTS_PER_STAR} pts`,
    iconBg: 'bg-orange-500/15 border-orange-400/25',
    getStatLabel: (s) => (s.basketballBestScore > 0 ? `${s.basketballBestScore} pts` : 'No record yet'),
    renderIcon: () => <span className="w-5 h-5 rounded-full bg-gradient-to-br from-orange-400 to-orange-700 border border-orange-950 block" />,
  },
  {
    id: 'tetris',
    title: 'Tetris',
    category: 'puzzle',
    subtitle: '7-bag SRS stacker with hold queue & ghost guide',
    reward: `+1 Star / ${TETRIS_POINTS_PER_STAR} pts`,
    iconBg: 'bg-cyan-500/15 border-cyan-400/25',
    getStatLabel: (s) => (s.tetrisBestScore > 0 ? `${s.tetrisBestScore.toLocaleString()} pts` : 'No record yet'),
    renderIcon: () => <Grid2x2 className="w-5 h-5 text-cyan-300" />,
  },
  {
    id: 'g2048',
    title: '2048',
    category: 'puzzle',
    subtitle: 'Slide & merge numbered tiles on a 4×4 grid',
    reward: `+1 Star / ${G2048_POINTS_PER_STAR} pts`,
    iconBg: 'bg-amber-500/15 border-amber-400/25',
    getStatLabel: (s) => (s.g2048BestScore > 0 ? `${s.g2048BestScore.toLocaleString()} pts` : 'No record yet'),
    renderIcon: () => <Layers className="w-5 h-5 text-amber-300" />,
  },
  {
    id: 'breakout',
    title: 'Breakout',
    category: 'arcade',
    subtitle: 'Bounce the ball through waves of bricks',
    reward: `+1 Star / ${BREAKOUT_POINTS_PER_STAR} pts`,
    iconBg: 'bg-rose-500/15 border-rose-400/25',
    getStatLabel: (s) => (s.breakoutBestScore > 0 ? `${s.breakoutBestScore.toLocaleString()} pts` : 'No record yet'),
    renderIcon: () => <Sparkles className="w-5 h-5 text-rose-300" />,
  },
  {
    id: 'snake',
    title: 'Snake',
    category: 'arcade',
    subtitle: 'Eat apples, grow longer, beat your best run',
    reward: `+${SNAKE_STARS_PER_APPLE}/apple · +${SNAKE_PB_BONUS_STARS} PB`,
    iconBg: 'bg-emerald-500/15 border-emerald-400/25',
    getStatLabel: (s) => (s.snakeBestScore > 0 ? `${s.snakeBestScore} apples` : 'No record yet'),
    renderIcon: () => <img src="/games/snake/graphics/apple.png" alt="" className="w-5 h-5 object-contain" />,
  },
  {
    id: 'wordle',
    title: 'Wordle',
    category: 'puzzle',
    subtitle: 'Solve the hidden 5-letter word in six tries',
    reward: `+${WORDLE_WIN_BASE_STARS}+ Stars per solve`,
    iconBg: 'bg-emerald-500/15 border-emerald-400/25',
    getStatLabel: (s) => (s.wordleBestStreak > 0 ? `${s.wordleBestStreak} streak` : 'No wins yet'),
    renderIcon: () => <Hash className="w-5 h-5 text-emerald-300" />,
  },
  {
    id: 'mcwordle',
    title: 'Minecraft Wordle',
    category: 'puzzle',
    subtitle: 'Guess the mystery 3×3 crafting recipe in 5 tries',
    reward: `+${MCWORDLE_WIN_BASE_STARS}+ Stars per solve`,
    iconBg: 'bg-green-500/15 border-green-400/25',
    getStatLabel: (s) => (s.mcWordleBestStreak > 0 ? `${s.mcWordleBestStreak} streak` : 'No wins yet'),
    renderIcon: () => <Pickaxe className="w-5 h-5 text-green-300" />,
  },
  {
    id: 'hangman',
    title: 'Hangman',
    category: 'puzzle',
    subtitle: 'Uncover hidden phrases across five categories',
    reward: `+${HANGMAN_WIN_BASE_STARS}+ Stars per solve`,
    iconBg: 'bg-violet-500/15 border-violet-400/25',
    getStatLabel: (s) => (s.hangmanBestStreak > 0 ? `${s.hangmanBestStreak} streak` : 'No wins yet'),
    renderIcon: () => <Type className="w-5 h-5 text-violet-300" />,
  },
  {
    id: 'minesweeper',
    title: 'Minesweeper',
    category: 'puzzle',
    subtitle: 'Flag every mine and chase your fastest clear',
    reward: '+25 to +120+ Stars per clear',
    iconBg: 'bg-rose-500/15 border-rose-400/25',
    getStatLabel: (s) =>
      s.minesweeperWins > 0
        ? `${s.minesweeperWins} win${s.minesweeperWins === 1 ? '' : 's'}${s.minesweeperBestTimeSec ? ` · ${s.minesweeperBestTimeSec}s` : ''}`
        : 'No clears yet',
    renderIcon: () => <Bomb className="w-5 h-5 text-rose-300" />,
  },
  {
    id: 'stoptimer',
    title: 'Stop the Timer',
    category: 'skill',
    subtitle: 'Hit the exact millisecond mark · includes Blind Mode',
    reward: `+${STOP_TIMER_EXACT_STARS} Stars per exact hit`,
    iconBg: 'bg-sky-500/15 border-sky-400/25',
    getStatLabel: (s) => (s.stopTimerExactHits > 0 ? `${s.stopTimerExactHits} exact` : 'No exact hits'),
    renderIcon: () => <Timer className="w-5 h-5 text-sky-300" />,
  },
];

const CATEGORY_TABS: { id: GameCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'puzzle', label: 'Puzzle' },
  { id: 'skill', label: 'Skill' },
];

interface MinigamesHubViewProps {
  user: UserProfile;
  initialGameId?: MinigameId | null;
  onInitialGameConsumed?: () => void;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore: () => void;
  onOpenLeaderboards?: (gameId: MinigameId) => void;
}

export function MinigamesHubView({
  user,
  initialGameId = null,
  onInitialGameConsumed,
  onUserUpdated,
  onOpenStore,
  onOpenLeaderboards,
}: MinigamesHubViewProps) {
  const [selectedGame, setSelectedGame] = useState<MinigameId | null>(initialGameId);
  const [category, setCategory] = useState<GameCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [muted, setMuted] = useState(false);
  const [stats, setStats] = useState<UserMinigameStats>(EMPTY_MINIGAME_STATS);
  const [bannerMsg, setBannerMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    if (!initialGameId) return;
    setSelectedGame(initialGameId);
    onInitialGameConsumed?.();
  }, [initialGameId, onInitialGameConsumed]);

  useEffect(() => {
    return subscribeToUserMinigameStats(user.id, setStats);
  }, [user.id]);

  // Broadcast "Now Playing" activity while a game is open
  useEffect(() => {
    if (!selectedGame) {
      void updateOwnPresenceActivity(user.id, null);
      return;
    }
    const gameName = MINIGAME_DISPLAY_NAMES[selectedGame] || 'Games';
    void updateOwnPresenceActivity(user.id, { gameId: selectedGame, gameName });
    const heartbeat = window.setInterval(() => {
      void updateOwnPresenceActivity(user.id, { gameId: selectedGame, gameName });
    }, 45_000);
    return () => {
      window.clearInterval(heartbeat);
      void updateOwnPresenceActivity(user.id, null);
    };
  }, [user.id, selectedGame]);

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
    activeGame: selectedGame ?? 'geometrydash',
    keyboardActive: Boolean(selectedGame),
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
                ? `New best! +${res.starsEarned.toLocaleString()} Stars (+${res.newBestBonus} PB)${xpNote}${lvlNote}`
                : `+${res.starsEarned.toLocaleString()} Stars${xpNote}${lvlNote}`,
          });
        } else if (res.xpEarned) {
          setBannerMsg({
            text: `+${res.xpEarned} XP${lvlNote}`,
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
        text: `Revived in Flappy Bird (${FLAPPY_REVIVE_COST_STARS} Stars spent).`,
      });
    } else if (!res.ok && res.error) {
      setBannerMsg({ text: res.error, isError: true });
    }
    return { ok: res.ok, error: res.error };
  }, [onUserUpdated, user]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GAME_CATALOG.filter((game) => {
      if (category !== 'all' && game.category !== category) return false;
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.subtitle.toLowerCase().includes(q) ||
        game.category.includes(q)
      );
    });
  }, [category, searchQuery]);

  const activeSpec = useMemo(
    () => GAME_CATALOG.find((g) => g.id === selectedGame) ?? null,
    [selectedGame],
  );

  return (
    <div className="space-y-5 pb-10">
      <AnimatePresence mode="wait" initial={false}>
        {selectedGame && activeSpec ? (
          <motion.div
            key={`play-${selectedGame}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-4"
          >
            {/* Compact Focused Game Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedGame(null)}
                  className="h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.09] text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All games</span>
                </button>

                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${activeSpec.iconBg}`}
                  >
                    {activeSpec.renderIcon()}
                  </div>
                  <div className="min-w-0">
                    <h2
                      className="text-base sm:text-lg font-bold text-white leading-tight truncate"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {activeSpec.title}
                    </h2>
                    <p className="text-[11px] text-white/50 truncate tabular-nums">
                      {activeSpec.getStatLabel(stats)} · {activeSpec.reward}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {userCheatTokens > 0 && (
                  <span
                    title="Cheat Tokens"
                    className="h-9 px-3 rounded-lg bg-amber-500/10 border border-amber-400/25 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>×{userCheatTokens.toLocaleString()}</span>
                  </span>
                )}

                <span className="h-9 px-3 rounded-lg bg-white/[0.04] border border-white/[0.08] inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums whitespace-nowrap">
                  <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
                  <span>{userStars.toLocaleString()}</span>
                </span>

                {onOpenLeaderboards && (
                  <button
                    type="button"
                    onClick={() => onOpenLeaderboards(selectedGame)}
                    className="h-9 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-300/90" />
                    <span className="hidden sm:inline">Rankings</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="h-9 w-9 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-white/55" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-white" />
                  )}
                </button>
              </div>
            </div>

            {bannerMsg && (
              <div
                className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-center gap-2 ${
                  bannerMsg.isError
                    ? 'bg-rose-500/12 border-rose-400/25 text-rose-100'
                    : 'bg-amber-500/10 border-amber-400/25 text-amber-100'
                }`}
              >
                {!bannerMsg.isError && (
                  <img src="/stars.png" alt="" className="w-4 h-4 object-contain shrink-0" />
                )}
                <span>{bannerMsg.text}</span>
              </div>
            )}

            {/* Focused Game Stage */}
            <div className="rounded-2xl border border-white/[0.09] bg-[#0c0d10] p-3 sm:p-5">
              {selectedGame === 'geometrydash' ? (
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
              ) : selectedGame === 'backrooms' ? (
                <BackroomsPsxGame
                  bestKeys={stats.backroomsBestKeys}
                  totalKeys={stats.backroomsKeysFound}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('backrooms', score, runId, meta)
                  }
                />
              ) : selectedGame === 'basketball' ? (
                <BasketballGame
                  bestScore={stats.basketballBestScore}
                  bestStreak={stats.basketballBestStreak}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('basketball', score, runId, meta)
                  }
                />
              ) : selectedGame === 'pacman' ? (
                <PacManGame
                  bestScore={stats.pacmanBestScore}
                  muted={muted}
                  onRunComplete={(score, runId) =>
                    handleRunComplete('pacman', score, runId)
                  }
                />
              ) : selectedGame === 'tetris' ? (
                <TetrisGame
                  bestScore={stats.tetrisBestScore}
                  muted={muted}
                  onRunComplete={(score, runId) =>
                    handleRunComplete('tetris', score, runId)
                  }
                />
              ) : selectedGame === 'g2048' ? (
                <Game2048
                  bestScore={stats.g2048BestScore}
                  muted={muted}
                  onRunComplete={(score, runId) =>
                    handleRunComplete('g2048', score, runId)
                  }
                />
              ) : selectedGame === 'breakout' ? (
                <BreakoutGame
                  bestScore={stats.breakoutBestScore}
                  muted={muted}
                  onRunComplete={(score, runId) =>
                    handleRunComplete('breakout', score, runId)
                  }
                />
              ) : selectedGame === 'wordle' ? (
                <WordleGame
                  bestStreak={stats.wordleBestStreak}
                  totalWins={stats.wordleWins}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('wordle', score, runId, meta)
                  }
                />
              ) : selectedGame === 'hangman' ? (
                <HangmanGame
                  bestStreak={stats.hangmanBestStreak}
                  totalWins={stats.hangmanWins}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('hangman', score, runId, meta)
                  }
                />
              ) : selectedGame === 'minesweeper' ? (
                <MinesweeperGame
                  totalWins={stats.minesweeperWins}
                  bestTimeSec={stats.minesweeperBestTimeSec}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('minesweeper', score, runId, meta)
                  }
                />
              ) : selectedGame === 'flappybird' ? (
                <FlappyBirdGame
                  bestScore={stats.flappyBestScore}
                  userStars={userStars}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('flappybird', score, runId, meta)
                  }
                  onReviveWithStars={handleFlappyRevive}
                />
              ) : selectedGame === 'stoptimer' ? (
                <StopTimerGame
                  bestScore={stats.stopTimerBestScore}
                  exactHits={stats.stopTimerExactHits}
                  muted={muted}
                  onRunComplete={(score, runId, meta) =>
                    handleRunComplete('stoptimer', score, runId, meta)
                  }
                />
              ) : selectedGame === 'mcwordle' ? (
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

            {/* Quick Switch Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {GAME_CATALOG.map((g) => {
                const isActive = g.id === selectedGame;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGame(g.id)}
                    className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white text-black font-semibold'
                        : 'bg-white/[0.04] hover:bg-white/[0.09] text-white/65 hover:text-white'
                    }`}
                  >
                    {g.title}
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="games-browse"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {/* Clean Browse Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
              <div className="space-y-1">
                <h1
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Games
                </h1>
                <p className="text-xs sm:text-sm text-white/55 tabular-nums">
                  {GAME_CATALOG.length} games ready · {stats.totalStarsEarned.toLocaleString()} Stars earned lifetime
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenStore}
                  className="h-9 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] inline-flex items-center gap-2 text-xs font-semibold text-amber-200 tabular-nums transition-colors cursor-pointer"
                >
                  <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
                  <span>{userStars.toLocaleString()} Stars</span>
                  <ChevronRight className="w-3.5 h-3.5 text-white/40" />
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  title={muted ? 'Unmute game audio' : 'Mute game audio'}
                  className="h-9 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5 text-white/55" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-white" />
                  )}
                  <span>{muted ? 'Muted' : 'Sound'}</span>
                </button>
              </div>
            </div>

            {/* Category Tabs + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.035] border border-white/[0.07] self-start">
                {CATEGORY_TABS.map((tab) => {
                  const active = category === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategory(tab.id)}
                      className={`relative h-8 px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'text-black font-semibold' : 'text-white/60 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="games-category-indicator"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-white"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search games..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
                />
              </div>
            </div>

            {/* Clean Single-Elevation Game Grid */}
            {filteredGames.length === 0 ? (
              <div className="py-16 text-center space-y-2 border border-white/[0.08] rounded-2xl bg-white/[0.015]">
                <p className="text-sm font-semibold text-white/80">No games match &ldquo;{searchQuery}&rdquo;</p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setSearchQuery('');
                  }}
                  className="text-xs text-white/60 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredGames.map((game) => (
                  <button
                    key={game.id}
                    type="button"
                    onClick={() => setSelectedGame(game.id)}
                    className="group rounded-2xl border border-white/[0.08] bg-[#0c0d10] hover:bg-[#111216] hover:border-white/[0.18] p-4 text-left flex flex-col justify-between gap-4 transition-[background-color,border-color,transform] duration-150 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${game.iconBg}`}
                      >
                        {game.renderIcon()}
                      </div>
                      <span className="h-8 w-8 rounded-full bg-white/[0.04] group-hover:bg-white text-white/55 group-hover:text-black flex items-center justify-center transition-colors shrink-0">
                        <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                      </span>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-[15px] font-semibold text-white leading-snug">
                        {game.title}
                      </h3>
                      <p className="text-xs text-white/55 leading-relaxed line-clamp-2">
                        {game.subtitle}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px] tabular-nums">
                      <span className="text-white/45 truncate capitalize">{game.category}</span>
                      <span className="text-amber-200/90 font-medium shrink-0">
                        {game.getStatLabel(stats)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <CheatTokenUnlockOverlay
        open={cheatOverlay.open}
        totalTokens={cheatOverlay.totalTokens}
        muted={muted}
        onComplete={closeCheatTokenCinematic}
      />
    </div>
  );
}
