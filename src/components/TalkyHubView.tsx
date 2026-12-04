import {
  ArrowLeft,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gamepad2,
  Gift,
  ShoppingBag,
  Trophy,
  Tv,
} from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import type { CustomAccessoryRecord } from '../lib/customAccessories';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { UserProfileViewsRecord } from '../lib/profileViews';
import { VitroMarketplaceView } from './VitroMarketplaceView';
import { AdventCalendarView } from './AdventCalendarView';
import { DailyRewardsView } from './DailyRewardsView';
import { TalkyLeaderboardsView } from './TalkyLeaderboardsView';
import { MinigamesHubView } from './MinigamesHubView';
import { PlayDation5View } from './PlayDation5View';

export type TalkyHubSection =
  | 'menu'
  | 'daily'
  | 'store'
  | 'leaderboards'
  | 'advent'
  | 'minigames'
  | 'playdation5';

interface TalkyHubViewProps {
  section: TalkyHubSection;
  onChangeSection: (next: TalkyHubSection) => void;
  user: UserProfile;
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
  onInspectProfile: (userId: string) => void;
  onOpenMobileNav: () => void;
}

export function TalkyHubView({
  section,
  onChangeSection,
  user,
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
}: TalkyHubViewProps) {
  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const myViewsCount = profileViewsMap[user.id]?.totalCount ?? 0;

  const sectionTitle =
    section === 'daily'
      ? 'Daily Rewards'
      : section === 'store'
        ? 'Store'
        : section === 'leaderboards'
          ? 'Leaderboards'
          : section === 'minigames'
            ? 'Minigames'
            : section === 'playdation5'
              ? 'PlayDation 5'
              : section === 'advent'
                ? 'Advent Calendar'
                : 'Talky Hub';

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <div className="shrink-0 pt-[env(safe-area-inset-top)] discord-glass-header">
        <div className="min-h-12 px-3 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open navigation"
              className="md:hidden w-10 h-10 -ml-1 rounded-xl flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {section !== 'menu' ? (
              <button
                type="button"
                onClick={() => onChangeSection('menu')}
                className="h-9 md:h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Talky Hub</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-white/85 shrink-0" />
                <span className="text-[15px] font-semibold text-white truncate">
                  Talky Hub
                </span>
              </div>
            )}
          </div>

          {section !== 'menu' && (
            <span className="md:hidden text-xs font-semibold text-white/75 truncate">
              {sectionTitle}
            </span>
          )}

          {/* Desktop Section Switcher */}
          {section !== 'menu' && (
            <div className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
              <button
                type="button"
                onClick={() => onChangeSection('daily')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'daily'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Daily</span>
                {dailyReady && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      section === 'daily' ? 'bg-amber-600' : 'bg-amber-400'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => onChangeSection('store')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'store'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>Store</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSection('leaderboards')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'leaderboards'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>Leaderboards</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSection('minigames')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'minigames'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>Minigames</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSection('playdation5')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'playdation5'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Tv className="w-3.5 h-3.5 shrink-0" />
                <span>PlayDation 5</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeSection('advent')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'advent'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>Advent Calendar</span>
                {readyAdventCount > 0 && (
                  <span
                    className={`ml-0.5 text-[10px] font-bold tabular-nums ${
                      section === 'advent' ? 'text-amber-700' : 'text-amber-300'
                    }`}
                  >
                    ({readyAdventCount})
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Mobile Section Switcher (wrapped grid, zero horizontal scroll) */}
        {section !== 'menu' && (
          <div className="md:hidden px-3 pb-2.5 pt-1 border-t border-white/[0.06] grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onChangeSection('daily')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'daily'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Daily</span>
              {dailyReady && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    section === 'daily' ? 'bg-amber-600' : 'bg-amber-400'
                  }`}
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('store')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'store'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>Store</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('leaderboards')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'leaderboards'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Ranks</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('minigames')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'minigames'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Games</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('playdation5')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'playdation5'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Tv className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">PD5</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('advent')}
              className={`h-9 px-2.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                section === 'advent'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Advent</span>
              {readyAdventCount > 0 && (
                <span
                  className={`text-[10px] font-bold tabular-nums shrink-0 ${
                    section === 'advent' ? 'text-amber-700' : 'text-amber-300'
                  }`}
                >
                  ({readyAdventCount})
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        {section === 'menu' ? (
          <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-8">
            <div className="space-y-2">
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Talky Hub
              </h1>
              <p className="text-sm text-white/55">
                What do you want to view? Pick a destination below.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Daily Rewards Button */}
              <button
                type="button"
                onClick={() => onChangeSection('daily')}
                className="group md:col-span-2 rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-500/[0.08] via-white/[0.03] to-emerald-500/[0.06] hover:border-amber-400/45 p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                    <CalendarCheck className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-white">Daily Rewards</h2>
                      {dailyReady && (
                        <span className="text-[11px] font-bold text-emerald-300">
                          Ready to claim
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/60 leading-relaxed">
                      Check in daily to build your 7-day streak and collect escalating Stars &amp; XP.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-xs">
                  <span className="font-semibold text-amber-200 tabular-nums">
                    {dailyStreak > 0 ? `${dailyStreak}-day streak` : 'Start Day 1'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/75 group-hover:text-white transition-colors">
                    <span>{dailyReady ? 'Claim' : 'View'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Store Button */}
              <button
                type="button"
                onClick={() => onChangeSection('store')}
                className="group rounded-2xl border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/30 p-5 text-left flex flex-col justify-between gap-6 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.08] border border-white/12 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5 text-white" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-white">Store</h2>
                    <p className="text-xs text-white/55 leading-relaxed">
                      Browse Vitro profile accessories, effects, and frames with your Stars.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-amber-200 font-semibold tabular-nums">
                    <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain" />
                    <span>{userStars.toLocaleString()} Stars</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/60 group-hover:text-white transition-colors">
                    <span>Open</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Leaderboards Button */}
              <button
                type="button"
                onClick={() => onChangeSection('leaderboards')}
                className="group rounded-2xl border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/30 p-5 text-left flex flex-col justify-between gap-6 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.08] border border-white/12 flex items-center justify-center">
                    <Trophy className="w-5 h-5 text-sky-300" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-white">Leaderboards</h2>
                    <p className="text-xs text-white/55 leading-relaxed">
                      See most profile views, who viewed your profile, and top Star holders.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span className="text-white/75 font-medium tabular-nums">
                    {myViewsCount.toLocaleString()} profile view{myViewsCount === 1 ? '' : 's'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/60 group-hover:text-white transition-colors">
                    <span>Open</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Advent Calendar Button */}
              <button
                type="button"
                onClick={() => onChangeSection('advent')}
                className="group rounded-2xl border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/30 p-5 text-left flex flex-col justify-between gap-6 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.08] border border-white/12 flex items-center justify-center">
                    <Gift className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-white">Advent Calendar</h2>
                    <p className="text-xs text-white/55 leading-relaxed">
                      Open daily December doors to unwrap Stars throughout the holiday countdown.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold tabular-nums ${
                      readyAdventCount > 0 ? 'text-amber-200' : 'text-white/60'
                    }`}
                  >
                    {readyAdventCount > 0
                      ? `${readyAdventCount} door${readyAdventCount === 1 ? '' : 's'} ready`
                      : 'Dec 1 – 25, 2026'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/60 group-hover:text-white transition-colors">
                    <span>Open</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* Minigames Button */}
              <button
                type="button"
                onClick={() => onChangeSection('minigames')}
                className="group rounded-2xl border border-white/12 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/30 p-5 text-left flex flex-col justify-between gap-6 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.08] border border-white/12 flex items-center justify-center">
                    <Gamepad2 className="w-5 h-5 text-emerald-300" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-white">Minigames</h2>
                    <p className="text-xs text-white/55 leading-relaxed">
                      Play Basketball Shootout, Geometry Dash, Pac-Man, Tetris, 2048, Breakout, Wordle, Hangman, Minesweeper, Flappy Bird, Snake, Stop the Timer &amp; Minecraft Wordle.
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-amber-200 font-semibold">
                    <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain" />
                    <span>Earn Stars &amp; XP</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/60 group-hover:text-white transition-colors">
                    <span>Play</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* PlayDation 5 Card */}
              <button
                type="button"
                onClick={() => onChangeSection('playdation5')}
                className="group md:col-span-2 rounded-2xl border border-[#4da6ff]/25 bg-gradient-to-r from-[#00439c]/25 via-[#091838]/60 to-amber-500/[0.08] hover:border-[#4da6ff]/50 p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all cursor-pointer"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#0070d1]/20 border border-[#4da6ff]/35 flex items-center justify-center shrink-0">
                    <Tv className="w-5 h-5 text-sky-300" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-base font-bold text-white">PlayDation 5</h2>
                    <p className="text-xs text-white/60 leading-relaxed">
                      Power on the PlayDation 5 console, sign in with your Talky profile, and boot into the system.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 text-xs">
                  <span className="font-medium text-sky-200 truncate max-w-[160px]">
                    {user.displayName || user.username}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/75 group-hover:text-white transition-colors">
                    <span>Power On</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            </div>
          </div>
        ) : section === 'daily' ? (
          <div className="max-w-4xl mx-auto">
            <DailyRewardsView
              user={user}
              onUserUpdated={onUserUpdated}
              onOpenStore={() => onChangeSection('store')}
            />
          </div>
        ) : section === 'store' ? (
          <div className="max-w-5xl mx-auto">
            <VitroMarketplaceView
              user={user}
              customAccessories={customAccessories}
              globalBadges={globalBadges}
              globalRanks={globalRanks}
              guildTag={guildTag}
              onUserUpdated={onUserUpdated}
              onOpenMyAccessories={onOpenMyAccessories}
            />
          </div>
        ) : section === 'leaderboards' ? (
          <div className="max-w-4xl mx-auto">
            <TalkyLeaderboardsView
              user={user}
              allUsers={allUsers}
              profileViewsMap={profileViewsMap}
              onInspectProfile={onInspectProfile}
            />
          </div>
        ) : section === 'minigames' ? (
          <div className="max-w-4xl mx-auto">
            <MinigamesHubView
              user={user}
              onUserUpdated={onUserUpdated}
              onOpenStore={() => onChangeSection('store')}
            />
          </div>
        ) : section === 'playdation5' ? (
          <div className="max-w-5xl mx-auto">
            <PlayDation5View user={user} />
          </div>
        ) : (
          <div className="max-w-6xl mx-auto">
            <AdventCalendarView
              user={user}
              onUserUpdated={onUserUpdated}
              onOpenStore={() => onChangeSection('store')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
