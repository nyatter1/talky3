import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  EMPTY_MINIGAME_STATS,
  FLAPPY_PB_BONUS_STARS,
  FLAPPY_STARS_PER_PIPE,
  SNAKE_PB_BONUS_STARS,
  SNAKE_STARS_PER_APPLE,
  recordMinigameRun,
  subscribeToUserMinigameStats,
  type MinigameId,
  type RecordMinigameRunResult,
  type UserMinigameStats,
} from '../lib/minigames';
import { FlappyBirdGame } from './FlappyBirdGame';
import { SnakeGame } from './SnakeGame';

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
  const [activeGame, setActiveGame] = useState<MinigameId>('flappybird');
  const [muted, setMuted] = useState(false);
  const [stats, setStats] = useState<UserMinigameStats>(EMPTY_MINIGAME_STATS);
  const [bannerMsg, setBannerMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    return subscribeToUserMinigameStats(user.id, setStats);
  }, [user.id]);

  useEffect(() => {
    if (!bannerMsg) return;
    const timer = window.setTimeout(() => setBannerMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [bannerMsg]);

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  const handleRunComplete = useCallback(
    async (
      game: MinigameId,
      score: number,
      runId: string,
    ): Promise<RecordMinigameRunResult | null> => {
      const res = await recordMinigameRun({
        actingUser: user,
        game,
        score,
        runId,
      });

      if (res.stats) {
        setStats(res.stats);
      }

      if (res.ok && res.user && res.starsEarned > 0) {
        onUserUpdated(res.user);
        setBannerMsg({
          text:
            res.newBestBonus > 0
              ? `New personal best! Earned +${res.starsEarned.toLocaleString()} Stars (+${res.newBestBonus} PB bonus).`
              : `Run complete — earned +${res.starsEarned.toLocaleString()} Stars.`,
        });
      } else if (!res.ok && res.error) {
        setBannerMsg({ text: res.error, isError: true });
      }

      return res;
    },
    [onUserUpdated, user],
  );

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
            Play Flappy Bird and Snake to earn Stars · Total earned:{' '}
            <span className="text-amber-200 font-semibold tabular-nums">
              {stats.totalStarsEarned.toLocaleString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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

      {/* Game Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActiveGame('flappybird')}
          className={`rounded-2xl border p-4 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
            activeGame === 'flappybird'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <img
              src="/games/flappybird/sprites/yellowbird-midflap.png"
              alt="Flappy Bird"
              className="w-8 h-6 object-contain [image-rendering:pixelated]"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Flappy Bird</span>
              <span className="text-xs font-semibold text-amber-200 tabular-nums">
                Best {stats.flappyBestScore}
              </span>
            </div>
            <p className="text-xs text-white/60">
              +{FLAPPY_STARS_PER_PIPE} Stars per pipe · +{FLAPPY_PB_BONUS_STARS}{' '}
              PB bonus
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('snake')}
          className={`rounded-2xl border p-4 text-left flex items-center gap-3.5 transition-all cursor-pointer ${
            activeGame === 'snake'
              ? 'border-white/40 bg-white/[0.09] shadow-lg'
              : 'border-white/12 bg-white/[0.03] hover:bg-white/[0.06] hover:border-white/25'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-white/12 flex items-center justify-center shrink-0">
            <img
              src="/games/snake/graphics/apple.png"
              alt="Snake"
              className="w-7 h-7 object-contain"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Classic Snake</span>
              <span className="text-xs font-semibold text-amber-200 tabular-nums">
                Best {stats.snakeBestScore}
              </span>
            </div>
            <p className="text-xs text-white/60">
              +{SNAKE_STARS_PER_APPLE} Stars per apple · +{SNAKE_PB_BONUS_STARS}{' '}
              PB bonus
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
        {activeGame === 'flappybird' ? (
          <FlappyBirdGame
            bestScore={stats.flappyBestScore}
            muted={muted}
            onRunComplete={(score, runId) =>
              handleRunComplete('flappybird', score, runId)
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
    </div>
  );
}
