import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Brush,
  CalendarCheck,
  ChevronLeft,
  Compass,
  Gamepad2,
  Gift,
  Play,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_CROP,
  DEFAULT_STARTING_STARS,
  type UserProfile,
} from '../lib/storage';
import type { CustomAccessoryRecord } from '../lib/customAccessoryRegistry';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { ServerProfile } from '../lib/servers';
import type { UserProfileViewsRecord } from '../lib/profileViews';
import type { MinigameId } from '../lib/minigames';
import { computeLevelProgress } from '../lib/xp';
import { VitroMarketplaceView } from './VitroMarketplaceView';
import { AdventCalendarView } from './AdventCalendarView';
import { DailyRewardsView } from './DailyRewardsView';
import { TalkyLeaderboardsView, type LeaderboardTab } from './TalkyLeaderboardsView';
import { MinigamesHubView } from './MinigamesHubView';
import { ArtStudioView } from './ArtStudioView';
import { AvatarMedia } from './ProfileMedia';

export type TalkyHubSection =
  | 'menu'
  | 'games'
  | 'leaderboards'
  | 'daily'
  | 'store'
  | 'studio'
  | 'advent';

interface TalkyHubViewProps {
  section: TalkyHubSection;
  onChangeSection: (next: TalkyHubSection) => void;
  user: UserProfile;
  servers?: ServerProfile[];
  allUsers: UserProfile[];
  profileViewsMap: Record<string, UserProfileViewsRecord>;
  customAccessories: CustomAccessoryRecord[];
  globalBadges: GlobalBadge[];
  globalRanks: GlobalRank[];
  guildTag: ResolvedGuildTag | null;
  readyAdventCount: number;
  dailyReady?: boolean;
  dailyStreak?: number;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenMyAccessories: () => void;
  onOpenCheatMenu?: () => void;
  onInspectProfile: (userId: string) => void;
  onOpenMobileNav: () => void;
  headerRight?: ReactNode;
  mobileBadgeCount?: number;
}

type MiniBoardMode = 'views' | 'stars' | 'levels';

const FEATURED_GAMES: {
  id: MinigameId;
  title: string;
  tag: string;
  accent: string;
}[] = [
  { id: 'geometrydash', title: 'Geometry Dash', tag: 'Rhythm · Coins', accent: 'bg-emerald-500/15 text-emerald-300' },
  { id: 'backrooms', title: 'The Backrooms', tag: '3D PSX Horror', accent: 'bg-amber-500/15 text-amber-300' },
  { id: 'pacman', title: 'Pac-Man', tag: 'Classic Arcade', accent: 'bg-yellow-400/15 text-yellow-300' },
  { id: 'flappybird', title: 'Flappy Bird', tag: 'Tap & Fly', accent: 'bg-sky-500/15 text-sky-300' },
];

export function TalkyHubView({
  section,
  onChangeSection,
  user,
  servers = [],
  allUsers,
  profileViewsMap,
  customAccessories,
  globalBadges,
  globalRanks,
  guildTag,
  readyAdventCount,
  dailyReady = false,
  dailyStreak = 0,
  onUserUpdated,
  onOpenMyAccessories,
  onInspectProfile,
  onOpenMobileNav,
  headerRight,
  mobileBadgeCount = 0,
}: TalkyHubViewProps) {
  const [miniBoardMode, setMiniBoardMode] = useState<MiniBoardMode>('views');
  const [pendingGameId, setPendingGameId] = useState<MinigameId | null>(null);
  const [lbInitialTab, setLbInitialTab] = useState<LeaderboardTab>('most-views');
  const [lbInitialGame, setLbInitialGame] = useState<MinigameId>('geometrydash');

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const myViewsCount = profileViewsMap[user.id]?.totalCount ?? 0;
  const myXp =
    typeof user.xp === 'number' && Number.isFinite(user.xp) ? Math.max(0, Math.floor(user.xp)) : 0;
  const myLevel = computeLevelProgress(myXp).level;

  const humanUsers = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) {
      if (!u.isBot) map.set(u.id, u);
    }
    if (!user.isBot) map.set(user.id, user);
    return Array.from(map.values());
  }, [allUsers, user]);

  const miniLeaders = useMemo(() => {
    if (miniBoardMode === 'stars') {
      return [...humanUsers]
        .map((m) => ({
          member: m,
          metric: `${(typeof m.stars === 'number' && Number.isFinite(m.stars) ? Math.max(0, Math.floor(m.stars)) : DEFAULT_STARTING_STARS).toLocaleString()} Stars`,
          score: typeof m.stars === 'number' && Number.isFinite(m.stars) ? m.stars : DEFAULT_STARTING_STARS,
        }))
        .sort((a, b) => b.score - a.score || a.member.username.localeCompare(b.member.username))
        .slice(0, 3);
    }
    if (miniBoardMode === 'levels') {
      return [...humanUsers]
        .map((m) => {
          const xp = typeof m.xp === 'number' && Number.isFinite(m.xp) ? Math.max(0, Math.floor(m.xp)) : 0;
          const lvl = computeLevelProgress(xp).level;
          return {
            member: m,
            metric: `Lv ${lvl}`,
            score: xp,
          };
        })
        .sort((a, b) => b.score - a.score || a.member.username.localeCompare(b.member.username))
        .slice(0, 3);
    }
    return [...humanUsers]
      .map((m) => {
        const views = profileViewsMap[m.id]?.totalCount ?? 0;
        return {
          member: m,
          metric: `${views.toLocaleString()} view${views === 1 ? '' : 's'}`,
          score: views,
        };
      })
      .sort((a, b) => b.score - a.score || a.member.username.localeCompare(b.member.username))
      .slice(0, 3);
  }, [humanUsers, miniBoardMode, profileViewsMap]);

  const openGame = useCallback(
    (gameId: MinigameId) => {
      setPendingGameId(gameId);
      onChangeSection('games');
    },
    [onChangeSection],
  );

  const openLeaderboardTab = useCallback(
    (tab: LeaderboardTab, gameId?: MinigameId) => {
      setLbInitialTab(tab);
      if (gameId) setLbInitialGame(gameId);
      onChangeSection('leaderboards');
    },
    [onChangeSection],
  );

  const navItems: {
    id: TalkyHubSection;
    label: string;
    dot?: boolean;
    count?: number;
  }[] = [
    { id: 'menu', label: 'Overview' },
    { id: 'games', label: 'Games' },
    { id: 'leaderboards', label: 'Leaderboards' },
    { id: 'daily', label: 'Daily', dot: dailyReady },
    { id: 'store', label: 'Store' },
    { id: 'studio', label: 'Studio' },
    { id: 'advent', label: 'Advent', count: readyAdventCount > 0 ? readyAdventCount : undefined },
  ];

  const hubCards: {
    id: Exclude<TalkyHubSection, 'menu'>;
    title: string;
    description: string;
    meta: string;
    icon: typeof Gamepad2;
    highlight?: boolean;
  }[] = [
    {
      id: 'games',
      title: 'Games',
      description: 'Jump right into 14 arcade, puzzle, and skill games for Stars and XP.',
      meta: '14 games',
      icon: Gamepad2,
    },
    {
      id: 'leaderboards',
      title: 'Leaderboards',
      description: 'See top members by profile views, Stars, levels, and game scores.',
      meta: `${myViewsCount.toLocaleString()} view${myViewsCount === 1 ? '' : 's'}`,
      icon: Trophy,
    },
    {
      id: 'daily',
      title: 'Daily Rewards',
      description: 'Check in each day to build your streak and claim bonus Stars.',
      meta: dailyReady ? 'Ready to claim' : dailyStreak > 0 ? `${dailyStreak}-day streak` : 'Day 1',
      icon: CalendarCheck,
      highlight: dailyReady,
    },
    {
      id: 'store',
      title: 'Vitro Store',
      description: 'Customize your profile with effects, frames, nameplates, and more.',
      meta: `${userStars.toLocaleString()} Stars`,
      icon: ShoppingBag,
    },
    {
      id: 'studio',
      title: 'Art Studio',
      description: 'Draw, animate layers, and publish custom profile art and emojis.',
      meta: 'Create & publish',
      icon: Brush,
    },
    {
      id: 'advent',
      title: 'Advent Calendar',
      description: 'Open daily December doors to unwrap bonus Stars.',
      meta: readyAdventCount > 0 ? `${readyAdventCount} ready` : 'Dec 1 – 25',
      icon: Gift,
      highlight: readyAdventCount > 0,
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-x-hidden">
      {/* Clean Single-Row Top Bar */}
      <div className="shrink-0 pt-[env(safe-area-inset-top)] discord-glass-header">
        <div className="min-h-12 px-3 sm:px-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label={
                mobileBadgeCount > 0
                  ? `Open navigation (${mobileBadgeCount} unread)`
                  : 'Open navigation'
              }
              className="relative md:hidden w-9 h-9 -ml-1 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
              {mobileBadgeCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {mobileBadgeCount > 9 ? '9+' : mobileBadgeCount}
                </span>
              )}
            </button>

            {section !== 'menu' ? (
              <button
                type="button"
                onClick={() => onChangeSection('menu')}
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Hub</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-white/80 shrink-0" />
                <span className="text-[15px] font-semibold text-white whitespace-nowrap">
                  Talky Hub
                </span>
              </div>
            )}
          </div>

          {/* Desktop Section Tabs */}
          <nav
            aria-label="Talky Hub sections"
            className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]"
          >
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeSection(item.id)}
                  className={`relative h-7 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-black font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hub-nav-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                  {item.dot && (
                    <span
                      className={`relative z-10 w-1.5 h-1.5 rounded-full shrink-0 ${
                        active ? 'bg-black' : 'bg-amber-300'
                      }`}
                    />
                  )}
                  {item.count !== undefined && (
                    <span
                      className={`relative z-10 text-[10px] font-semibold tabular-nums ${
                        active ? 'text-black/70' : 'text-amber-200/90'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Actions: Stars Balance + Inbox */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeSection('store')}
              className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
              <span>{userStars.toLocaleString()}</span>
            </button>
            {headerRight}
          </div>
        </div>

        {/* Mobile Scrollable Tab Strip */}
        <div className="md:hidden px-3 pb-2 flex items-center gap-1 overflow-x-auto no-scrollbar border-t border-white/[0.05] pt-2">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSection(item.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-black font-semibold'
                    : 'bg-white/[0.04] text-white/65 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="text-[10px] tabular-nums opacity-80">({item.count})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-h-0 ${
          section === 'studio'
            ? 'overflow-y-auto lg:overflow-hidden p-2 sm:p-3'
            : 'overflow-y-auto p-4 sm:p-6'
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {section === 'menu' ? (
            <motion.div
              key="hub-overview"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-5xl mx-auto py-2 sm:py-4 space-y-7 pb-10"
            >
              {/* Header + Interactive Quick Metrics Row */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
                <div className="space-y-1">
                  <h1
                    className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Talky Hub
                  </h1>
                  <p className="text-xs sm:text-sm text-white/55">
                    Play games, climb rankings, claim rewards, and customize your profile.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs tabular-nums">
                  <button
                    type="button"
                    onClick={() => openLeaderboardTab('my-views')}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer"
                  >
                    Views <strong className="text-white font-semibold ml-1">{myViewsCount.toLocaleString()}</strong>
                  </button>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <button
                    type="button"
                    onClick={() => openLeaderboardTab('top-levels')}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer"
                  >
                    Level <strong className="text-white font-semibold ml-1">{myLevel}</strong>
                  </button>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <button
                    type="button"
                    onClick={() => onChangeSection('daily')}
                    className="text-white/60 hover:text-white transition-colors cursor-pointer"
                  >
                    Streak{' '}
                    <strong className={`font-semibold ml-1 ${dailyReady ? 'text-amber-200' : 'text-white'}`}>
                      {dailyStreak}d{dailyReady ? ' (ready)' : ''}
                    </strong>
                  </button>
                </div>
              </div>

              {/* Clean Destination Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {hubCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => onChangeSection(card.id)}
                      className={`group rounded-2xl border p-5 text-left flex flex-col justify-between gap-5 transition-[background-color,border-color,transform] duration-150 hover:-translate-y-0.5 cursor-pointer ${
                        card.highlight
                          ? 'border-amber-300/30 bg-[#12110e] hover:border-amber-300/50'
                          : 'border-white/[0.08] bg-[#0c0d10] hover:bg-[#111216] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white/[0.055] flex items-center justify-center text-white/85 shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-white/30 group-hover:text-white transition-colors shrink-0" />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h2
                            className="text-base font-semibold text-white"
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {card.title}
                          </h2>
                          <span
                            className={`text-[11px] font-medium tabular-nums shrink-0 ${
                              card.highlight ? 'text-amber-200' : 'text-white/45'
                            }`}
                          >
                            {card.meta}
                          </span>
                        </div>
                        <p className="text-xs text-white/55 leading-relaxed">
                          {card.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 2-Column Interactive Preview: Quick Play + Mini Leaderboards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {/* Quick Play */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h2
                        className="text-base font-semibold text-white"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Quick play
                      </h2>
                      <p className="text-xs text-white/50 mt-0.5">
                        Jump straight into a game to earn Stars.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChangeSection('games')}
                      className="text-xs font-medium text-white/65 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      All 14 games →
                    </button>
                  </div>

                  <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                    {FEATURED_GAMES.map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => openGame(game.id)}
                        className="group w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.025] -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${game.accent}`}
                          >
                            <Gamepad2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {game.title}
                            </p>
                            <p className="text-[11px] text-white/45 truncate">
                              {game.tag}
                            </p>
                          </div>
                        </div>

                        <span className="h-7 px-2.5 rounded-md bg-white/[0.05] group-hover:bg-white text-[11px] font-medium text-white/75 group-hover:text-black inline-flex items-center gap-1 transition-colors shrink-0">
                          <Play className="w-3 h-3 fill-current" />
                          <span>Play</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                {/* Live Top 3 */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0c0d10] p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2
                        className="text-base font-semibold text-white"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        Top members
                      </h2>
                      <p className="text-xs text-white/50 mt-0.5">
                        Switch categories or view the full board.
                      </p>
                    </div>

                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.06]">
                      {(
                        [
                          { id: 'views', label: 'Views' },
                          { id: 'stars', label: 'Stars' },
                          { id: 'levels', label: 'Levels' },
                        ] as const
                      ).map((m) => {
                        const active = miniBoardMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMiniBoardMode(m.id)}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'bg-white text-black font-semibold'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] flex-1">
                    {miniLeaders.map((entry, idx) => {
                      const rank = idx + 1;
                      const isSelf = entry.member.id === user.id;
                      return (
                        <button
                          key={entry.member.id}
                          type="button"
                          onClick={() => onInspectProfile(entry.member.id)}
                          className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.025] -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-6 text-xs font-mono font-bold tabular-nums shrink-0 ${
                                rank === 1
                                  ? 'text-amber-300'
                                  : rank === 2
                                    ? 'text-neutral-200'
                                    : 'text-amber-600'
                              }`}
                            >
                              #{rank}
                            </span>
                            <AvatarMedia
                              avatarUrl={entry.member.avatarUrl}
                              avatarColor={entry.member.avatarColor}
                              avatarCrop={entry.member.avatarCrop ?? DEFAULT_CROP}
                              sizeClass="w-8 h-8 shrink-0"
                              logoClass="w-4 h-4"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-white truncate">
                                {entry.member.displayName || entry.member.username}
                                {isSelf && (
                                  <span className="ml-1.5 text-[11px] font-normal text-white/45">
                                    You
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-white/45 truncate">
                                @{entry.member.username}
                              </p>
                            </div>
                          </div>

                          <span className="text-xs font-semibold text-white/85 tabular-nums shrink-0">
                            {entry.metric}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openLeaderboardTab(
                        miniBoardMode === 'stars'
                          ? 'most-stars'
                          : miniBoardMode === 'levels'
                            ? 'top-levels'
                            : 'most-views',
                      )
                    }
                    className="self-start text-xs font-medium text-white/65 hover:text-white transition-colors cursor-pointer"
                  >
                    Full leaderboards →
                  </button>
                </section>
              </div>
            </motion.div>
          ) : section === 'games' ? (
            <motion.div
              key="hub-games"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-5xl mx-auto"
            >
              <MinigamesHubView
                user={user}
                initialGameId={pendingGameId}
                onInitialGameConsumed={() => setPendingGameId(null)}
                onUserUpdated={onUserUpdated}
                onOpenStore={() => onChangeSection('store')}
                onOpenLeaderboards={(gameId) => openLeaderboardTab('minigames', gameId)}
              />
            </motion.div>
          ) : section === 'leaderboards' ? (
            <motion.div
              key="hub-leaderboards"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-4xl mx-auto"
            >
              <TalkyLeaderboardsView
                user={user}
                allUsers={allUsers}
                profileViewsMap={profileViewsMap}
                initialTab={lbInitialTab}
                initialGameId={lbInitialGame}
                onInspectProfile={onInspectProfile}
                onPlayGame={openGame}
              />
            </motion.div>
          ) : section === 'daily' ? (
            <motion.div
              key="hub-daily"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-4xl mx-auto"
            >
              <DailyRewardsView
                user={user}
                onUserUpdated={onUserUpdated}
                onOpenStore={() => onChangeSection('store')}
              />
            </motion.div>
          ) : section === 'store' ? (
            <motion.div
              key="hub-store"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-5xl mx-auto"
            >
              <VitroMarketplaceView
                user={user}
                customAccessories={customAccessories}
                globalBadges={globalBadges}
                globalRanks={globalRanks}
                guildTag={guildTag}
                onUserUpdated={onUserUpdated}
                onOpenMyAccessories={onOpenMyAccessories}
                onOpenArtStudio={() => onChangeSection('studio')}
              />
            </motion.div>
          ) : section === 'studio' ? (
            <motion.div
              key="hub-studio"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              <ArtStudioView
                user={user}
                servers={servers}
                globalRanks={globalRanks}
                onUserUpdated={onUserUpdated}
                onExit={() => onChangeSection('menu')}
                onOpenStore={() => onChangeSection('store')}
                onOpenMyAccessories={() => {
                  onChangeSection('menu');
                  onOpenMyAccessories();
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="hub-advent"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-6xl mx-auto"
            >
              <AdventCalendarView
                user={user}
                onUserUpdated={onUserUpdated}
                onOpenStore={() => onChangeSection('store')}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
