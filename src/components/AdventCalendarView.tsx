import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Clock,
  Gift,
  Lock,
  ShoppingBag,
  Snowflake,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ADVENT_DOORS,
  ADVENT_TOTAL_DAYS,
  claimAdventDoor,
  formatAdventCountdown,
  getDoorUnlockMs,
  getNextAdventUnlockMs,
  getUnlockedAdventMaxDay,
  playAdventChime,
  subscribeToServerTimeOffset,
  type AdventDoorSpec,
  type AdventDoorTheme,
} from '../lib/adventCalendar';
import {
  DEFAULT_STARTING_STARS,
  normalizeAdventClaims,
  type AdventDayClaim,
  type UserProfile,
} from '../lib/storage';

interface AdventCalendarViewProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore: () => void;
}

function RibbonBowSvg({
  strokeColor,
  fillColor,
  size = 'md',
}: {
  strokeColor: string;
  fillColor: string;
  size?: 'md' | 'lg';
}) {
  const cls = size === 'lg' ? 'w-14 h-10' : 'w-11 h-8';
  return (
    <svg
      viewBox="0 0 64 44"
      fill="none"
      aria-hidden="true"
      className={`${cls} drop-shadow-[0_4px_10px_rgba(0,0,0,0.55)]`}
    >
      {/* Tails */}
      <path
        d="M28 22L17 40L24 36L29 41L32 24"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M36 22L47 40L40 36L35 41L32 24"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Left Loop */}
      <path
        d="M30 20C22 7 7 7 8 18C9 26 21 25 30 21Z"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Right Loop */}
      <path
        d="M34 20C42 7 57 7 56 18C55 26 43 25 34 21Z"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Inner loop creases */}
      <path
        d="M27 19C22 14 15 15 14 18"
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M37 19C42 14 49 15 50 18"
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Center Knot */}
      <rect
        x="27"
        y="15"
        width="10"
        height="10"
        rx="4"
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="1.8"
      />
    </svg>
  );
}

interface DoorVisualPalette {
  surface: string;
  border: string;
  readyBorder: string;
  ribbonColor: string;
  ribbonBorder: string;
  bowFill: string;
  bowStroke: string;
  numeralColor: string;
  hingeColor: string;
}

const THEME_PALETTES: Record<AdventDoorTheme, DoorVisualPalette> = {
  'present-crimson': {
    surface:
      'linear-gradient(155deg, rgba(112,18,41,0.96) 0%, rgba(62,10,23,0.98) 58%, rgba(34,5,13,1) 100%)',
    border: 'border-rose-300/20',
    readyBorder: 'border-amber-300/65 shadow-[0_0_24px_rgba(245,158,11,0.22)]',
    ribbonColor:
      'linear-gradient(180deg, #f6d58e 0%, #c8963e 55%, #8f641f 100%)',
    ribbonBorder: 'rgba(255, 243, 204, 0.5)',
    bowFill: '#d9a446',
    bowStroke: '#fde6b0',
    numeralColor: 'text-amber-100',
    hingeColor: 'bg-amber-300/65',
  },
  'present-emerald': {
    surface:
      'linear-gradient(155deg, rgba(16,66,51,0.96) 0%, rgba(10,39,30,0.98) 58%, rgba(5,20,16,1) 100%)',
    border: 'border-emerald-200/20',
    readyBorder: 'border-amber-200/60 shadow-[0_0_24px_rgba(16,185,129,0.22)]',
    ribbonColor:
      'linear-gradient(180deg, #f8f1e1 0%, #dcd0b8 55%, #b5a486 100%)',
    ribbonBorder: 'rgba(255, 255, 255, 0.45)',
    bowFill: '#e6dbc4',
    bowStroke: '#fffaf0',
    numeralColor: 'text-stone-100',
    hingeColor: 'bg-stone-300/60',
  },
  'present-pearl': {
    surface:
      'linear-gradient(155deg, rgba(25,39,69,0.96) 0%, rgba(15,24,44,0.98) 58%, rgba(8,13,26,1) 100%)',
    border: 'border-sky-200/20',
    readyBorder: 'border-sky-200/65 shadow-[0_0_24px_rgba(125,211,252,0.2)]',
    ribbonColor:
      'linear-gradient(180deg, #eef4ff 0%, #b8c8df 55%, #7c8fa8 100%)',
    ribbonBorder: 'rgba(255, 255, 255, 0.5)',
    bowFill: '#cbd8ea',
    bowStroke: '#f8fbff',
    numeralColor: 'text-slate-100',
    hingeColor: 'bg-slate-300/60',
  },
  'present-gold': {
    surface:
      'linear-gradient(155deg, rgba(58,41,16,0.96) 0%, rgba(32,22,9,0.98) 58%, rgba(18,12,5,1) 100%)',
    border: 'border-amber-300/25',
    readyBorder: 'border-amber-300/75 shadow-[0_0_26px_rgba(251,191,36,0.26)]',
    ribbonColor:
      'linear-gradient(180deg, #d93855 0%, #991b33 55%, #610d1e 100%)',
    ribbonBorder: 'rgba(255, 195, 208, 0.42)',
    bowFill: '#b0223d',
    bowStroke: '#fecdd3',
    numeralColor: 'text-amber-100',
    hingeColor: 'bg-amber-300/65',
  },
  'logo-obsidian': {
    surface:
      'linear-gradient(155deg, rgba(24,26,34,0.98) 0%, rgba(12,13,18,0.99) 55%, rgba(6,7,10,1) 100%)',
    border: 'border-white/15',
    readyBorder: 'border-white/55 shadow-[0_0_24px_rgba(255,255,255,0.16)]',
    ribbonColor: '',
    ribbonBorder: '',
    bowFill: '',
    bowStroke: '',
    numeralColor: 'text-white',
    hingeColor: 'bg-zinc-400/60',
  },
  'logo-gold': {
    surface:
      'linear-gradient(155deg, rgba(42,32,14,0.96) 0%, rgba(20,15,8,0.99) 60%, rgba(10,8,5,1) 100%)',
    border: 'border-amber-300/25',
    readyBorder: 'border-amber-300/75 shadow-[0_0_26px_rgba(245,158,11,0.28)]',
    ribbonColor: '',
    ribbonBorder: '',
    bowFill: '',
    bowStroke: '',
    numeralColor: 'text-amber-200',
    hingeColor: 'bg-amber-300/70',
  },
  'logo-frost': {
    surface:
      'linear-gradient(155deg, rgba(24,33,48,0.94) 0%, rgba(12,17,26,0.98) 60%, rgba(7,10,16,1) 100%)',
    border: 'border-sky-200/22',
    readyBorder: 'border-sky-200/65 shadow-[0_0_26px_rgba(186,230,253,0.22)]',
    ribbonColor: '',
    ribbonBorder: '',
    bowFill: '',
    bowStroke: '',
    numeralColor: 'text-sky-100',
    hingeColor: 'bg-sky-200/65',
  },
  'logo-finale': {
    surface:
      'linear-gradient(135deg, rgba(84,14,32,0.96) 0%, rgba(22,17,12,0.98) 52%, rgba(44,30,11,0.98) 100%)',
    border: 'border-amber-300/30',
    readyBorder: 'border-amber-300/85 shadow-[0_0_34px_rgba(245,158,11,0.34)]',
    ribbonColor:
      'linear-gradient(180deg, #fae09c 0%, #d49f3f 55%, #96681d 100%)',
    ribbonBorder: 'rgba(255, 245, 210, 0.55)',
    bowFill: '#d9a446',
    bowStroke: '#fef3c7',
    numeralColor: 'text-amber-100',
    hingeColor: 'bg-amber-300/75',
  },
};

function SparkleBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center z-30"
    >
      {rays.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const dist = idx % 2 === 0 ? 58 : 42;
        const x = Math.cos(rad) * dist;
        const y = Math.sin(rad) * dist;
        return (
          <motion.span
            key={deg}
            initial={{ opacity: 1, scale: 0.4, x: 0, y: 0 }}
            animate={{ opacity: 0, scale: 1.2, x, y }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute rounded-full ${
              idx % 2 === 0
                ? 'w-1.5 h-1.5 bg-amber-300'
                : 'w-1 h-1 bg-white'
            }`}
          />
        );
      })}
    </div>
  );
}

function AdventDoorCard({
  door,
  status,
  claim,
  isNextUpcoming,
  nextCountdown,
  isOpening,
  justOpened,
  shaken,
  onClick,
  prefersReducedMotion,
}: {
  door: AdventDoorSpec;
  status: 'claimed' | 'ready' | 'locked';
  claim?: AdventDayClaim;
  isNextUpcoming: boolean;
  nextCountdown: string;
  isOpening: boolean;
  justOpened: boolean;
  shaken: boolean;
  onClick: () => void;
  prefersReducedMotion: boolean;
}) {
  const palette = THEME_PALETTES[door.theme];
  const isOpen = status === 'claimed';
  const isReady = status === 'ready';
  const dayStr = String(door.day).padStart(2, '0');

  return (
    <motion.button
      type="button"
      onClick={onClick}
      animate={
        shaken && !prefersReducedMotion
          ? { x: [0, -5, 5, -3, 3, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.32 }}
      aria-label={
        isOpen
          ? `December ${door.day} opened, ${claim?.stars ?? door.stars} Stars collected`
          : isReady
            ? `Open December ${door.day} for ${door.stars} Stars`
            : `December ${door.day} locked`
      }
      className={`group relative w-full h-[178px] sm:h-[188px] rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer [perspective:1100px]`}
    >
      {/* Recessed Cubby Interior (revealed when door swings open) */}
      <div
        className={`absolute inset-0 rounded-2xl overflow-hidden border transition-colors ${
          isOpen
            ? 'border-amber-300/40 bg-[#0b0d13]'
            : 'border-white/10 bg-[#08090d]'
        }`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(251, 191, 36, 0.16) 0%, rgba(245, 158, 11, 0.04) 48%, rgba(6, 7, 10, 0.96) 100%)',
          }}
        />
        <SparkleBurst active={justOpened && !prefersReducedMotion} />

        <div className="relative z-10 h-full w-full p-3.5 flex flex-col items-center justify-between text-center">
          <div className="w-full flex items-center justify-between text-[11px] font-mono tabular-nums text-white/55">
            <span>Dec {door.day}</span>
            {isOpen && (
              <span className="inline-flex items-center gap-1 text-emerald-300 font-sans font-semibold">
                <Check className="w-3 h-3" />
                <span>Claimed</span>
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <div className="relative w-12 h-12 rounded-xl bg-amber-400/10 border border-amber-300/25 flex items-center justify-center">
              <img
                src="/stars.png"
                alt="Stars reward"
                className="w-8 h-8 object-contain drop-shadow-[0_2px_10px_rgba(251,191,36,0.45)]"
              />
            </div>
            <p className="text-base font-bold text-amber-200 tabular-nums leading-tight">
              +{claim?.stars ?? door.stars}
            </p>
            <p className="text-[11px] text-white/60 line-clamp-1 max-w-full">
              {door.title}
            </p>
          </div>

          <span className="text-[10px] text-white/40">Tap for keepsake note</span>
        </div>
      </div>

      {/* 3D Hinged Door Leaf */}
      <motion.div
        initial={false}
        animate={{
          rotateY: isOpen ? -108 : 0,
          opacity: isOpen ? 0.14 : 1,
        }}
        whileHover={
          !isOpen && !prefersReducedMotion
            ? isReady
              ? { y: -3, rotateY: -9 }
              : { y: -1 }
            : undefined
        }
        transition={{
          duration: prefersReducedMotion ? 0.05 : 0.48,
          ease: [0.16, 1, 0.3, 1],
        }}
        style={{
          transformOrigin: 'left center',
          transformStyle: 'preserve-3d',
          background: palette.surface,
        }}
        className={`relative z-20 h-full w-full rounded-2xl overflow-hidden border transition-shadow ${
          isReady
            ? `${palette.readyBorder} hover:shadow-[0_14px_34px_rgba(0,0,0,0.65)]`
            : `${palette.border} ${status === 'locked' ? 'opacity-90' : ''}`
        }`}
      >
        {/* Left-edge metallic hinge pins */}
        <span
          aria-hidden="true"
          className={`absolute left-1 top-6 w-1 h-4 rounded-full ${palette.hingeColor} z-30`}
        />
        <span
          aria-hidden="true"
          className={`absolute left-1 bottom-6 w-1 h-4 rounded-full ${palette.hingeColor} z-30`}
        />

        {/* Right-edge latch clasp */}
        <span
          aria-hidden="true"
          className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full ${palette.hingeColor} opacity-65 z-30`}
        />

        {/* Present-themed silk cross ribbons & bow */}
        {door.isPresentDoor && (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-10 pointer-events-none"
              style={{
                background: palette.ribbonColor,
                borderLeft: `1px solid ${palette.ribbonBorder}`,
                borderRight: `1px solid ${palette.ribbonBorder}`,
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-[44%] -translate-y-1/2 h-5 z-10 pointer-events-none"
              style={{
                background: palette.ribbonColor,
                borderTop: `1px solid ${palette.ribbonBorder}`,
                borderBottom: `1px solid ${palette.ribbonBorder}`,
              }}
            />
            <div className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
              <RibbonBowSvg
                fillColor={palette.bowFill}
                strokeColor={palette.bowStroke}
              />
            </div>
          </>
        )}

        {/* Logo-themed embossed frame & crest medallion */}
        {door.isLogoDoor && (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-2.5 rounded-xl border border-white/[0.1] pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-65"
              style={{
                background:
                  door.theme === 'logo-gold'
                    ? 'radial-gradient(circle at 50% 45%, rgba(251,191,36,0.18), transparent 62%)'
                    : door.theme === 'logo-frost'
                      ? 'radial-gradient(circle at 50% 45%, rgba(186,230,253,0.18), transparent 62%)'
                      : 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.12), transparent 62%)',
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center border shadow-[inset_0_2px_10px_rgba(0,0,0,0.65)] ${
                  door.theme === 'logo-gold'
                    ? 'bg-black/55 border-amber-300/40'
                    : door.theme === 'logo-frost'
                      ? 'bg-slate-950/60 border-sky-200/35'
                      : 'bg-black/60 border-white/20'
                }`}
              >
                <img
                  src="/logo.png?v=6"
                  alt="Talky logo seal"
                  className={`w-11 h-11 object-contain transition-transform duration-200 ${
                    isReady ? 'group-hover:scale-105' : 'opacity-85'
                  }`}
                />
              </div>
            </div>
          </>
        )}

        {/* Specular hover sheen for ready doors */}
        {isReady && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.08] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-20"
          />
        )}

        {/* Top & Bottom Door Labels */}
        <div className="relative z-30 h-full w-full p-3 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`text-xl sm:text-2xl font-bold leading-none tracking-tight tabular-nums drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${palette.numeralColor}`}
              style={{ fontFamily: "'Cinzel', var(--font-display), serif" }}
            >
              {dayStr}
            </span>

            {status === 'locked' ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/65 border border-white/15 px-1.5 py-0.5 text-[10px] font-medium text-white/75 backdrop-blur-sm">
                <Lock className="w-2.5 h-2.5" />
                <span>Dec {door.day}</span>
              </span>
            ) : isReady ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-black/70 border border-amber-300/45 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 tabular-nums backdrop-blur-sm">
                <img src="/stars.png" alt="" className="w-3 h-3 object-contain" />
                <span>+{door.stars}</span>
              </span>
            ) : null}
          </div>

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-2 rounded-lg bg-black/65 border border-white/10 px-2.5 py-1.5 backdrop-blur-sm">
            {isReady ? (
              <>
                <span className="text-[11px] font-semibold text-white truncate">
                  {isOpening ? 'Opening...' : 'Open Door'}
                </span>
                <span className="text-[10px] font-medium text-amber-200 shrink-0">
                  Claim
                </span>
              </>
            ) : isNextUpcoming ? (
              <>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-200/90 truncate">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>Next</span>
                </span>
                <span className="text-[10px] font-mono tabular-nums text-white/80 shrink-0">
                  {nextCountdown}
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] text-white/55 truncate">
                  {door.isLogoDoor ? 'Logo Vault' : 'Gift Box'}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-white/45 shrink-0">
                  Locked
                </span>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.button>
  );
}

export function AdventCalendarView({
  user,
  onUserUpdated,
  onOpenStore,
}: AdventCalendarViewProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [openingDay, setOpeningDay] = useState<number | null>(null);
  const [justOpenedDay, setJustOpenedDay] = useState<number | null>(null);
  const [shakenDay, setShakenDay] = useState<number | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [selectedDoor, setSelectedDoor] = useState<{
    door: AdventDoorSpec;
    claim?: AdventDayClaim;
    justClaimed: boolean;
  } | null>(null);

  useEffect(() => {
    const unsub = subscribeToServerTimeOffset((offset) => {
      setServerOffsetMs(offset);
    });
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  const serverNowMs = nowMs + serverOffsetMs;
  const unlockedMaxDay = useMemo(
    () => getUnlockedAdventMaxDay(serverNowMs),
    [serverNowMs],
  );
  const nextUnlockMs = useMemo(
    () => getNextAdventUnlockMs(serverNowMs, unlockedMaxDay),
    [serverNowMs, unlockedMaxDay],
  );
  const nextCountdown = useMemo(
    () => (nextUnlockMs !== null ? formatAdventCountdown(nextUnlockMs) : ''),
    [nextUnlockMs],
  );

  const claimsMap = useMemo(
    () => normalizeAdventClaims(user.advent2026Claims),
    [user.advent2026Claims],
  );

  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  const claimedCount = Object.keys(claimsMap).length;
  const readyCount = useMemo(
    () =>
      ADVENT_DOORS.filter(
        (d) => d.day <= unlockedMaxDay && !claimsMap[String(d.day)],
      ).length,
    [unlockedMaxDay, claimsMap],
  );
  const totalAdventStarsEarned = useMemo(
    () =>
      Object.values(claimsMap).reduce(
        (sum, c) => sum + (typeof c.stars === 'number' ? c.stars : 0),
        0,
      ),
    [claimsMap],
  );

  async function handleDoorClick(door: AdventDoorSpec) {
    const existingClaim = claimsMap[String(door.day)];
    if (existingClaim) {
      setSelectedDoor({ door, claim: existingClaim, justClaimed: false });
      return;
    }

    if (door.day > unlockedMaxDay) {
      setShakenDay(door.day);
      window.setTimeout(() => {
        setShakenDay((prev) => (prev === door.day ? null : prev));
      }, 360);
      const remaining = Math.max(0, getDoorUnlockMs(door.day) - serverNowMs);
      setStatusNotice(
        `Day ${door.day} unlocks on December ${door.day}, 2026 (${formatAdventCountdown(remaining)} left). Check back each day to open the next door.`,
      );
      return;
    }

    if (openingDay !== null) return;
    setOpeningDay(door.day);
    setStatusNotice(null);

    const res = await claimAdventDoor(user, door.day, serverNowMs);
    setOpeningDay(null);

    if (!res.ok) {
      if (res.locked) {
        setShakenDay(door.day);
        window.setTimeout(() => {
          setShakenDay((prev) => (prev === door.day ? null : prev));
        }, 360);
      }
      setStatusNotice(res.error || 'Could not open this door right now.');
      return;
    }

    if (res.user) {
      onUserUpdated(res.user);
    }

    if (!res.alreadyClaimed) {
      if (soundEnabled) {
        playAdventChime(door.day === 25);
      }
      setJustOpenedDay(door.day);
      window.setTimeout(() => {
        setJustOpenedDay((prev) => (prev === door.day ? null : prev));
      }, 950);
    }

    const awarded = res.starsAwarded ?? door.stars;
    setSelectedDoor({
      door,
      claim: { day: door.day, stars: awarded, claimedAt: Date.now() },
      justClaimed: !res.alreadyClaimed,
    });
  }

  const regularDoors = ADVENT_DOORS.slice(0, 24);
  const finaleDoor = ADVENT_DOORS[24];
  const finaleClaim = claimsMap[String(finaleDoor.day)];
  const finaleStatus: 'claimed' | 'ready' | 'locked' = finaleClaim
    ? 'claimed'
    : finaleDoor.day <= unlockedMaxDay
      ? 'ready'
      : 'locked';

  return (
    <div className="space-y-6 pb-8">
      {/* Luxury Dark Winter Atelier Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-white/12 bg-[#090b11] p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 12% 15%, rgba(190, 18, 60, 0.18) 0%, transparent 45%), radial-gradient(circle at 86% 18%, rgba(245, 158, 11, 0.16) 0%, transparent 46%), radial-gradient(circle at 50% 100%, rgba(148, 163, 184, 0.08) 0%, transparent 55%)',
          }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-black/55 border border-amber-300/25 flex items-center justify-center shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
              <img
                src="/logo.png?v=6"
                alt="Talky Winter Crest"
                className="w-10 h-10 sm:w-11 sm:h-11 object-contain"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <h1
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance"
                style={{ fontFamily: "'Cinzel', var(--font-display), serif" }}
              >
                Talky Winter Advent
              </h1>
              <p className="text-xs sm:text-sm text-white/60">
                December 1 – 25, 2026 ·{' '}
                <span className="tabular-nums text-white/85 font-medium">
                  {claimedCount} / {ADVENT_TOTAL_DAYS} opened
                </span>{' '}
                ·{' '}
                <span className="tabular-nums text-amber-200 font-medium">
                  {totalAdventStarsEarned.toLocaleString()} Stars collected
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="h-10 px-3.5 rounded-xl bg-black/55 border border-amber-300/30 flex items-center gap-2 text-sm font-semibold text-amber-200 tabular-nums whitespace-nowrap shrink-0">
              <img
                src="/stars.png"
                alt="Stars"
                className="w-4 h-4 object-contain shrink-0"
              />
              <span>{userStars.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Mute door chime' : 'Enable door chime'}
              aria-label={soundEnabled ? 'Mute door chime' : 'Enable door chime'}
              className="h-10 w-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-white/45" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenStore}
              className="h-10 px-4 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Visit Store</span>
            </button>
          </div>
        </div>

        {/* Daily Progress & Next Unlock Strip */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-white/75 font-medium">
                {readyCount > 0 ? (
                  <span className="text-amber-200 font-semibold tabular-nums">
                    {readyCount} {readyCount === 1 ? 'door is' : 'doors are'} ready to open today
                  </span>
                ) : unlockedMaxDay >= ADVENT_TOTAL_DAYS ? (
                  'Every December door is unlocked'
                ) : (
                  `Opened all unlocked doors through Dec ${unlockedMaxDay}`
                )}
              </span>
              <span className="text-white/45 font-mono tabular-nums shrink-0">
                Day {unlockedMaxDay} / {ADVENT_TOTAL_DAYS}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(4, Math.round((claimedCount / ADVENT_TOTAL_DAYS) * 100))}%`,
                  background:
                    'linear-gradient(90deg, #e11d48 0%, #f59e0b 55%, #fde68a 100%)',
                }}
              />
            </div>
          </div>

          <div className="sm:pl-6 flex items-center gap-2 text-xs text-white/70 shrink-0 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            {nextUnlockMs !== null ? (
              <span>
                Day {unlockedMaxDay + 1} unlocks in{' '}
                <strong className="font-mono tabular-nums text-white">
                  {nextCountdown}
                </strong>
              </span>
            ) : (
              <span className="text-amber-200 font-medium">
                All 25 days unlocked
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Locked / Info Feedback Banner */}
      <AnimatePresence>
        {statusNotice && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="rounded-xl border border-amber-300/25 bg-amber-500/10 px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-100"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{statusNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-xs text-amber-200/80 hover:text-white shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Doors 1 - 24 (Balanced 2/3/4/6-Column Grid) */}
      <section aria-label="Advent Calendar Doors 1 to 24">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
          {regularDoors.map((door) => {
            const claim = claimsMap[String(door.day)];
            const status: 'claimed' | 'ready' | 'locked' = claim
              ? 'claimed'
              : door.day <= unlockedMaxDay
                ? 'ready'
                : 'locked';

            return (
              <AdventDoorCard
                key={door.day}
                door={door}
                status={status}
                claim={claim}
                isNextUpcoming={status === 'locked' && door.day === unlockedMaxDay + 1}
                nextCountdown={nextCountdown}
                isOpening={openingDay === door.day}
                justOpened={justOpenedDay === door.day}
                shaken={shakenDay === door.day}
                onClick={() => handleDoorClick(door)}
                prefersReducedMotion={prefersReducedMotion}
              />
            );
          })}
        </div>
      </section>

      {/* Day 25 Grand Finale Vault Door */}
      <section aria-label="December 25 Grand Finale Door">
        <motion.button
          type="button"
          onClick={() => handleDoorClick(finaleDoor)}
          animate={
            shakenDay === 25 && !prefersReducedMotion
              ? { x: [0, -6, 6, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.32 }}
          className="group relative w-full min-h-[168px] rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer [perspective:1200px]"
        >
          {/* Recessed Finale Interior */}
          <div className="relative min-h-[168px] w-full rounded-2xl overflow-hidden border border-amber-300/35 bg-[#0c0a09] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.2) 0%, rgba(190, 18, 60, 0.1) 50%, rgba(8, 8, 10, 0.96) 100%)',
              }}
            />
            <SparkleBurst active={justOpenedDay === 25 && !prefersReducedMotion} />

            <div className="relative z-10 flex items-center gap-4 min-w-0">
              <div className="w-16 h-16 rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center shrink-0">
                <img
                  src="/stars.png"
                  alt="Grand Finale Stars"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-mono text-amber-200/80">December 25 · Grand Finale</p>
                <p className="text-lg sm:text-xl font-bold text-white truncate">
                  {finaleDoor.title}
                </p>
                <p className="text-xs text-white/60 mt-0.5">{finaleDoor.note}</p>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-3 shrink-0">
              <span className="text-2xl font-bold text-amber-200 tabular-nums">
                +1,000 Stars
              </span>
              {finaleStatus === 'claimed' && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                  <Check className="w-4 h-4" />
                  <span>Claimed</span>
                </span>
              )}
            </div>
          </div>

          {/* Finale Hinged Door Front */}
          <motion.div
            initial={false}
            animate={{
              rotateY: finaleStatus === 'claimed' ? -105 : 0,
              opacity: finaleStatus === 'claimed' ? 0.08 : 1,
            }}
            transition={{
              duration: prefersReducedMotion ? 0.05 : 0.55,
              ease: [0.16, 1, 0.3, 1],
            }}
            style={{
              transformOrigin: 'left center',
              transformStyle: 'preserve-3d',
              background: THEME_PALETTES['logo-finale'].surface,
            }}
            className={`absolute inset-0 z-20 rounded-2xl overflow-hidden border p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-5 ${
              finaleStatus === 'ready'
                ? THEME_PALETTES['logo-finale'].readyBorder
                : THEME_PALETTES['logo-finale'].border
            } ${finaleStatus === 'claimed' ? 'pointer-events-none' : ''}`}
          >
            {/* Gold satin cross-ribbon */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-6 opacity-85"
              style={{
                background: THEME_PALETTES['logo-finale'].ribbonColor,
                borderTop: `1px solid ${THEME_PALETTES['logo-finale'].ribbonBorder}`,
                borderBottom: `1px solid ${THEME_PALETTES['logo-finale'].ribbonBorder}`,
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-6 opacity-85 hidden sm:block"
              style={{
                background: THEME_PALETTES['logo-finale'].ribbonColor,
                borderLeft: `1px solid ${THEME_PALETTES['logo-finale'].ribbonBorder}`,
                borderRight: `1px solid ${THEME_PALETTES['logo-finale'].ribbonBorder}`,
              }}
            />

            <div className="relative z-10 flex items-center gap-4 rounded-xl bg-black/70 border border-amber-300/30 px-4 py-3 backdrop-blur-md">
              <div className="w-12 h-12 rounded-xl bg-black/60 border border-amber-300/35 flex items-center justify-center shrink-0">
                <img
                  src="/logo.png?v=6"
                  alt="Talky Grand Finale Crest"
                  className="w-9 h-9 object-contain"
                />
              </div>
              <div>
                <p
                  className="text-xl sm:text-2xl font-bold text-amber-100 leading-tight"
                  style={{ fontFamily: "'Cinzel', var(--font-display), serif" }}
                >
                  25 · Christmas Finale
                </p>
                <p className="text-xs text-amber-100/75 mt-0.5">
                  Grand Talky Vault &amp; Gift Seal
                </p>
              </div>
            </div>

            <div className="hidden sm:flex relative z-20 pointer-events-none">
              <RibbonBowSvg
                fillColor={THEME_PALETTES['logo-finale'].bowFill}
                strokeColor={THEME_PALETTES['logo-finale'].bowStroke}
                size="lg"
              />
            </div>

            <div className="relative z-10 flex items-center gap-3 rounded-xl bg-black/75 border border-amber-300/30 px-4 py-2.5 backdrop-blur-md">
              <img src="/stars.png" alt="" className="w-5 h-5 object-contain" />
              <span className="text-sm font-bold text-amber-200 tabular-nums">
                +1,000 Stars
              </span>
              {finaleStatus === 'locked' && (
                <span className="inline-flex items-center gap-1 text-xs text-white/65 border-l border-white/15 pl-2.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Dec 25</span>
                </span>
              )}
            </div>
          </motion.div>
        </motion.button>
      </section>

      {/* Keepsake / Reward Spotlight Modal */}
      <AnimatePresence>
        {selectedDoor && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setSelectedDoor(null)}
            className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-2xl border border-amber-300/30 bg-[#0b0d14] p-6 text-center shadow-2xl overflow-hidden space-y-5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 18%, rgba(251, 191, 36, 0.22) 0%, rgba(190, 18, 60, 0.08) 45%, transparent 72%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="relative w-20 h-20 rounded-2xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center shadow-[0_0_30px_rgba(251,191,36,0.25)]">
                  <img
                    src={selectedDoor.door.isLogoDoor ? '/logo.png?v=6' : '/stars.png'}
                    alt={selectedDoor.door.title}
                    className="w-12 h-12 object-contain"
                  />
                  {selectedDoor.door.isLogoDoor && (
                    <img
                      src="/stars.png"
                      alt=""
                      className="w-6 h-6 object-contain absolute -bottom-1.5 -right-1.5 drop-shadow"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-mono text-amber-200/85">
                    December {selectedDoor.door.day}, 2026
                    {selectedDoor.justClaimed ? ' · Newly Unlocked' : ' · Keepsake'}
                  </p>
                  <h2
                    className="text-xl font-bold text-white"
                    style={{ fontFamily: "'Cinzel', var(--font-display), serif" }}
                  >
                    {selectedDoor.door.title}
                  </h2>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl bg-amber-400/15 border border-amber-300/30 px-4 py-2 text-lg font-bold text-amber-200 tabular-nums">
                  <img src="/stars.png" alt="Stars" className="w-5 h-5 object-contain" />
                  <span>
                    +{selectedDoor.claim?.stars ?? selectedDoor.door.stars} Stars
                  </span>
                </div>

                <p className="text-sm text-white/70 max-w-xs">
                  {selectedDoor.door.note}
                </p>

                <p className="text-xs text-white/45 flex items-center gap-1.5">
                  {selectedDoor.door.isPresentDoor ? (
                    <Gift className="w-3.5 h-3.5 text-rose-300" />
                  ) : (
                    <Snowflake className="w-3.5 h-3.5 text-sky-200" />
                  )}
                  <span>
                    Your balance is now{' '}
                    <strong className="text-white tabular-nums">
                      {userStars.toLocaleString()} Stars
                    </strong>
                  </span>
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedDoor(null)}
                  className="h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-white cursor-pointer"
                >
                  Keep Opening
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDoor(null);
                    onOpenStore();
                  }}
                  className="h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Spend in Store</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
