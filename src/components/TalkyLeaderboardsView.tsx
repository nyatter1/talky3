import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpDown, Eye, Gamepad2, Play, Search, Sparkles, Trophy, Users } from 'lucide-react';
import {
  DEFAULT_CROP,
  DEFAULT_STARTING_STARS,
  type UserProfile,
} from '../lib/storage';
import type { UserProfileViewsRecord } from '../lib/profileViews';
import {
  MINIGAME_DISPLAY_NAMES,
  subscribeToAllMinigameStats,
  type MinigameId,
  type UserMinigameStats,
} from '../lib/minigames';
import { computeLevelProgress } from '../lib/xp';
import { LevelBadgeInline } from './BadgeStrip';
import { AvatarMedia } from './ProfileMedia';

export type LeaderboardTab =
  | 'most-views'
  | 'my-views'
  | 'most-stars'
  | 'top-levels'
  | 'minigames';

interface TalkyLeaderboardsViewProps {
  user: UserProfile;
  allUsers: UserProfile[];
  profileViewsMap: Record<string, UserProfileViewsRecord>;
  initialTab?: LeaderboardTab;
  initialGameId?: MinigameId;
  onInspectProfile: (userId: string) => void;
  onPlayGame?: (gameId: MinigameId) => void;
}

const MINIGAME_BOARD_ORDER: MinigameId[] = [
  'geometrydash',
  'backrooms',
  'basketball',
  'pacman',
  'tetris',
  'g2048',
  'breakout',
  'flappybird',
  'snake',
  'stoptimer',
  'mcwordle',
  'wordle',
  'hangman',
  'minesweeper',
];

function getMinigameMetric(
  stats: UserMinigameStats,
  game: MinigameId,
): {
  primary: number;
  unitLabel: string;
  secondaryLabel: string;
  ascending?: boolean;
  secondarySort?: number;
} {
  switch (game) {
    case 'geometrydash':
      return {
        primary: stats.gdBestPercent,
        unitLabel: '%',
        secondaryLabel: `${stats.gdClears} clear${stats.gdClears === 1 ? '' : 's'} · ${stats.gdBestCoins}/3 coins`,
        secondarySort: stats.gdClears * 10 + stats.gdBestCoins,
      };
    case 'pacman':
      return {
        primary: stats.pacmanBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.pacmanRuns} run${stats.pacmanRuns === 1 ? '' : 's'}`,
      };
    case 'tetris':
      return {
        primary: stats.tetrisBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.tetrisRuns} run${stats.tetrisRuns === 1 ? '' : 's'}`,
      };
    case 'g2048':
      return {
        primary: stats.g2048BestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.g2048Runs} run${stats.g2048Runs === 1 ? '' : 's'}`,
      };
    case 'breakout':
      return {
        primary: stats.breakoutBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.breakoutRuns} run${stats.breakoutRuns === 1 ? '' : 's'}`,
      };
    case 'flappybird':
      return {
        primary: stats.flappyBestScore,
        unitLabel: 'pipes',
        secondaryLabel: `${stats.flappyRuns} run${stats.flappyRuns === 1 ? '' : 's'}`,
      };
    case 'snake':
      return {
        primary: stats.snakeBestScore,
        unitLabel: 'apples',
        secondaryLabel: `${stats.snakeRuns} run${stats.snakeRuns === 1 ? '' : 's'}`,
      };
    case 'wordle':
      return {
        primary: stats.wordleBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.wordleWins} win${stats.wordleWins === 1 ? '' : 's'}`,
      };
    case 'hangman':
      return {
        primary: stats.hangmanBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.hangmanWins} win${stats.hangmanWins === 1 ? '' : 's'}`,
      };
    case 'basketball':
      return {
        primary: stats.basketballBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.basketballBestStreak} best streak`,
      };
    case 'stoptimer':
      return {
        primary: stats.stopTimerBestScore,
        unitLabel: 'acc',
        secondaryLabel: `${stats.stopTimerExactHits} exact`,
        secondarySort: stats.stopTimerExactHits,
      };
    case 'mcwordle':
      return {
        primary: stats.mcWordleBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.mcWordleWins} win${stats.mcWordleWins === 1 ? '' : 's'}`,
      };
    case 'backrooms':
      return {
        primary: stats.backroomsKeysFound,
        unitLabel: 'keys',
        secondaryLabel: `Best ${stats.backroomsBestKeys} in run`,
      };
    case 'minesweeper':
      return {
        primary: stats.minesweeperBestTimeSec,
        unitLabel: 'sec',
        secondaryLabel: `${stats.minesweeperWins} win${stats.minesweeperWins === 1 ? '' : 's'}`,
        ascending: true,
        secondarySort: stats.minesweeperWins,
      };
  }
}

function formatRelativeOrDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Recently';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function getRankTone(rank: number): string {
  if (rank === 1) return 'text-amber-300 font-bold';
  if (rank === 2) return 'text-neutral-200 font-bold';
  if (rank === 3) return 'text-amber-600 font-bold';
  return 'text-white/45 font-medium';
}

interface PodiumEntry {
  rank: 1 | 2 | 3;
  member: UserProfile;
  value: string;
  label: string;
}

function PodiumStrip({
  entries,
  currentUserId,
  onInspectProfile,
}: {
  entries: PodiumEntry[];
  currentUserId: string;
  onInspectProfile: (userId: string) => void;
}) {
  if (entries.length < 2) return null;
  // Arrange visually: #2 left, #1 center, #3 right
  const ordered = [
    entries.find((e) => e.rank === 2),
    entries.find((e) => e.rank === 1),
    entries.find((e) => e.rank === 3),
  ].filter((e): e is PodiumEntry => Boolean(e));

  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 items-end pt-1">
      {ordered.map((entry) => {
        const isFirst = entry.rank === 1;
        const isSelf = entry.member.id === currentUserId;
        const borderClass = isFirst
          ? 'border-amber-300/35 bg-[#12110e]'
          : entry.rank === 2
            ? 'border-white/20 bg-[#0e0f12]'
            : 'border-amber-700/35 bg-[#100e0d]';
        const rankColor = isFirst
          ? 'text-amber-300'
          : entry.rank === 2
            ? 'text-neutral-200'
            : 'text-amber-500';

        return (
          <button
            key={entry.member.id}
            type="button"
            onClick={() => onInspectProfile(entry.member.id)}
            className={`group rounded-2xl border ${borderClass} ${
              isFirst ? 'p-4 sm:p-5 min-h-[172px] sm:min-h-[190px]' : 'p-3 sm:p-4 min-h-[146px] sm:min-h-[160px]'
            } flex flex-col items-center justify-between text-center gap-2 transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-white/35 cursor-pointer`}
          >
            <span className={`text-xs font-mono font-bold tabular-nums ${rankColor}`}>
              #{entry.rank}
            </span>

            <div className="flex flex-col items-center gap-2 min-w-0 w-full">
              <AvatarMedia
                avatarUrl={entry.member.avatarUrl}
                avatarColor={entry.member.avatarColor}
                avatarCrop={entry.member.avatarCrop ?? DEFAULT_CROP}
                sizeClass={isFirst ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-10 h-10 sm:w-11 sm:h-11'}
                logoClass="w-6 h-6"
              />
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {entry.member.displayName || entry.member.username}
                  {isSelf ? ' (You)' : ''}
                </p>
                <p className="text-[11px] text-white/45 truncate hidden sm:block">
                  @{entry.member.username}
                </p>
              </div>
            </div>

            <div className="tabular-nums">
              <p className={`${isFirst ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'} font-bold text-white leading-none`}>
                {entry.value}
              </p>
              <p className="text-[10px] sm:text-[11px] text-white/45 mt-1">{entry.label}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

const LEADERBOARD_TABS: { id: LeaderboardTab; label: string; icon: typeof Eye }[] = [
  { id: 'most-views', label: 'Views', icon: Eye },
  { id: 'my-views', label: 'Visitors', icon: Users },
  { id: 'most-stars', label: 'Stars', icon: Trophy },
  { id: 'top-levels', label: 'Levels', icon: Sparkles },
  { id: 'minigames', label: 'Games', icon: Gamepad2 },
];

export function TalkyLeaderboardsView({
  user,
  allUsers,
  profileViewsMap,
  initialTab = 'most-views',
  initialGameId = 'geometrydash',
  onInspectProfile,
  onPlayGame,
}: TalkyLeaderboardsViewProps) {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>(initialTab);
  const [selectedGame, setSelectedGame] = useState<MinigameId>(initialGameId);
  const [allGameStats, setAllGameStats] = useState<Record<string, UserMinigameStats>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [myViewsSort, setMyViewsSort] = useState<'recent' | 'count'>('recent');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSelectedGame(initialGameId);
  }, [initialGameId]);

  useEffect(() => {
    return subscribeToAllMinigameStats(setAllGameStats);
  }, []);

  const humanUsers = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) {
      if (!u.isBot) map.set(u.id, u);
    }
    if (!user.isBot) {
      map.set(user.id, user);
    }
    return Array.from(map.values());
  }, [allUsers, user]);

  const usersById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) {
      map.set(u.id, u);
    }
    map.set(user.id, user);
    return map;
  }, [allUsers, user]);

  const mostViewsRanked = useMemo(() => {
    return humanUsers
      .map((member) => {
        const rec = profileViewsMap[member.id];
        const totalViews = rec?.totalCount ?? 0;
        const uniqueViewers = rec ? Object.keys(rec.visitors).length : 0;
        return { member, totalViews, uniqueViewers };
      })
      .sort((a, b) => {
        if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
        if (b.uniqueViewers !== a.uniqueViewers) return b.uniqueViewers - a.uniqueViewers;
        return a.member.username.localeCompare(b.member.username);
      });
  }, [humanUsers, profileViewsMap]);

  const mostStarsRanked = useMemo(() => {
    return humanUsers
      .map((member) => {
        const stars =
          typeof member.stars === 'number' && Number.isFinite(member.stars)
            ? Math.max(0, Math.floor(member.stars))
            : DEFAULT_STARTING_STARS;
        return { member, stars };
      })
      .sort((a, b) => {
        if (b.stars !== a.stars) return b.stars - a.stars;
        return a.member.username.localeCompare(b.member.username);
      });
  }, [humanUsers]);

  const topLevelsRanked = useMemo(() => {
    return humanUsers
      .map((member) => {
        const xp =
          typeof member.xp === 'number' && Number.isFinite(member.xp)
            ? Math.max(0, Math.floor(member.xp))
            : 0;
        const progress = computeLevelProgress(xp);
        return { member, xp, progress };
      })
      .sort((a, b) => {
        if (b.xp !== a.xp) return b.xp - a.xp;
        return a.member.username.localeCompare(b.member.username);
      });
  }, [humanUsers]);

  const minigameRanked = useMemo(() => {
    const rows = humanUsers
      .map((member) => {
        const st = allGameStats[member.id];
        if (!st) return null;
        const metric = getMinigameMetric(st, selectedGame);
        if (metric.primary <= 0) return null;
        return { member, stats: st, metric };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row));

    rows.sort((a, b) => {
      if (a.metric.ascending) {
        if (a.metric.primary !== b.metric.primary) return a.metric.primary - b.metric.primary;
      } else if (b.metric.primary !== a.metric.primary) {
        return b.metric.primary - a.metric.primary;
      }
      const secA = a.metric.secondarySort ?? 0;
      const secB = b.metric.secondarySort ?? 0;
      if (secB !== secA) return secB - secA;
      return a.member.username.localeCompare(b.member.username);
    });

    return rows;
  }, [humanUsers, allGameStats, selectedGame]);

  const myViewsRecord = profileViewsMap[user.id];
  const myTotalViews = myViewsRecord?.totalCount ?? 0;
  const myVisitorsList = useMemo(() => {
    const entries = Object.values(myViewsRecord?.visitors ?? {});
    return entries
      .map((entry) => ({
        entry,
        visitor: usersById.get(entry.viewerId) ?? null,
      }))
      .sort((a, b) => {
        if (myViewsSort === 'count' && b.entry.viewCount !== a.entry.viewCount) {
          return b.entry.viewCount - a.entry.viewCount;
        }
        return b.entry.lastViewedAt - a.entry.lastViewedAt;
      });
  }, [myViewsRecord, usersById, myViewsSort]);

  const myViewsRank = useMemo(() => {
    const idx = mostViewsRanked.findIndex((r) => r.member.id === user.id);
    return idx >= 0 ? idx + 1 : null;
  }, [mostViewsRanked, user.id]);

  const myStarsRank = useMemo(() => {
    const idx = mostStarsRanked.findIndex((r) => r.member.id === user.id);
    return idx >= 0 ? idx + 1 : null;
  }, [mostStarsRanked, user.id]);

  const myStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  const cleanQuery = searchQuery.trim().toLowerCase();
  const showPodium = cleanQuery.length === 0;

  const matchesQuery = (member: UserProfile) =>
    !cleanQuery ||
    member.displayName.toLowerCase().includes(cleanQuery) ||
    member.username.toLowerCase().includes(cleanQuery);

  const filteredMostViews = useMemo(
    () => mostViewsRanked.filter((r) => matchesQuery(r.member)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mostViewsRanked, cleanQuery],
  );
  const filteredMostStars = useMemo(
    () => mostStarsRanked.filter((r) => matchesQuery(r.member)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mostStarsRanked, cleanQuery],
  );
  const filteredTopLevels = useMemo(
    () => topLevelsRanked.filter((r) => matchesQuery(r.member)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topLevelsRanked, cleanQuery],
  );
  const filteredVisitors = useMemo(() => {
    if (!cleanQuery) return myVisitorsList;
    return myVisitorsList.filter(({ visitor, entry }) => {
      if (!visitor) return entry.viewerId.toLowerCase().includes(cleanQuery);
      return (
        visitor.displayName.toLowerCase().includes(cleanQuery) ||
        visitor.username.toLowerCase().includes(cleanQuery)
      );
    });
  }, [myVisitorsList, cleanQuery]);
  const filteredMinigames = useMemo(
    () => minigameRanked.filter((r) => matchesQuery(r.member)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minigameRanked, cleanQuery],
  );

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Quiet Personal Standing */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-white/[0.08]">
        <div>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Leaderboards
          </h1>
          <p className="text-xs sm:text-sm text-white/55 mt-1">
            Click any member to inspect their profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/60 tabular-nums">
          <span>
            Views <strong className="text-white font-semibold">{myTotalViews.toLocaleString()}</strong>
            {myViewsRank !== null ? ` (#${myViewsRank})` : ''}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span>
            Stars <strong className="text-amber-200 font-semibold">{myStars.toLocaleString()}</strong>
            {myStarsRank !== null ? ` (#${myStarsRank})` : ''}
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span>
            Visitors <strong className="text-white font-semibold">{myVisitorsList.length.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      {/* Category Switcher + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.035] border border-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
          {LEADERBOARD_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-black font-semibold' : 'text-white/60 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="lb-tab-indicator"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'my-views' && myVisitorsList.length > 1 && (
            <button
              type="button"
              onClick={() => setMyViewsSort((s) => (s === 'recent' ? 'count' : 'recent'))}
              className="h-9 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-white/80 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-white/50" />
              <span>{myViewsSort === 'recent' ? 'Recent' : 'Most views'}</span>
            </button>
          )}

          <div className="relative w-full md:w-56">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search members..."
              className="w-full h-9 pl-8 pr-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
            />
          </div>
        </div>
      </div>

      {/* Tab 1: Most Profile Views */}
      {activeTab === 'most-views' && (
        <div className="space-y-4">
          {showPodium && (
            <PodiumStrip
              currentUserId={user.id}
              onInspectProfile={onInspectProfile}
              entries={mostViewsRanked.slice(0, 3).map((r, i) => ({
                rank: (i + 1) as 1 | 2 | 3,
                member: r.member,
                value: r.totalViews.toLocaleString(),
                label: `view${r.totalViews === 1 ? '' : 's'}`,
              }))}
            />
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Rank &amp; member</span>
              <span>Views</span>
            </div>

            {filteredMostViews.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-white/45">
                No matching members found.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredMostViews.map(({ member, totalViews, uniqueViewers }) => {
                  const trueRank = mostViewsRanked.findIndex((r) => r.member.id === member.id) + 1;
                  const isSelf = member.id === user.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onInspectProfile(member.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelf ? 'bg-white/[0.055] hover:bg-white/[0.09]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(trueRank)}`}>
                          #{trueRank}
                        </span>
                        <AvatarMedia
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          avatarCrop={member.avatarCrop ?? DEFAULT_CROP}
                          sizeClass="w-9 h-9 shrink-0"
                          logoClass="w-5 h-5"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {member.displayName || member.username}
                            {isSelf && <span className="ml-1.5 text-[11px] font-normal text-white/50">You</span>}
                          </p>
                          <p className="text-xs text-white/45 truncate tabular-nums">
                            @{member.username} · {uniqueViewers} unique
                          </p>
                        </div>
                      </div>

                      <span className="text-sm font-semibold text-white tabular-nums shrink-0">
                        {totalViews.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Your Profile Visitors */}
      {activeTab === 'my-views' && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-medium text-white/45">
            <span>Visitor ({myVisitorsList.length.toLocaleString()} unique)</span>
            <span>Visits · Last seen</span>
          </div>

          {filteredVisitors.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-1.5">
              <Eye className="w-6 h-6 text-white/25 mx-auto" />
              <p className="text-sm font-medium text-white/75">
                {myVisitorsList.length === 0 ? 'No profile views yet' : 'No matching visitors'}
              </p>
              <p className="text-xs text-white/45 max-w-xs mx-auto">
                {myVisitorsList.length === 0
                  ? 'When other members open your profile, they appear here.'
                  : 'Try another name or username.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {filteredVisitors.map(({ entry, visitor }) => {
                const displayName = visitor?.displayName || visitor?.username || 'Former Member';
                const username = visitor?.username || entry.viewerId;
                return (
                  <button
                    key={entry.viewerId}
                    type="button"
                    disabled={!visitor}
                    onClick={() => visitor && onInspectProfile(visitor.id)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.035] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarMedia
                        avatarUrl={visitor?.avatarUrl ?? null}
                        avatarColor={visitor?.avatarColor ?? '#404040'}
                        avatarCrop={visitor?.avatarCrop ?? DEFAULT_CROP}
                        sizeClass="w-9 h-9 shrink-0"
                        logoClass="w-5 h-5"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                        <p className="text-xs text-white/45 truncate">@{username}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-semibold text-white">
                        {entry.viewCount} view{entry.viewCount === 1 ? '' : 's'}
                      </p>
                      <p className="text-[11px] text-white/45">
                        {formatRelativeOrDate(entry.lastViewedAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Most Stars */}
      {activeTab === 'most-stars' && (
        <div className="space-y-4">
          {showPodium && (
            <PodiumStrip
              currentUserId={user.id}
              onInspectProfile={onInspectProfile}
              entries={mostStarsRanked.slice(0, 3).map((r, i) => ({
                rank: (i + 1) as 1 | 2 | 3,
                member: r.member,
                value: r.stars.toLocaleString(),
                label: 'Stars',
              }))}
            />
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Rank &amp; member</span>
              <span>Balance</span>
            </div>

            {filteredMostStars.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-white/45">
                No matching members found.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredMostStars.map(({ member, stars }) => {
                  const trueRank = mostStarsRanked.findIndex((r) => r.member.id === member.id) + 1;
                  const isSelf = member.id === user.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onInspectProfile(member.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelf ? 'bg-white/[0.055] hover:bg-white/[0.09]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(trueRank)}`}>
                          #{trueRank}
                        </span>
                        <AvatarMedia
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          avatarCrop={member.avatarCrop ?? DEFAULT_CROP}
                          sizeClass="w-9 h-9 shrink-0"
                          logoClass="w-5 h-5"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {member.displayName || member.username}
                            {isSelf && <span className="ml-1.5 text-[11px] font-normal text-white/50">You</span>}
                          </p>
                          <p className="text-xs text-white/45 truncate">@{member.username}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                        <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain" />
                        <span className="text-sm font-semibold text-amber-200">
                          {stars.toLocaleString()}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Top Levels */}
      {activeTab === 'top-levels' && (
        <div className="space-y-4">
          {showPodium && (
            <PodiumStrip
              currentUserId={user.id}
              onInspectProfile={onInspectProfile}
              entries={topLevelsRanked.slice(0, 3).map((r, i) => ({
                rank: (i + 1) as 1 | 2 | 3,
                member: r.member,
                value: `Lv ${r.progress.level}`,
                label: `${r.xp.toLocaleString()} XP`,
              }))}
            />
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Rank &amp; member</span>
              <span>Level · XP</span>
            </div>

            {filteredTopLevels.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-white/45">
                No matching members found.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredTopLevels.map(({ member, xp, progress }) => {
                  const trueRank = topLevelsRanked.findIndex((r) => r.member.id === member.id) + 1;
                  const isSelf = member.id === user.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onInspectProfile(member.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelf ? 'bg-white/[0.055] hover:bg-white/[0.09]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(trueRank)}`}>
                          #{trueRank}
                        </span>
                        <AvatarMedia
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          avatarCrop={member.avatarCrop ?? DEFAULT_CROP}
                          sizeClass="w-9 h-9 shrink-0"
                          logoClass="w-5 h-5"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-semibold text-white truncate">
                              {member.displayName || member.username}
                              {isSelf && <span className="ml-1.5 text-[11px] font-normal text-white/50">You</span>}
                            </p>
                            <LevelBadgeInline xp={xp} compact />
                          </div>
                          <p className="text-xs text-white/45 truncate">
                            @{member.username} · {progress.tierTitle}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-semibold text-white">Lv {progress.level}</p>
                        <p className="text-[11px] text-white/45">{xp.toLocaleString()} XP</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Game High Scores */}
      {activeTab === 'minigames' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {MINIGAME_BOARD_ORDER.map((gid) => {
              const active = selectedGame === gid;
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => setSelectedGame(gid)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-black font-semibold'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-white/65 hover:text-white'
                  }`}
                >
                  {MINIGAME_DISPLAY_NAMES[gid]}
                </button>
              );
            })}
          </div>

          {onPlayGame && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-white/[0.08] bg-[#0c0d10]">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {MINIGAME_DISPLAY_NAMES[selectedGame]}
                </p>
                <p className="text-xs text-white/50 truncate">
                  {filteredMinigames.length} ranked player{filteredMinigames.length === 1 ? '' : 's'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onPlayGame(selectedGame)}
                className="h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-black text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play</span>
              </button>
            </div>
          )}

          {showPodium && (
            <PodiumStrip
              currentUserId={user.id}
              onInspectProfile={onInspectProfile}
              entries={minigameRanked.slice(0, 3).map((r, i) => ({
                rank: (i + 1) as 1 | 2 | 3,
                member: r.member,
                value: `${r.metric.primary.toLocaleString()} ${r.metric.unitLabel}`,
                label: r.metric.secondaryLabel,
              }))}
            />
          )}

          <div className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.07] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Rank &amp; player</span>
              <span>{selectedGame === 'minesweeper' ? 'Fastest clear' : 'Best'}</span>
            </div>

            {filteredMinigames.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <Gamepad2 className="w-6 h-6 text-white/25 mx-auto" />
                <p className="text-sm font-medium text-white/75">
                  No scores for {MINIGAME_DISPLAY_NAMES[selectedGame]} yet
                </p>
                {onPlayGame ? (
                  <button
                    type="button"
                    onClick={() => onPlayGame(selectedGame)}
                    className="h-9 px-4 mt-1 rounded-lg bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-200 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Claim #1</span>
                  </button>
                ) : (
                  <p className="text-xs text-white/45">Play a round to claim #1 on this board.</p>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {filteredMinigames.map(({ member, metric }) => {
                  const trueRank = minigameRanked.findIndex((r) => r.member.id === member.id) + 1;
                  const isSelf = member.id === user.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onInspectProfile(member.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelf ? 'bg-white/[0.055] hover:bg-white/[0.09]' : 'hover:bg-white/[0.035]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(trueRank)}`}>
                          #{trueRank}
                        </span>
                        <AvatarMedia
                          avatarUrl={member.avatarUrl}
                          avatarColor={member.avatarColor}
                          avatarCrop={member.avatarCrop ?? DEFAULT_CROP}
                          sizeClass="w-9 h-9 shrink-0"
                          logoClass="w-5 h-5"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {member.displayName || member.username}
                            {isSelf && <span className="ml-1.5 text-[11px] font-normal text-white/50">You</span>}
                          </p>
                          <p className="text-xs text-white/45 truncate tabular-nums">
                            @{member.username} · {metric.secondaryLabel}
                          </p>
                        </div>
                      </div>

                      <span className="text-sm font-semibold text-amber-200 tabular-nums shrink-0">
                        {metric.primary.toLocaleString()} {metric.unitLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
