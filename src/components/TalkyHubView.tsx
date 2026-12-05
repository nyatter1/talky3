import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Brush,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gamepad2,
  Gift,
  ShoppingBag,
  Trophy,
} from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import type { CustomAccessoryRecord } from '../lib/customAccessoryRegistry';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { ServerProfile } from '../lib/servers';
import type { UserProfileViewsRecord } from '../lib/profileViews';
import { VitroMarketplaceView } from './VitroMarketplaceView';
import { AdventCalendarView } from './AdventCalendarView';
import { DailyRewardsView } from './DailyRewardsView';
import { TalkyLeaderboardsView } from './TalkyLeaderboardsView';
import { ArtStudioView } from './ArtStudioView';
import {
  DBoxEmblem,
  PlayDation5View,
  PlayDationEmblem,
} from './PlayDation5View';

export type TalkyHubSection =
  | 'menu'
  | 'daily'
  | 'store'
  | 'studio'
  | 'leaderboards'
  | 'advent'
  | 'playdation5'
  | 'dbox';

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
}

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
  onOpenCheatMenu,
  onInspectProfile,
  onOpenMobileNav,
}: TalkyHubViewProps) {
  const [cycleIndex, setCycleIndex] = useState(0);
  const [pd5LaunchNonce, setPd5LaunchNonce] = useState(0);
  const [pd5InitialFullscreen, setPd5InitialFullscreen] = useState(false);

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const myViewsCount = profileViewsMap[user.id]?.totalCount ?? 0;

  const destinations = [
    {
      id: 'daily' as const,
      title: 'Daily Rewards',
      kicker: dailyReady ? 'Ready to claim' : '7-day check-in streak',
      description:
        'Check in daily to build your streak and collect escalating Stars and XP.',
      meta: dailyStreak > 0 ? `${dailyStreak}-day streak` : 'Start Day 1',
      cta: dailyReady ? 'Claim Daily Reward' : 'View Daily Rewards',
      accentBg:
        'from-amber-500/[0.14] via-white/[0.03] to-emerald-500/[0.08] border-amber-400/35',
      icon: CalendarCheck,
      iconColor: 'text-amber-300',
    },
    {
      id: 'store' as const,
      title: 'Vitro Store',
      kicker: 'Profile Cosmetics',
      description:
        'Browse Vitro profile accessories, animated effects, nameplates, and frames using your Stars.',
      meta: `${userStars.toLocaleString()} Stars available`,
      cta: 'Open Store',
      accentBg:
        'from-white/[0.08] via-white/[0.03] to-sky-500/[0.08] border-white/25',
      icon: ShoppingBag,
      iconColor: 'text-white',
    },
    {
      id: 'studio' as const,
      title: 'Art Studio',
      kicker: 'Draw, Animate & Publish',
      description:
        'Create animated profile effects, avatar halos, frames, nameplates, pixel pets, avatars, banners, and emojis.',
      meta: 'Layers · GIF · FX Lab',
      cta: 'Open Art Studio',
      accentBg:
        'from-cyan-500/[0.15] via-white/[0.03] to-indigo-500/[0.1] border-cyan-400/35',
      icon: Brush,
      iconColor: 'text-cyan-300',
    },
    {
      id: 'leaderboards' as const,
      title: 'Leaderboards',
      kicker: 'Community & Arcade Ranks',
      description:
        'See most profile views, who viewed your profile, top Star holders, and game high scores.',
      meta: `${myViewsCount.toLocaleString()} profile view${myViewsCount === 1 ? '' : 's'}`,
      cta: 'View Leaderboards',
      accentBg:
        'from-sky-500/[0.14] via-white/[0.03] to-indigo-500/[0.08] border-sky-400/30',
      icon: Trophy,
      iconColor: 'text-sky-300',
    },
    {
      id: 'advent' as const,
      title: 'Advent Calendar',
      kicker: 'Holiday Countdown',
      description:
        'Open daily December doors to unwrap bonus Stars throughout the holiday countdown.',
      meta:
        readyAdventCount > 0
          ? `${readyAdventCount} door${readyAdventCount === 1 ? '' : 's'} ready`
          : 'Dec 1 – 25, 2026',
      cta: 'Open Calendar',
      accentBg:
        'from-rose-500/[0.12] via-white/[0.03] to-amber-500/[0.08] border-amber-400/30',
      icon: Gift,
      iconColor: 'text-amber-300',
    },
    {
      id: 'playdation5' as const,
      title: 'PlayDation 5',
      kicker: 'Console & All 14 Games',
      description:
        'Click the PlayDation 5 logo to boot full screen, sign in with your profile, and play all 14 games.',
      meta: '14 Games Ready',
      cta: 'Boot PlayDation 5',
      accentBg:
        'from-[#00439c]/35 via-[#071430]/90 to-[#02050f] border-[#4da6ff]/45',
      icon: Gamepad2,
      iconColor: 'text-sky-300',
    },
    {
      id: 'dbox' as const,
      title: 'DBox',
      kicker: 'Xbox One Theme · All 14 Games',
      description:
        'Click the DBox logo to boot full screen in the Xbox One dashboard theme and play all 14 games.',
      meta: '14 Games Ready',
      cta: 'Boot DBox',
      accentBg:
        'from-[#107C10]/35 via-[#091a09]/90 to-[#030803] border-[#5dc21e]/50',
      icon: Gamepad2,
      iconColor: 'text-[#5dc21e]',
    },
  ];

  const activeDest = destinations[cycleIndex] ?? destinations[0];

  const launchConsole = useCallback(
    (consoleId: 'playdation5' | 'dbox', fullscreen: boolean) => {
      if (fullscreen && typeof document !== 'undefined') {
        try {
          if (!document.fullscreenElement) {
            void document.documentElement.requestFullscreen?.().catch(() => {});
          }
        } catch {
          // Overlay fullscreen inside console view still engages cleanly
        }
      }
      setPd5InitialFullscreen(fullscreen);
      setPd5LaunchNonce((n) => n + 1);
      onChangeSection(consoleId);
    },
    [onChangeSection],
  );

  const openDestination = useCallback(
    (destId: (typeof destinations)[number]['id']) => {
      if (destId === 'playdation5' || destId === 'dbox') {
        launchConsole(destId, true);
      } else {
        onChangeSection(destId);
      }
    },
    [launchConsole, onChangeSection],
  );

  // Keyboard arrow cycling on Talky Hub main menu
  useEffect(() => {
    if (section !== 'menu') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        setCycleIndex((i) => (i + 1) % destinations.length);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setCycleIndex((i) => (i - 1 + destinations.length) % destinations.length);
      } else if (e.code === 'Enter') {
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        openDestination(activeDest.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDest.id, destinations.length, openDestination, section]);

  const sectionTitle =
    section === 'daily'
      ? 'Daily Rewards'
      : section === 'store'
        ? 'Store'
        : section === 'studio'
          ? 'Art Studio'
          : section === 'leaderboards'
            ? 'Leaderboards'
            : section === 'playdation5'
              ? 'PlayDation 5'
              : section === 'dbox'
                ? 'DBox'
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

          {section !== 'menu' ? (
            <span className="md:hidden text-xs font-semibold text-white/75 truncate">
              {sectionTitle}
            </span>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => launchConsole('playdation5', true)}
                className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#0070d1]/25 hover:bg-[#0070d1]/40 border border-[#4da6ff]/40 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-sky-300" />
                <span>PlayDation 5</span>
              </button>
              <button
                type="button"
                onClick={() => launchConsole('dbox', true)}
                className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#107C10]/30 hover:bg-[#107C10]/50 border border-[#5dc21e]/50 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <DBoxEmblem className="w-3.5 h-3.5" variant="orb" />
                <span>DBox</span>
              </button>
            </div>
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
                onClick={() => onChangeSection('studio')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'studio'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Brush className="w-3.5 h-3.5 shrink-0" />
                <span>Studio</span>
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
                onClick={() => onChangeSection('advent')}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'advent'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Gift className="w-3.5 h-3.5 shrink-0" />
                <span>Advent</span>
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

              <button
                type="button"
                onClick={() => launchConsole('playdation5', false)}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'playdation5'
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span>PlayDation 5</span>
              </button>

              <button
                type="button"
                onClick={() => launchConsole('dbox', false)}
                className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === 'dbox'
                    ? 'bg-[#107C10] text-white font-semibold'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <DBoxEmblem className="w-3.5 h-3.5 shrink-0" variant="orb" />
                <span>DBox</span>
              </button>
            </div>
          )}
        </div>

        {/* Mobile Section Switcher */}
        {section !== 'menu' && (
          <div className="md:hidden px-3 pb-2.5 pt-1 border-t border-white/[0.06] grid grid-cols-3 sm:grid-cols-6 gap-1">
            <button
              type="button"
              onClick={() => onChangeSection('daily')}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'daily'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Daily</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('store')}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'store'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Store</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('studio')}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'studio'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Brush className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Studio</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSection('leaderboards')}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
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
              onClick={() => onChangeSection('advent')}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'advent'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Advent</span>
            </button>

            <button
              type="button"
              onClick={() => launchConsole('playdation5', false)}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'playdation5'
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">PD5</span>
            </button>

            <button
              type="button"
              onClick={() => launchConsole('dbox', false)}
              className={`h-9 px-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                section === 'dbox'
                  ? 'bg-[#107C10] text-white font-semibold'
                  : 'bg-white/[0.04] border border-white/[0.07] text-white/70 hover:text-white'
              }`}
            >
              <DBoxEmblem className="w-3.5 h-3.5 shrink-0" variant="orb" />
              <span className="truncate">DBox</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div
        className={`flex-1 min-h-0 ${
          section === 'studio'
            ? 'overflow-y-auto lg:overflow-hidden p-2 sm:p-3'
            : 'overflow-y-auto p-4 sm:p-6'
        }`}
      >
        {section === 'menu' ? (
          <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <h1
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Talky Hub
                </h1>
                <p className="text-sm text-white/55">
                  Cycle through what you want to do, or boot into PlayDation 5 or DBox.
                </p>
              </div>
              <span className="text-xs font-medium text-white/45 tabular-nums shrink-0">
                {cycleIndex + 1} / {destinations.length} · Use ← → keys
              </span>
            </div>

            {/* Interactive Destination Cycler */}
            <div className="relative flex items-center gap-2 sm:gap-4">
              <button
                type="button"
                aria-label="Previous destination"
                onClick={() =>
                  setCycleIndex(
                    (i) => (i - 1 + destinations.length) % destinations.length,
                  )
                }
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white/80 hover:text-white shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {activeDest.id === 'playdation5' ? (
                /* PlayDation 5 Spotlight Logo Card -> Click to Boot Full Screen */
                <button
                  type="button"
                  onClick={() => launchConsole('playdation5', true)}
                  className="group relative flex-1 min-h-[290px] sm:min-h-[340px] rounded-3xl border border-[#4da6ff]/45 bg-gradient-to-br from-[#07183c] via-[#03091a] to-black hover:border-white/80 p-6 sm:p-10 text-center flex flex-col items-center justify-center gap-5 overflow-hidden shadow-[0_20px_60px_rgba(0,40,120,0.4)] transition-all duration-300 cursor-pointer"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 right-0 w-72 h-72 rounded-full bg-amber-300/10 blur-3xl group-hover:bg-amber-300/18 transition-colors"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 left-0 w-72 h-72 rounded-full bg-[#0070d1]/25 blur-3xl"
                  />

                  <div className="relative flex flex-col items-center gap-3">
                    <PlayDationEmblem className="w-24 h-18 sm:w-32 sm:h-24 text-white drop-shadow-[0_0_28px_rgba(255,255,255,0.4)] group-hover:scale-105 transition-transform duration-300" />
                    <div className="text-2xl sm:text-4xl font-light tracking-[0.22em] text-white uppercase">
                      PlayDation 5
                    </div>
                    <div className="h-[1px] w-44 bg-gradient-to-r from-transparent via-amber-200/75 to-transparent" />
                  </div>

                  <p className="text-xs sm:text-sm text-white/70 max-w-md leading-relaxed">
                    Click to power on full screen and play all 14 games inside the PlayStation layout.
                  </p>

                  <span className="h-10 px-6 rounded-full bg-white text-black text-xs sm:text-sm font-semibold inline-flex items-center gap-2 group-hover:scale-105 transition-transform shadow-lg">
                    <span>Click Logo to Boot Full Screen</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
              ) : activeDest.id === 'dbox' ? (
                /* DBox (Xbox One Theme) Spotlight Logo Card -> Click to Boot Full Screen */
                <button
                  type="button"
                  onClick={() => launchConsole('dbox', true)}
                  className="group relative flex-1 min-h-[290px] sm:min-h-[340px] rounded-2xl border border-[#5dc21e]/55 bg-gradient-to-br from-[#0e360e] via-[#091409] to-black hover:border-[#8de855] p-6 sm:p-10 text-center flex flex-col items-center justify-center gap-5 overflow-hidden shadow-[0_20px_60px_rgba(16,124,16,0.38)] transition-all duration-300 cursor-pointer"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 right-0 w-72 h-72 rounded-full bg-[#5dc21e]/20 blur-3xl group-hover:bg-[#5dc21e]/30 transition-colors"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 left-0 w-72 h-72 rounded-full bg-[#107C10]/30 blur-3xl"
                  />

                  <div className="relative flex flex-col items-center gap-3">
                    <DBoxEmblem
                      className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_0_28px_rgba(93,194,30,0.55)] group-hover:scale-105 transition-transform duration-300"
                      variant="orb"
                    />
                    <div className="text-2xl sm:text-4xl font-semibold tracking-[0.26em] text-white uppercase">
                      DBox
                    </div>
                    <div className="text-[11px] font-medium tracking-[0.26em] text-[#8de855]/85 uppercase">
                      Xbox One Experience
                    </div>
                    <div className="h-[2px] w-44 bg-gradient-to-r from-transparent via-[#5dc21e] to-transparent" />
                  </div>

                  <p className="text-xs sm:text-sm text-white/75 max-w-md leading-relaxed">
                    Click to power on full screen and play all 14 games inside the Xbox One dashboard theme.
                  </p>

                  <span className="h-10 px-6 rounded-md bg-[#107C10] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 group-hover:scale-105 group-hover:bg-[#149614] transition-all shadow-lg">
                    <span>Click Logo to Boot Full Screen</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
              ) : (
                /* Standard Talky Hub Spotlight Card */
                <button
                  type="button"
                  onClick={() => openDestination(activeDest.id)}
                  className={`group flex-1 min-h-[290px] sm:min-h-[340px] rounded-3xl border bg-gradient-to-br ${activeDest.accentBg} hover:border-white/45 p-6 sm:p-10 text-left flex flex-col justify-between gap-6 transition-all duration-300 cursor-pointer`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-13 h-13 rounded-2xl bg-white/[0.08] border border-white/15 flex items-center justify-center shrink-0">
                      <activeDest.icon
                        className={`w-6 h-6 ${activeDest.iconColor}`}
                      />
                    </div>
                    <span className="text-xs font-medium text-white/65 tabular-nums">
                      {activeDest.meta}
                    </span>
                  </div>

                  <div className="space-y-2 max-w-lg">
                    <div className="text-xs font-medium text-white/55">
                      {activeDest.kicker}
                    </div>
                    <h2
                      className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {activeDest.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-white/65 leading-relaxed">
                      {activeDest.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-2">
                    <span className="h-9 px-5 rounded-full bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 group-hover:bg-white/90 transition-colors">
                      <span>{activeDest.cta}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-xs text-white/50 hidden sm:inline">
                      Keep cycling for PlayDation 5 &amp; DBox
                    </span>
                  </div>
                </button>
              )}

              <button
                type="button"
                aria-label="Next destination"
                onClick={() =>
                  setCycleIndex((i) => (i + 1) % destinations.length)
                }
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white/80 hover:text-white shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Segmented Quick-Jump & Cycle Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {destinations.map((dest, idx) => {
                const isSelected = idx === cycleIndex;
                const Icon = dest.icon;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      if (idx === cycleIndex) {
                        openDestination(dest.id);
                      } else {
                        setCycleIndex(idx);
                      }
                    }}
                    className={`rounded-xl border px-3 py-2.5 text-left flex items-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? dest.id === 'playdation5'
                          ? 'border-[#4da6ff]/70 bg-[#0070d1]/20 text-white'
                          : dest.id === 'dbox'
                            ? 'border-[#5dc21e]/80 bg-[#107C10]/30 text-white'
                            : 'border-white/50 bg-white/[0.11] text-white'
                        : 'border-white/10 bg-white/[0.03] text-white/65 hover:text-white hover:bg-white/[0.07]'
                    }`}
                  >
                    {dest.id === 'dbox' ? (
                      <DBoxEmblem className="w-4 h-4 shrink-0" variant="orb" />
                    ) : (
                      <Icon className={`w-4 h-4 shrink-0 ${dest.iconColor}`} />
                    )}
                    <span className="text-xs font-medium truncate">
                      {dest.title}
                    </span>
                  </button>
                );
              })}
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
              onOpenArtStudio={() => onChangeSection('studio')}
            />
          </div>
        ) : section === 'studio' ? (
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
        ) : section === 'leaderboards' ? (
          <div className="max-w-4xl mx-auto">
            <TalkyLeaderboardsView
              user={user}
              allUsers={allUsers}
              profileViewsMap={profileViewsMap}
              onInspectProfile={onInspectProfile}
            />
          </div>
        ) : section === 'playdation5' || section === 'dbox' ? (
          <div className="max-w-5xl mx-auto">
            <PlayDation5View
              key={section}
              consoleTheme={section === 'dbox' ? 'dbox' : 'ps5'}
              user={user}
              onUserUpdated={onUserUpdated}
              onOpenStore={() => onChangeSection('store')}
              onOpenCheatMenu={onOpenCheatMenu}
              initialFullscreen={pd5InitialFullscreen}
              launchNonce={pd5LaunchNonce}
              onExitConsole={() => onChangeSection('menu')}
            />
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
