import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Crown,
  Flame,
  Search,
  Sparkles,
  Trophy,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_STARTING_STARS,
  type UserProfile,
} from '../lib/storage';
import { subscribeToAllUsers } from '../lib/social';
import {
  EMPTY_MINIGAME_STATS,
  MINIGAME_DISPLAY_NAMES,
  subscribeToAllMinigameStats,
  type MinigameId,
  type UserMinigameStats,
} from '../lib/minigames';
import {
  CHEAT_TOKEN_DAILY_SHARD_LIMIT,
  adminClaimFirstInMinigame,
  adminGrantCheatToken,
  adminMaxOutAllMinigames,
  adminRevokeCheatToken,
  adminSetOwnShards,
  cheatGiveShards,
  getCheatTokenRemainingDailyLimit,
  getEffectiveCheatTokenExpiresAt,
  hasActiveCheatToken,
  isDeveloperCheatUser,
  settleExpiredCheatTokenIfNeeded,
} from '../lib/cheatMenu';
import { AvatarMedia } from './ProfileMedia';

interface CheatMenuTabProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
}

const ALL_MINIGAME_IDS: MinigameId[] = [
  'geometrydash',
  'pacman',
  'tetris',
  'g2048',
  'breakout',
  'flappybird',
  'snake',
  'basketball',
  'stoptimer',
  'mcwordle',
  'backrooms',
  'wordle',
  'hangman',
  'minesweeper',
];

function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Expired';
  const totalSec = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  const secs = totalSec % 60;
  return `${mins}m ${secs}s`;
}

function getGameStandingSummary(
  stats: UserMinigameStats,
  game: MinigameId,
): string {
  switch (game) {
    case 'geometrydash':
      return `${stats.gdBestPercent}% (${stats.gdClears} clears)`;
    case 'flappybird':
      return `${stats.flappyBestScore.toLocaleString()} pipes`;
    case 'snake':
      return `${stats.snakeBestScore.toLocaleString()} apples`;
    case 'pacman':
      return `${stats.pacmanBestScore.toLocaleString()} pts`;
    case 'hangman':
      return `${stats.hangmanBestStreak.toLocaleString()} streak`;
    case 'tetris':
      return `${stats.tetrisBestScore.toLocaleString()} pts`;
    case 'minesweeper':
      return stats.minesweeperBestTimeSec > 0
        ? `${stats.minesweeperBestTimeSec}s (${stats.minesweeperWins} wins)`
        : 'No clears';
    case 'g2048':
      return `${stats.g2048BestScore.toLocaleString()} pts`;
    case 'breakout':
      return `${stats.breakoutBestScore.toLocaleString()} pts`;
    case 'wordle':
      return `${stats.wordleBestStreak.toLocaleString()} streak`;
    case 'basketball':
      return `${stats.basketballBestScore.toLocaleString()} pts`;
    case 'stoptimer':
      return `${stats.stopTimerBestScore} acc (${stats.stopTimerExactHits} exact)`;
    case 'mcwordle':
      return `${stats.mcWordleBestStreak.toLocaleString()} streak`;
    case 'backrooms':
      return `${stats.backroomsKeysFound.toLocaleString()} keys`;
  }
}

export function CheatMenuTab({ user, onUserUpdated }: CheatMenuTabProps) {
  const isDeveloper = isDeveloperCheatUser(user);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Live 1s countdown ticker when non-developer token is active
  useEffect(() => {
    if (isDeveloper) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isDeveloper]);

  const tokenActive = hasActiveCheatToken(user, nowMs);
  const expiresAt = getEffectiveCheatTokenExpiresAt(user);
  const remainingMs = expiresAt ? Math.max(0, expiresAt - nowMs) : 0;
  const dailyUsage = getCheatTokenRemainingDailyLimit(user, nowMs);
  const currentShards =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const cheatedTotal = Math.max(0, Math.floor(user.cheatTokenCheatedShards ?? 0));
  const projectedClawback = Math.floor(cheatedTotal * 0.8);

  const [shardInput, setShardInput] = useState(() =>
    isDeveloper ? '100000' : '10000',
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  // Developer-only states
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allStatsMap, setAllStatsMap] = useState<Record<string, UserMinigameStats>>({});
  const [userSearch, setUserSearch] = useState('');
  const [selectedGame, setSelectedGame] = useState<MinigameId>('geometrydash');

  useEffect(() => {
    if (!isDeveloper) return;
    const unsubUsers = subscribeToAllUsers(setAllUsers);
    const unsubStats = subscribeToAllMinigameStats(setAllStatsMap);
    return () => {
      unsubUsers();
      unsubStats();
    };
  }, [isDeveloper]);

  // Automatically settle if countdown crosses zero while viewing the menu
  useEffect(() => {
    if (isDeveloper || !expiresAt || nowMs < expiresAt) return;
    void settleExpiredCheatTokenIfNeeded(user).then((res) => {
      if (res.settled) {
        onUserUpdated(res.user);
      }
    });
  }, [expiresAt, isDeveloper, nowMs, onUserUpdated, user]);

  const myStats = allStatsMap[user.id] ?? EMPTY_MINIGAME_STATS;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = allUsers.filter((u) => !u.isBot);
    const sorted = [...list].sort((a, b) => {
      const aActive = hasActiveCheatToken(a, nowMs) ? 1 : 0;
      const bActive = hasActiveCheatToken(b, nowMs) ? 1 : 0;
      if (bActive !== aActive) return bActive - aActive;
      return (a.username || '').localeCompare(b.username || '');
    });
    if (!q) return sorted;
    return sorted.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [allUsers, nowMs, userSearch]);

  async function handleGiveShards(amountToAdd?: number) {
    if (busyAction) return;
    const parsed =
      amountToAdd !== undefined ? amountToAdd : Math.floor(Number(shardInput));
    setBusyAction('shards');
    setStatusBanner(null);
    const res = await cheatGiveShards(user, parsed);
    setBusyAction(null);
    if (!res.ok) {
      if (res.user) onUserUpdated(res.user);
      setStatusBanner({
        ok: false,
        msg: res.error || 'Could not credit Shards.',
      });
      return;
    }
    if (res.user) onUserUpdated(res.user);
    setStatusBanner({
      ok: true,
      msg: `Added +${res.added.toLocaleString()} Shards to your balance.`,
    });
  }

  async function handleSetExactShards() {
    if (!isDeveloper || busyAction) return;
    const parsed = Math.floor(Number(shardInput));
    setBusyAction('set-shards');
    setStatusBanner(null);
    const res = await adminSetOwnShards(user, parsed);
    setBusyAction(null);
    if (!res.ok) {
      setStatusBanner({ ok: false, msg: res.error || 'Could not set Shards.' });
      return;
    }
    if (res.user) onUserUpdated(res.user);
    setStatusBanner({
      ok: true,
      msg: `Balance set to ${(res.user?.stars ?? parsed).toLocaleString()} Shards.`,
    });
  }

  async function handleMaxAllMinigames() {
    if (!isDeveloper || busyAction) return;
    setBusyAction('max-all');
    setStatusBanner(null);
    const res = await adminMaxOutAllMinigames(user);
    setBusyAction(null);
    if (!res.ok) {
      setStatusBanner({
        ok: false,
        msg: res.error || 'Could not max out minigames.',
      });
      return;
    }
    setStatusBanner({
      ok: true,
      msg: 'Maxed out all 14 minigames and secured #1 leaderboard spots.',
    });
  }

  async function handleClaimFirst(game: MinigameId) {
    if (!isDeveloper || busyAction) return;
    setBusyAction(`first:${game}`);
    setStatusBanner(null);
    const res = await adminClaimFirstInMinigame(user, game);
    setBusyAction(null);
    if (!res.ok) {
      setStatusBanner({
        ok: false,
        msg: res.error || 'Could not claim #1 spot.',
      });
      return;
    }
    setStatusBanner({
      ok: true,
      msg: `You are now #1 in ${MINIGAME_DISPLAY_NAMES[game]} (${res.newMetricLabel}).`,
    });
  }

  async function handleGiveToken(target: UserProfile) {
    if (!isDeveloper || busyAction) return;
    setBusyAction(`token:${target.id}`);
    setStatusBanner(null);
    const res = await adminGrantCheatToken(user, target);
    setBusyAction(null);
    if (!res.ok) {
      setStatusBanner({
        ok: false,
        msg: res.error || 'Could not give Cheat Token.',
      });
      return;
    }
    setStatusBanner({
      ok: true,
      msg: `Gave 3-day Cheat Token to @${target.username} and alerted everyone at the top.`,
    });
  }

  async function handleRevokeToken(target: UserProfile) {
    if (!isDeveloper || busyAction) return;
    setBusyAction(`revoke:${target.id}`);
    setStatusBanner(null);
    const res = await adminRevokeCheatToken(user, target, true);
    setBusyAction(null);
    if (!res.ok) {
      setStatusBanner({
        ok: false,
        msg: res.error || 'Could not revoke Cheat Token.',
      });
      return;
    }
    setStatusBanner({
      ok: true,
      msg: `Revoked @${target.username}'s Cheat Token${
        res.clawbackAmount > 0
          ? ` and clawed back ${res.clawbackAmount.toLocaleString()} Shards (80%)`
          : ''
      }.`,
    });
  }

  if (!tokenActive) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-white/35 mx-auto" />
          <h2
            className="text-lg font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Cheat Menu Locked
          </h2>
          <p className="text-sm text-white/60 max-w-md mx-auto">
            Find the rare Cheat Token in any minigame (or receive one from the
            developer) to unlock 3-day access to the Shards Cheat Menu.
          </p>
          {user.cheatTokenLastClawbackAt && (user.cheatTokenLastClawbackAmount ?? 0) > 0 && (
            <p className="text-xs text-amber-300/90 pt-2">
              Your previous 3-day token expired and{' '}
              {(user.cheatTokenLastClawbackAmount ?? 0).toLocaleString()} cheated
              Shards (80%) were deducted.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-300" />
            <h1
              className="text-2xl font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Cheat Menu
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-400/20 border border-amber-400/40 text-amber-200">
              {isDeveloper ? 'Developer Unlimited' : 'Cheat Token · 3D'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-white/55 mt-1">
            {isDeveloper
              ? 'Full developer cheat panel: unlimited Shards, max out minigames, claim #1 leaderboards, and dispense Cheat Tokens.'
              : 'Your active Cheat Token grants 1 – 100,000 Shards per day for 3 days.'}
          </p>
        </div>

        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 flex items-center gap-2.5 shrink-0">
          <img src="/stars.png" alt="Shards" className="w-4 h-4 object-contain" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-200/70 font-semibold">
              Your Shards (Stars)
            </div>
            <div className="text-sm font-bold text-amber-200 tabular-nums">
              {currentShards.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {statusBanner && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
            statusBanner.ok
              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
          }`}
        >
          {statusBanner.msg}
        </div>
      )}

      {/* Non-Developer Token Timer & 80% Clawback Notice */}
      {!isDeveloper && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-500/[0.08] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm">
              <Clock className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                Time Remaining:{' '}
                <strong className="tabular-nums text-white">
                  {expiresAt ? formatCountdown(remainingMs) : 'Active (3 Days)'}
                </strong>
              </span>
            </div>
            <div className="text-xs font-semibold text-white/75 tabular-nums">
              Today&apos;s Allowance:{' '}
              <span className="text-amber-200">
                {dailyUsage.remainingToday.toLocaleString()}
              </span>{' '}
              / {CHEAT_TOKEN_DAILY_SHARD_LIMIT.toLocaleString()} Shards left
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-black/35 border border-white/10 px-3 py-2.5 flex items-center justify-between">
              <span className="text-white/60">Total Cheated (This Token)</span>
              <span className="font-bold text-white tabular-nums">
                {cheatedTotal.toLocaleString()} Shards
              </span>
            </div>
            <div className="rounded-xl bg-black/35 border border-rose-400/25 px-3 py-2.5 flex items-center justify-between">
              <span className="text-rose-200/80">80% Lost After 3 Days</span>
              <span className="font-bold text-rose-300 tabular-nums">
                -{projectedClawback.toLocaleString()} Shards
              </span>
            </div>
          </div>

          <p className="text-xs text-amber-100/75 flex items-start gap-2 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              Your Cheat Token expires 3 days after unlocking. When the 3 days
              end, 80% of all Shards generated with this token are automatically
              deducted from your balance.
            </span>
          </p>
        </div>
      )}

      {/* Section 1: Give Shards (Stars) */}
      <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-300" />
              <span>Give Shards (Stars)</span>
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              {isDeveloper
                ? 'Grant yourself any amount of Shards with no daily cap and no expiration.'
                : `Claim between 1 and ${CHEAT_TOKEN_DAILY_SHARD_LIMIT.toLocaleString()} Shards per day.`}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="number"
            min={1}
            max={isDeveloper ? 1_000_000_000 : Math.max(1, dailyUsage.remainingToday)}
            value={shardInput}
            onChange={(e) => setShardInput(e.target.value)}
            placeholder={isDeveloper ? 'Amount of Shards' : '1 - 100000'}
            className="flex-1 h-10 px-3.5 rounded-xl discord-glass-input text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-amber-400/60 tabular-nums"
          />
          <button
            type="button"
            disabled={busyAction !== null || (!isDeveloper && dailyUsage.remainingToday <= 0)}
            onClick={() => void handleGiveShards()}
            className="h-10 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {busyAction === 'shards' ? 'Adding...' : 'Give Shards'}
          </button>
          {isDeveloper && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSetExactShards()}
              className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              Set Exact Balance
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {(isDeveloper
            ? [10_000, 100_000, 1_000_000, 10_000_000]
            : [1_000, 10_000, 50_000, Math.min(100_000, dailyUsage.remainingToday)]
          )
            .filter((amt) => amt >= 1)
            .map((amt, idx, arr) => {
              const isMaxBtn =
                !isDeveloper &&
                idx === arr.length - 1 &&
                amt === dailyUsage.remainingToday;
              return (
                <button
                  key={`${amt}-${idx}`}
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleGiveShards(amt)}
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 text-xs font-semibold text-white/85 hover:text-amber-200 transition-colors cursor-pointer tabular-nums disabled:opacity-50"
                >
                  +{amt.toLocaleString()}
                  {isMaxBtn ? ' (Max Today)' : ''}
                </button>
              );
            })}
        </div>
      </section>

      {/* Developer-Only Sections */}
      {isDeveloper && (
        <>
          {/* Section 2: Minigame Mastery & #1 Leaderboard Control */}
          <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>Minigame Mastery &amp; #1 Leaderboards</span>
                </h2>
                <p className="text-xs text-white/55 mt-0.5">
                  Max out all 14 minigames at once or take #1 in any specific minigame.
                </p>
              </div>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleMaxAllMinigames()}
                className="h-9 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-black text-xs font-bold inline-flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'max-all'
                    ? 'Maxing Everything...'
                    : 'Max Out Every Minigame'}
                </span>
              </button>
            </div>

            {/* Quick #1 Picker */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <select
                value={selectedGame}
                onChange={(e) => setSelectedGame(e.target.value as MinigameId)}
                className="flex-1 h-10 px-3 rounded-xl discord-glass-input text-sm text-white bg-[#0b0d12] focus:outline-none focus:border-amber-400/60"
              >
                {ALL_MINIGAME_IDS.map((gameId) => (
                  <option key={gameId} value={gameId} className="bg-[#0b0d12] text-white">
                    {MINIGAME_DISPLAY_NAMES[gameId]} — Your best:{' '}
                    {getGameStandingSummary(myStats, gameId)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleClaimFirst(selectedGame)}
                className="h-10 px-4 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Trophy className="w-4 h-4" />
                <span>
                  {busyAction === `first:${selectedGame}`
                    ? 'Updating...'
                    : `Be #1 in ${MINIGAME_DISPLAY_NAMES[selectedGame]}`}
                </span>
              </button>
            </div>

            {/* All 14 Games Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {ALL_MINIGAME_IDS.map((gameId) => (
                <div
                  key={gameId}
                  className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {MINIGAME_DISPLAY_NAMES[gameId]}
                    </div>
                    <div className="text-[11px] text-white/55 truncate tabular-nums">
                      {getGameStandingSummary(myStats, gameId)}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleClaimFirst(gameId)}
                    className="h-7 px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400 hover:text-black border border-amber-400/35 text-[11px] font-bold text-amber-200 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {busyAction === `first:${gameId}` ? '...' : 'Take #1'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: Give People the Cheat Token */}
          <section className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-amber-300" />
                  <span>Give People the Cheat Token</span>
                </h2>
                <p className="text-xs text-white/55 mt-0.5">
                  Grant any user a 3-day Cheat Token (1–100k Shards/day, 80%
                  clawback after 3 days) and trigger the global header alert.
                </p>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by @username, display name, or email"
                className="w-full h-10 pl-9 pr-3 rounded-xl discord-glass-input text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
              {filteredUsers.length === 0 ? (
                <p className="text-xs text-white/50 py-4 text-center">
                  No matching users found.
                </p>
              ) : (
                filteredUsers.map((target) => {
                  const targetActive =
                    !isDeveloperCheatUser(target) &&
                    hasActiveCheatToken(target, nowMs);
                  const targetExp = getEffectiveCheatTokenExpiresAt(target);
                  const targetShards =
                    typeof target.stars === 'number' && Number.isFinite(target.stars)
                      ? Math.max(0, Math.floor(target.stars))
                      : DEFAULT_STARTING_STARS;
                  const targetCheated = Math.max(
                    0,
                    Math.floor(target.cheatTokenCheatedShards ?? 0),
                  );

                  return (
                    <div
                      key={target.id}
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarMedia
                          avatarUrl={target.avatarUrl}
                          avatarColor={target.avatarColor}
                          avatarCrop={target.avatarCrop}
                          sizeClass="w-8 h-8"
                          logoClass="w-5 h-5"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-white truncate">
                              {target.displayName || target.username}
                            </span>
                            <span className="text-[11px] text-white/50 truncate">
                              @{target.username}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/50 truncate tabular-nums">
                            {targetShards.toLocaleString()} Shards
                            {isDeveloperCheatUser(target)
                              ? ' · Developer (Unlimited)'
                              : targetActive
                                ? ` · Token Active (${
                                    targetExp
                                      ? formatCountdown(targetExp - nowMs)
                                      : '3d'
                                  }) · Cheated: ${targetCheated.toLocaleString()}`
                                : ' · No active token'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleGiveToken(target)}
                          className="h-8 px-3 rounded-lg bg-amber-400/20 hover:bg-amber-400 hover:text-black border border-amber-400/40 text-xs font-bold text-amber-200 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {busyAction === `token:${target.id}`
                            ? 'Giving...'
                            : targetActive
                              ? '+3 Days Token'
                              : 'Give Token'}
                        </button>
                        {targetActive && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleRevokeToken(target)}
                            className="h-8 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/35 text-xs font-semibold text-rose-200 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            {busyAction === `revoke:${target.id}`
                              ? '...'
                              : 'Revoke'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
