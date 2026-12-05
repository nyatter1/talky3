import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Eye, Gamepad2, Search, Sparkles, Trophy, Users } from 'lucide-react';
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

interface TalkyLeaderboardsViewProps {
  user: UserProfile;
  allUsers: UserProfile[];
  profileViewsMap: Record<string, UserProfileViewsRecord>;
  onInspectProfile: (userId: string) => void;
}

type LeaderboardTab =
  | 'most-views'
  | 'my-views'
  | 'most-stars'
  | 'top-levels'
  | 'minigames';

const MINIGAME_BOARD_ORDER: MinigameId[] = [
  'geometrydash',
  'basketball',
  'pacman',
  'tetris',
  'g2048',
  'breakout',
  'flappybird',
  'snake',
  'stoptimer',
  'mcwordle',
  'backrooms',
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
        secondaryLabel: `${stats.gdClears} clear${stats.gdClears === 1 ? '' : 's'} · ${stats.gdBestCoins}/3 coins · ${stats.gdStarsEarned} ⭐`,
        secondarySort: stats.gdClears * 10 + stats.gdBestCoins,
      };
    case 'pacman':
      return {
        primary: stats.pacmanBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.pacmanRuns} run${stats.pacmanRuns === 1 ? '' : 's'} · ${stats.pacmanStarsEarned} ⭐`,
      };
    case 'tetris':
      return {
        primary: stats.tetrisBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.tetrisRuns} run${stats.tetrisRuns === 1 ? '' : 's'} · ${stats.tetrisStarsEarned} ⭐`,
      };
    case 'g2048':
      return {
        primary: stats.g2048BestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.g2048Runs} run${stats.g2048Runs === 1 ? '' : 's'} · ${stats.g2048StarsEarned} ⭐`,
      };
    case 'breakout':
      return {
        primary: stats.breakoutBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.breakoutRuns} run${stats.breakoutRuns === 1 ? '' : 's'} · ${stats.breakoutStarsEarned} ⭐`,
      };
    case 'flappybird':
      return {
        primary: stats.flappyBestScore,
        unitLabel: 'pipes',
        secondaryLabel: `${stats.flappyRuns} run${stats.flappyRuns === 1 ? '' : 's'} · ${stats.flappyStarsEarned} ⭐`,
      };
    case 'snake':
      return {
        primary: stats.snakeBestScore,
        unitLabel: 'apples',
        secondaryLabel: `${stats.snakeRuns} run${stats.snakeRuns === 1 ? '' : 's'} · ${stats.snakeStarsEarned} ⭐`,
      };
    case 'wordle':
      return {
        primary: stats.wordleBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.wordleWins} win${stats.wordleWins === 1 ? '' : 's'} · ${stats.wordleStarsEarned} ⭐`,
      };
    case 'hangman':
      return {
        primary: stats.hangmanBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.hangmanWins} win${stats.hangmanWins === 1 ? '' : 's'} · ${stats.hangmanStarsEarned} ⭐`,
      };
    case 'basketball':
      return {
        primary: stats.basketballBestScore,
        unitLabel: 'pts',
        secondaryLabel: `${stats.basketballBestStreak} best streak · ${stats.basketballRuns} run${stats.basketballRuns === 1 ? '' : 's'} · ${stats.basketballStarsEarned} ⭐`,
      };
    case 'stoptimer':
      return {
        primary: stats.stopTimerBestScore,
        unitLabel: 'acc',
        secondaryLabel: `${stats.stopTimerExactHits} exact · ${stats.stopTimerRuns} run${stats.stopTimerRuns === 1 ? '' : 's'} · ${stats.stopTimerStarsEarned} ⭐`,
        secondarySort: stats.stopTimerExactHits,
      };
    case 'mcwordle':
      return {
        primary: stats.mcWordleBestStreak,
        unitLabel: 'streak',
        secondaryLabel: `${stats.mcWordleWins} win${stats.mcWordleWins === 1 ? '' : 's'} · ${stats.mcWordleStarsEarned} ⭐`,
      };
    case 'backrooms':
      return {
        primary: stats.backroomsKeysFound,
        unitLabel: 'keys',
        secondaryLabel: `Best ${stats.backroomsBestKeys} in run · ${stats.backroomsStarsEarned} ⭐`,
      };
    case 'minesweeper':
      return {
        primary: stats.minesweeperBestTimeSec,
        unitLabel: 'sec best',
        secondaryLabel: `${stats.minesweeperWins} win${stats.minesweeperWins === 1 ? '' : 's'} · ${stats.minesweeperStarsEarned} ⭐`,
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
  if (rank === 2) return 'text-slate-200 font-bold';
  if (rank === 3) return 'text-amber-600 font-bold';
  return 'text-white/50 font-medium';
}

export function TalkyLeaderboardsView({
  user,
  allUsers,
  profileViewsMap,
  onInspectProfile,
}: TalkyLeaderboardsViewProps) {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('most-views');
  const [selectedGame, setSelectedGame] = useState<MinigameId>('pacman');
  const [allGameStats, setAllGameStats] = useState<Record<string, UserMinigameStats>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [myViewsSort, setMyViewsSort] = useState<'recent' | 'count'>('recent');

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
        if (b.uniqueViewers !== a.uniqueViewers) {
          return b.uniqueViewers - a.uniqueViewers;
        }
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
        if (a.metric.primary !== b.metric.primary) {
          return a.metric.primary - b.metric.primary;
        }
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
        if (myViewsSort === 'count') {
          if (b.entry.viewCount !== a.entry.viewCount) {
            return b.entry.viewCount - a.entry.viewCount;
          }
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

  const filteredMostViews = useMemo(() => {
    if (!cleanQuery) return mostViewsRanked;
    return mostViewsRanked.filter(
      ({ member }) =>
        member.displayName.toLowerCase().includes(cleanQuery) ||
        member.username.toLowerCase().includes(cleanQuery),
    );
  }, [mostViewsRanked, cleanQuery]);

  const filteredMostStars = useMemo(() => {
    if (!cleanQuery) return mostStarsRanked;
    return mostStarsRanked.filter(
      ({ member }) =>
        member.displayName.toLowerCase().includes(cleanQuery) ||
        member.username.toLowerCase().includes(cleanQuery),
    );
  }, [mostStarsRanked, cleanQuery]);

  const filteredTopLevels = useMemo(() => {
    if (!cleanQuery) return topLevelsRanked;
    return topLevelsRanked.filter(
      ({ member }) =>
        member.displayName.toLowerCase().includes(cleanQuery) ||
        member.username.toLowerCase().includes(cleanQuery),
    );
  }, [topLevelsRanked, cleanQuery]);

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

  const filteredMinigames = useMemo(() => {
    if (!cleanQuery) return minigameRanked;
    return minigameRanked.filter(
      ({ member }) =>
        member.displayName.toLowerCase().includes(cleanQuery) ||
        member.username.toLowerCase().includes(cleanQuery),
    );
  }, [minigameRanked, cleanQuery]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Personal Standing Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1
            className="text-2xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Leaderboards
          </h1>
          <p className="text-xs sm:text-sm text-white/55 mt-1">
            Community rankings for profile views, arcade high scores, and Stars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/65 tabular-nums">
          <span>
            Your Views:{' '}
            <strong className="text-white font-semibold">
              {myTotalViews.toLocaleString()}
            </strong>
            {myViewsRank !== null ? ` (#${myViewsRank})` : ''}
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span>
            Visitors:{' '}
            <strong className="text-white font-semibold">
              {myVisitorsList.length.toLocaleString()}
            </strong>
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <img src="/stars.png" alt="Stars" className="w-3.5 h-3.5 object-contain" />
            <strong className="text-amber-200 font-semibold">
              {myStars.toLocaleString()}
            </strong>
            {myStarsRank !== null ? ` (#${myStarsRank})` : ''}
          </span>
        </div>
      </div>

      {/* Category Switcher + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {(
            [
              { id: 'most-views', label: 'Most Profile Views', icon: Eye },
              { id: 'my-views', label: 'Your Profile Views', icon: Users },
              { id: 'most-stars', label: 'Most Stars', icon: Trophy },
              { id: 'top-levels', label: 'Top Levels', icon: Sparkles },
              { id: 'minigames', label: 'Arcade High Scores', icon: Gamepad2 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-black'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'my-views' && myVisitorsList.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setMyViewsSort((s) => (s === 'recent' ? 'count' : 'recent'))
              }
              className="h-9 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/80 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-white/55" />
              <span>{myViewsSort === 'recent' ? 'Sort: Recent' : 'Sort: Most Views'}</span>
            </button>
          )}

          <div className="relative w-full md:w-60">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search members..."
              className="w-full h-9 pl-8 pr-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>
        </div>
      </div>

      {/* Tab 1: Most Profile Views */}
      {activeTab === 'most-views' && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-white/45">
            <span>Rank &amp; Member</span>
            <span>Profile Views</span>
          </div>

          {filteredMostViews.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-white/45">
              No matching members found.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {filteredMostViews.map(({ member, totalViews, uniqueViewers }) => {
                const trueRank =
                  mostViewsRanked.findIndex((r) => r.member.id === member.id) + 1;
                const isSelf = member.id === user.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onInspectProfile(member.id)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isSelf ? 'bg-white/[0.06] hover:bg-white/[0.1]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(
                          trueRank,
                        )}`}
                      >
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
                          {isSelf && (
                            <span className="ml-1.5 text-[11px] font-normal text-white/55">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-white/45 truncate">
                          @{member.username} ·{' '}
                          <span className="tabular-nums">
                            {uniqueViewers} unique visitor
                            {uniqueViewers === 1 ? '' : 's'}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-white tabular-nums">
                        {totalViews.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-white/45">
                        view{totalViews === 1 ? '' : 's'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Your Profile Views & Visitors */}
      {activeTab === 'my-views' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-white">Your Profile Visitors</p>
              <p className="text-xs text-white/50">
                People who opened and viewed your profile card.
              </p>
            </div>
            <div className="flex items-center gap-6 tabular-nums">
              <div className="text-right">
                <p className="text-lg font-bold text-white">
                  {myTotalViews.toLocaleString()}
                </p>
                <p className="text-[11px] text-white/45">Total Views</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-white">
                  {myVisitorsList.length.toLocaleString()}
                </p>
                <p className="text-[11px] text-white/45">Unique People</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Visitor</span>
              <span>Views &amp; Last Seen</span>
            </div>

            {filteredVisitors.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-1.5">
                <Eye className="w-6 h-6 text-white/25 mx-auto" />
                <p className="text-sm font-medium text-white/75">
                  {myVisitorsList.length === 0
                    ? 'No profile views yet'
                    : 'No matching visitors'}
                </p>
                <p className="text-xs text-white/45 max-w-xs mx-auto">
                  {myVisitorsList.length === 0
                    ? 'When other members open your profile, they will show up here.'
                    : 'Try a different name or username.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {filteredVisitors.map(({ entry, visitor }) => {
                  const displayName =
                    visitor?.displayName || visitor?.username || 'Former Member';
                  const username = visitor?.username || entry.viewerId;
                  return (
                    <button
                      key={entry.viewerId}
                      type="button"
                      disabled={!visitor}
                      onClick={() => visitor && onInspectProfile(visitor.id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] disabled:opacity-60 transition-colors cursor-pointer"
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
                          <p className="text-sm font-semibold text-white truncate">
                            {displayName}
                          </p>
                          <p className="text-xs text-white/45 truncate">@{username}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-white tabular-nums">
                          {entry.viewCount} view{entry.viewCount === 1 ? '' : 's'}
                        </p>
                        <p className="text-[11px] text-white/45 tabular-nums">
                          {formatRelativeOrDate(entry.lastViewedAt)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Most Stars */}
      {activeTab === 'most-stars' && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-white/45">
            <span>Rank &amp; Member</span>
            <span>Stars Balance</span>
          </div>

          {filteredMostStars.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-white/45">
              No matching members found.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {filteredMostStars.map(({ member, stars }) => {
                const trueRank =
                  mostStarsRanked.findIndex((r) => r.member.id === member.id) + 1;
                const isSelf = member.id === user.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onInspectProfile(member.id)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isSelf ? 'bg-white/[0.06] hover:bg-white/[0.1]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(
                          trueRank,
                        )}`}
                      >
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
                          {isSelf && (
                            <span className="ml-1.5 text-[11px] font-normal text-white/55">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-white/45 truncate">
                          @{member.username}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                      <img
                        src="/stars.png"
                        alt="Stars"
                        className="w-4 h-4 object-contain"
                      />
                      <span className="text-sm font-bold text-amber-200">
                        {stars.toLocaleString()}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Top Levels & XP */}
      {activeTab === 'top-levels' && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-white/45">
            <span>Rank &amp; Member</span>
            <span>Level &amp; XP</span>
          </div>

          {filteredTopLevels.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-white/45">
              No matching members found.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {filteredTopLevels.map(({ member, xp, progress }) => {
                const trueRank =
                  topLevelsRanked.findIndex((r) => r.member.id === member.id) + 1;
                const isSelf = member.id === user.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onInspectProfile(member.id)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isSelf ? 'bg-white/[0.06] hover:bg-white/[0.1]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(
                          trueRank,
                        )}`}
                      >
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
                            {isSelf && (
                              <span className="ml-1.5 text-[11px] font-normal text-white/55">
                                (You)
                              </span>
                            )}
                          </p>
                          <LevelBadgeInline xp={xp} compact />
                        </div>
                        <p className="text-xs text-white/45 truncate">
                          @{member.username} · {progress.tierTitle}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-sm font-bold text-white">
                        Lv {progress.level}
                      </p>
                      <p className="text-[11px] text-white/50">
                        {xp.toLocaleString()} XP
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Minigame High Scores */}
      {activeTab === 'minigames' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {MINIGAME_BOARD_ORDER.map((gid) => {
              const active = selectedGame === gid;
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => setSelectedGame(gid)}
                  className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-white/75 border-white/10'
                  }`}
                >
                  {MINIGAME_DISPLAY_NAMES[gid]}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-medium text-white/45">
              <span>Rank &amp; Player ({MINIGAME_DISPLAY_NAMES[selectedGame]})</span>
              <span>{selectedGame === 'minesweeper' ? 'Fastest Clear' : 'Best Record'}</span>
            </div>

            {filteredMinigames.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-1.5">
                <Gamepad2 className="w-6 h-6 text-white/25 mx-auto" />
                <p className="text-sm font-medium text-white/75">
                  No recorded scores for {MINIGAME_DISPLAY_NAMES[selectedGame]} yet
                </p>
                <p className="text-xs text-white/45">
                  Play a round in the Minigames Arcade to claim #1 on this board.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {filteredMinigames.map(({ member, metric }) => {
                  const trueRank =
                    minigameRanked.findIndex((r) => r.member.id === member.id) + 1;
                  const isSelf = member.id === user.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => onInspectProfile(member.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isSelf ? 'bg-white/[0.06] hover:bg-white/[0.1]' : 'hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-8 text-xs font-mono tabular-nums shrink-0 ${getRankTone(
                            trueRank,
                          )}`}
                        >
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
                            {isSelf && (
                              <span className="ml-1.5 text-[11px] font-normal text-white/55">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-white/45 truncate">
                            @{member.username} · {metric.secondaryLabel}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-sm font-bold text-amber-200">
                          {metric.primary.toLocaleString()} {metric.unitLabel}
                        </p>
                      </div>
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
