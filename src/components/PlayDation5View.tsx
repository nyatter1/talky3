import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Play,
  Power,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  EMPTY_MINIGAME_STATS,
  FLAPPY_REVIVE_COST_STARS,
  MINIGAME_DISPLAY_NAMES,
  payFlappyBirdRevive,
  recordMinigameRun,
  subscribeToUserMinigameStats,
  type MinigameId,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
  type UserMinigameStats,
} from '../lib/minigames';
import { updateOwnPresenceActivity } from '../lib/servers';
import {
  PLAYDATION_GAMES,
  getPlayDationGameStatLabel,
  type PlayDationGameSpec,
} from '../data/playdationGames';
import { AvatarMedia } from './ProfileMedia';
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

type Ps5Phase =
  | 'BOOT_LOGO'
  | 'PROFILE_SELECT'
  | 'LOADING'
  | 'HOME'
  | 'GAME_BOOTING'
  | 'PLAYING_GAME';

export type ConsoleTheme = 'ps5' | 'dbox';

export const XBOX_ONLINE_ASSETS = {
  orbSvg: 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons@latest/svg/xbox.svg',
  emblemWhite: 'https://api.iconify.design/mdi/microsoft-xbox.svg?color=%23ffffff',
  emblemGreen: 'https://api.iconify.design/mdi/microsoft-xbox.svg?color=%235dc21e',
  controllerWhite: 'https://api.iconify.design/mdi/microsoft-xbox-controller.svg?color=%23ffffff',
  batteryWhite: 'https://api.iconify.design/mdi/microsoft-xbox-controller-battery-full.svg?color=%23ffffff',
  menuWhite: 'https://api.iconify.design/mdi/microsoft-xbox-controller-menu.svg?color=%23ffffff',
} as const;

interface PlayDation5ViewProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore?: () => void;
  onOpenCheatMenu?: () => void;
  initialFullscreen?: boolean;
  launchNonce?: number;
  onExitConsole?: () => void;
  consoleTheme?: ConsoleTheme;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  hue: 'gold' | 'blue' | 'white';
}

export function PlayStationGlyph({
  kind,
  className = 'w-4 h-4',
}: {
  kind: 'triangle' | 'circle' | 'cross' | 'square';
  className?: string;
}) {
  if (kind === 'triangle') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 4.2L20.4 18.8H3.6L12 4.2Z"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'circle') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="7.4" stroke="currentColor" strokeWidth="2.1" />
      </svg>
    );
  }
  if (kind === 'cross') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M6.2 6.2L17.8 17.8M17.8 6.2L6.2 17.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="5.2"
        y="5.2"
        width="13.6"
        height="13.6"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="2.1"
      />
    </svg>
  );
}

export function PlayDationEmblem({
  className = 'w-20 h-16',
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
      <path
        d="M54 12V86L68 91V24C68 20.5 70.3 18.6 73.2 19.6C76.7 20.8 78.2 24.4 78.2 29.8V50.5C89.8 56 98 49.5 98 35.8C98 21 89.2 13 73.6 8.2C64.5 5.4 54 6.2 54 12Z"
        fill="currentColor"
      />
      <path
        d="M49 69.5L23.5 78.5C15.5 81.4 13.8 86.2 20.4 89.2C27.5 92.4 38.6 91.8 48.2 88.2L49 87.9V78.8L38.2 82.8C34.2 84.3 30.8 83.9 29.6 82.3C28.5 80.9 30.6 79 34.8 77.4L49 72.3V69.5Z"
        fill="currentColor"
        opacity="0.95"
      />
      <path
        d="M73 72.5L101.2 62.6C110.2 59.4 121.6 60.2 127.6 64.2C133.5 68.1 130.6 73.8 121.5 77.2L73 94.2V84.6L109.6 71.7C113.8 70.2 115.6 68.4 114.2 66.9C112.7 65.4 108.5 65.5 103.6 67.2L73 78.1V72.5Z"
        fill="currentColor"
        opacity="0.95"
      />
    </svg>
  );
}

export function DBoxEmblem({
  className = 'w-16 h-16',
  variant = 'orb',
}: {
  className?: string;
  variant?: 'orb' | 'white' | 'green';
}) {
  const [failed, setFailed] = useState(false);
  const src =
    variant === 'white'
      ? XBOX_ONLINE_ASSETS.emblemWhite
      : variant === 'green'
        ? XBOX_ONLINE_ASSETS.emblemGreen
        : XBOX_ONLINE_ASSETS.orbSvg;

  if (!failed) {
    return (
      <img
        src={src}
        alt="DBox"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className={`${className} object-contain select-none`}
      />
    );
  }

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="28"
        fill={variant === 'white' ? '#ffffff' : '#107C10'}
        opacity={variant === 'white' ? 0.16 : 0.95}
      />
      <path
        d="M17 17C24 22 32 30 32 32C32 30 40 22 47 17M15 46C20 38 27 33 32 32C37 33 44 38 49 46"
        stroke={variant === 'green' ? '#5dc21e' : '#ffffff'}
        strokeWidth="5.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function XboxButtonGlyph({
  kind,
  className = 'w-5 h-5 text-[11px]',
}: {
  kind: 'A' | 'B' | 'X' | 'Y';
  className?: string;
}) {
  const palette =
    kind === 'A'
      ? 'bg-[#5dc21e] text-black border-[#8de855]'
      : kind === 'B'
        ? 'bg-[#e03e36] text-white border-[#ff736b]'
        : kind === 'X'
          ? 'bg-[#1d7ff2] text-white border-[#6ab2ff]'
          : 'bg-[#f5b800] text-black border-[#ffe066]';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full border font-black leading-none shadow-sm ${palette} ${className}`}
    >
      {kind}
    </span>
  );
}

function DualSenseBadge({
  playerNum = 1,
  consoleTheme = 'ps5',
}: {
  playerNum?: number;
  consoleTheme?: ConsoleTheme;
}) {
  const [padImgFailed, setPadImgFailed] = useState(false);
  const [batImgFailed, setBatImgFailed] = useState(false);

  if (consoleTheme === 'dbox') {
    return (
      <div className="inline-flex items-center gap-1.5 text-white/85">
        {!padImgFailed ? (
          <img
            src={XBOX_ONLINE_ASSETS.controllerWhite}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setPadImgFailed(true)}
            className="w-4 h-4 object-contain opacity-90"
          />
        ) : (
          <span className="w-2 h-2 rounded-full bg-[#5dc21e]" />
        )}
        {!batImgFailed && (
          <img
            src={XBOX_ONLINE_ASSETS.batteryWhite}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setBatImgFailed(true)}
            className="w-3.5 h-3.5 object-contain opacity-80"
          />
        )}
        <span className="text-[11px] font-semibold tabular-nums text-white/85">
          {playerNum}
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5 text-white/80">
      <svg viewBox="0 0 36 22" fill="none" className="w-5 h-3.5" aria-hidden="true">
        <path
          d="M9.5 4.2C6.4 4.2 4.3 6.7 3.4 11.2L2.3 16.5C1.9 18.4 3.4 19.9 5.1 19.2C6.6 18.6 8.2 16.9 9.7 14.9C10.5 13.8 11.7 13.3 13 13.3H23C24.3 13.3 25.5 13.8 26.3 14.9C27.8 16.9 29.4 18.6 30.9 19.2C32.6 19.9 34.1 18.4 33.7 16.5L32.6 11.2C31.7 6.7 29.6 4.2 26.5 4.2C24.7 4.2 23.2 5.2 21.8 5.2H14.2C12.8 5.2 11.3 4.2 9.5 4.2Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="13.4" cy="9.2" r="1.2" fill="currentColor" />
        <circle cx="22.6" cy="9.2" r="1.2" fill="currentColor" />
        <path
          d="M15.4 6.8H20.6"
          stroke="#4da6ff"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-[11px] font-semibold tabular-nums text-white/85">
        {playerNum}
      </span>
    </div>
  );
}

function GameFallbackIcon({ id }: { id: MinigameId }) {
  if (id === 'pacman') {
    return (
      <span
        className="w-11 h-11 rounded-full bg-yellow-400 block shadow-[0_0_16px_rgba(250,204,21,0.55)]"
        style={{
          clipPath:
            'polygon(100% 20%, 50% 50%, 100% 80%, 100% 100%, 0 100%, 0 0, 100% 0)',
        }}
      />
    );
  }
  if (id === 'g2048') {
    return (
      <span className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-black font-black text-base tracking-tight shadow-md">
        2048
      </span>
    );
  }
  if (id === 'tetris') {
    return (
      <div className="grid grid-cols-3 gap-1">
        <span className="w-3 h-3 rounded-[2px] bg-transparent" />
        <span className="w-3 h-3 rounded-[2px] bg-purple-400" />
        <span className="w-3 h-3 rounded-[2px] bg-transparent" />
        <span className="w-3 h-3 rounded-[2px] bg-purple-400" />
        <span className="w-3 h-3 rounded-[2px] bg-purple-400" />
        <span className="w-3 h-3 rounded-[2px] bg-purple-400" />
      </div>
    );
  }
  if (id === 'breakout') {
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="grid grid-cols-3 gap-1">
          <span className="w-3.5 h-2 rounded-[2px] bg-rose-400" />
          <span className="w-3.5 h-2 rounded-[2px] bg-amber-300" />
          <span className="w-3.5 h-2 rounded-[2px] bg-sky-400" />
        </div>
        <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_white]" />
        <span className="w-10 h-1.5 rounded-full bg-cyan-300" />
      </div>
    );
  }
  if (id === 'wordle') {
    return (
      <div className="grid grid-cols-3 gap-1 font-black text-[10px] text-white">
        <span className="w-4 h-4 rounded-[3px] bg-emerald-500 flex items-center justify-center">
          W
        </span>
        <span className="w-4 h-4 rounded-[3px] bg-amber-500 flex items-center justify-center">
          O
        </span>
        <span className="w-4 h-4 rounded-[3px] bg-emerald-500 flex items-center justify-center">
          R
        </span>
      </div>
    );
  }
  return (
    <span className="text-lg font-black text-white/90">
      {id.slice(0, 2).toUpperCase()}
    </span>
  );
}

function GameCoverTile({
  game,
  sizeClass = 'w-full h-full',
  imgClass = 'w-11 h-11 sm:w-12 sm:h-12',
}: {
  game: PlayDationGameSpec;
  sizeClass?: string;
  imgClass?: string;
}) {
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [game.id]);

  const activeUrl = game.iconUrls[candidateIdx];
  const useFullBleedCover = Boolean(activeUrl) && game.iconFit === 'cover';

  return (
    <div
      className={`${sizeClass} relative overflow-hidden bg-gradient-to-br ${game.gradientBg} flex items-center justify-center`}
    >
      {!useFullBleedCover && game.backdropImage && (
        <img
          src={game.backdropImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover opacity-80 [image-rendering:pixelated]"
        />
      )}

      {!useFullBleedCover && game.id === 'flappybird' && (
        <img
          src="/games/flappybird/sprites/pipe-green.png"
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute right-2 -bottom-4 w-6 sm:w-7 h-16 object-cover object-top [image-rendering:pixelated] opacity-90"
        />
      )}

      {!useFullBleedCover && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-white/10"
        />
      )}

      {activeUrl ? (
        <img
          src={activeUrl}
          alt={game.shortTitle}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setCandidateIdx((i) => i + 1)}
          className={
            useFullBleedCover
              ? 'relative z-10 w-full h-full object-cover'
              : `relative z-10 object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)] ${imgClass} [image-rendering:pixelated]`
          }
        />
      ) : (
        <div className="relative z-10 flex items-center justify-center">
          <GameFallbackIcon id={game.id} />
        </div>
      )}
    </div>
  );
}

function Ps5AmbientCanvas({
  phase,
  accentGlow,
  consoleTheme = 'ps5',
}: {
  phase: Ps5Phase;
  accentGlow: string;
  consoleTheme?: ConsoleTheme;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<Ps5Phase>(phase);
  const glowRef = useRef<string>(accentGlow);
  const themeRef = useRef<ConsoleTheme>(consoleTheme);
  phaseRef.current = phase;
  glowRef.current = accentGlow;
  themeRef.current = consoleTheme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: DustParticle[] = Array.from({ length: 100 }, () => {
      const r = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.35) * 0.00018,
        vy: -(0.00012 + Math.random() * 0.00036),
        size: 0.7 + Math.random() * 2.3,
        alpha: 0.12 + Math.random() * 0.65,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.032,
        hue: r < 0.62 ? 'gold' : r < 0.86 ? 'blue' : 'white',
      };
    });

    let rafId = 0;
    let bootFade = 0;
    let t = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(180, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cur = phaseRef.current;
      const isDbox = themeRef.current === 'dbox';
      t += cur === 'LOADING' || cur === 'GAME_BOOTING' ? 0.022 : 0.011;

      const targetIntensity = cur === 'BOOT_LOGO' ? (isDbox ? 0.85 : 0.45) : 1;
      bootFade += (targetIntensity - bootFade) * 0.04;

      if (isDbox) {
        const isBoot = cur === 'BOOT_LOGO';
        ctx.fillStyle = isBoot ? '#072207' : '#0b0e0b';
        ctx.fillRect(0, 0, w, h);

        const xbGrad = ctx.createRadialGradient(
          w * (isBoot ? 0.5 : 0.65),
          h * (isBoot ? 0.48 : 0.35),
          w * 0.03,
          w * 0.5,
          h * 0.5,
          w * 0.85,
        );
        xbGrad.addColorStop(
          0,
          isBoot
            ? `rgba(16, 124, 16, ${(0.88 * bootFade).toFixed(3)})`
            : `rgba(20, 74, 24, ${(0.52 * bootFade).toFixed(3)})`,
        );
        xbGrad.addColorStop(
          0.52,
          isBoot
            ? `rgba(8, 56, 10, ${(0.92 * bootFade).toFixed(3)})`
            : `rgba(14, 24, 16, ${(0.94 * bootFade).toFixed(3)})`,
        );
        xbGrad.addColorStop(1, '#070907');
        ctx.fillStyle = xbGrad;
        ctx.fillRect(0, 0, w, h);

        if (cur === 'HOME' || cur === 'GAME_BOOTING') {
          const heroGlow = ctx.createRadialGradient(
            w * 0.72,
            h * 0.4,
            0,
            w * 0.72,
            h * 0.4,
            w * 0.52,
          );
          heroGlow.addColorStop(0, glowRef.current);
          heroGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = heroGlow;
          ctx.fillRect(0, 0, w, h);
        }

        // Xbox One diagonal emerald light sheen & gentle wave ribbons
        for (let i = 0; i < 2; i += 1) {
          ctx.beginPath();
          const baseY = h * (0.56 + i * 0.14);
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= w; x += Math.max(16, w / 24)) {
            const nx = x / w;
            const wave =
              Math.sin(nx * 2.6 + t * (0.55 + i * 0.2) + i) * (h * 0.05) +
              Math.cos(nx * 4.4 - t * 0.35 + i) * (h * 0.02);
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fillStyle =
            i === 0
              ? `rgba(93, 194, 30, ${(0.035 * bootFade).toFixed(3)})`
              : `rgba(16, 124, 16, ${(0.045 * bootFade).toFixed(3)})`;
          ctx.fill();
        }
      } else {
        const bgGrad = ctx.createRadialGradient(
          w * 0.64,
          h * 0.38,
          w * 0.04,
          w * 0.5,
          h * 0.5,
          w * 0.88,
        );
        bgGrad.addColorStop(
          0,
          `rgba(16, 36, 78, ${(0.88 * bootFade).toFixed(3)})`,
        );
        bgGrad.addColorStop(
          0.48,
          `rgba(7, 15, 36, ${(0.96 * bootFade).toFixed(3)})`,
        );
        bgGrad.addColorStop(1, '#02040a');
        ctx.fillStyle = '#010207';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Game-reactive spotlight when on HOME screen
        if (cur === 'HOME' || cur === 'GAME_BOOTING') {
          const heroGlow = ctx.createRadialGradient(
            w * 0.72,
            h * 0.45,
            0,
            w * 0.72,
            h * 0.45,
            w * 0.55,
          );
          heroGlow.addColorStop(0, glowRef.current);
          heroGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = heroGlow;
          ctx.fillRect(0, 0, w, h);
        }

        const goldGlow = ctx.createRadialGradient(
          w * (0.68 + Math.sin(t * 0.45) * 0.04),
          h * (0.36 + Math.cos(t * 0.35) * 0.04),
          0,
          w * 0.68,
          h * 0.36,
          w * 0.45,
        );
        goldGlow.addColorStop(
          0,
          `rgba(246, 194, 112, ${(0.12 * bootFade).toFixed(3)})`,
        );
        goldGlow.addColorStop(
          0.45,
          `rgba(186, 134, 62, ${(0.05 * bootFade).toFixed(3)})`,
        );
        goldGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = goldGlow;
        ctx.fillRect(0, 0, w, h);

        const blueGlow = ctx.createRadialGradient(
          w * (0.24 + Math.cos(t * 0.3) * 0.03),
          h * 0.68,
          0,
          w * 0.24,
          h * 0.68,
          w * 0.52,
        );
        blueGlow.addColorStop(
          0,
          `rgba(0, 112, 209, ${(0.2 * bootFade).toFixed(3)})`,
        );
        blueGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = blueGlow;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          const baseY = h * (0.46 + i * 0.11);
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= w; x += Math.max(16, w / 28)) {
            const nx = x / w;
            const wave =
              Math.sin(nx * 3.1 + t * (0.6 + i * 0.18) + i * 1.4) * (h * 0.065) +
              Math.cos(nx * 5.2 - t * 0.4 + i) * (h * 0.025);
            ctx.lineTo(x, baseY + wave);
          }
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          ctx.fillStyle =
            i === 1
              ? `rgba(255, 208, 128, ${(0.024 * bootFade).toFixed(3)})`
              : `rgba(54, 145, 255, ${(0.028 * bootFade).toFixed(3)})`;
          ctx.fill();
        }
      }

      const speedMult =
        cur === 'LOADING' || cur === 'GAME_BOOTING'
          ? 2.1
          : cur === 'BOOT_LOGO'
            ? 1.45
            : 1;
      for (const p of particles) {
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;
        p.twinklePhase += p.twinkleSpeed;

        if (p.y < -0.04) {
          p.y = 1.04;
          p.x = Math.random();
        }
        if (p.x < -0.04) p.x = 1.04;
        if (p.x > 1.04) p.x = -0.04;

        const px = p.x * w;
        const py = p.y * h;
        const twinkle = 0.55 + 0.45 * Math.sin(p.twinklePhase);
        const alpha = p.alpha * twinkle * bootFade;
        const radius = p.size * (w / 1200);

        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, radius * 2.2), 0, Math.PI * 2);
        ctx.fillStyle = isDbox
          ? p.hue === 'white'
            ? `rgba(210, 255, 210, ${(alpha * 0.16).toFixed(3)})`
            : `rgba(93, 194, 30, ${(alpha * 0.22).toFixed(3)})`
          : p.hue === 'gold'
            ? `rgba(255, 198, 102, ${(alpha * 0.24).toFixed(3)})`
            : `rgba(90, 170, 255, ${(alpha * 0.2).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, radius), 0, Math.PI * 2);
        ctx.fillStyle = isDbox
          ? p.hue === 'white'
            ? `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(3)})`
            : `rgba(116, 224, 58, ${(alpha * 0.85).toFixed(3)})`
          : p.hue === 'gold'
            ? `rgba(255, 214, 132, ${alpha.toFixed(3)})`
            : p.hue === 'blue'
              ? `rgba(116, 188, 255, ${alpha.toFixed(3)})`
              : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

export function PlayDation5View({
  user,
  onUserUpdated,
  onOpenStore,
  onOpenCheatMenu,
  initialFullscreen = false,
  launchNonce = 0,
  onExitConsole,
  consoleTheme = 'ps5',
}: PlayDation5ViewProps) {
  const isDbox = consoleTheme === 'dbox';
  const consoleName = isDbox ? 'DBox' : 'PlayDation 5';
  const [phase, setPhase] = useState<Ps5Phase>('BOOT_LOGO');
  const [dboxTab, setDboxTab] = useState<'home' | 'apps'>('home');
  const [bootVisible, setBootVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bootNonce, setBootNonce] = useState(0);
  const [activeSymbolIdx, setActiveSymbolIdx] = useState(0);
  const [expandedFullscreen, setExpandedFullscreen] = useState(initialFullscreen);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [stats, setStats] = useState<UserMinigameStats>(EMPTY_MINIGAME_STATS);
  const [bannerMsg, setBannerMsg] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const displayName = (user.displayName || user.username || 'Player').trim();
  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;
  const userCheatTokens =
    typeof user.cheatTokens === 'number' && Number.isFinite(user.cheatTokens)
      ? Math.max(0, Math.floor(user.cheatTokens))
      : 0;

  const selectedGame = useMemo(
    () => PLAYDATION_GAMES[selectedIdx] ?? PLAYDATION_GAMES[0],
    [selectedIdx],
  );

  const {
    overlayState: cheatOverlay,
    triggerCheatTokenCinematic,
    closeCheatTokenCinematic,
    rollEarlyRoundDeath,
  } = useCheatTokenUnlock({
    user,
    activeGame: selectedGame.id,
    keyboardActive: phase === 'PLAYING_GAME',
    onUserUpdated,
  });

  useEffect(() => {
    return subscribeToUserMinigameStats(user.id, setStats);
  }, [user.id]);

  // Re-trigger cold boot & fullscreen when launched from Talky Hub spotlight
  useEffect(() => {
    if (launchNonce > 0) {
      setExpandedFullscreen(true);
      setPhase('BOOT_LOGO');
      setBootNonce((n) => n + 1);
    }
  }, [launchNonce]);

  // Broadcast "Now Playing" activity while playing a game inside PlayDation 5
  useEffect(() => {
    if (phase !== 'PLAYING_GAME' && phase !== 'GAME_BOOTING') {
      return;
    }
    const gameName =
      MINIGAME_DISPLAY_NAMES[selectedGame.id] || selectedGame.shortTitle;
    void updateOwnPresenceActivity(user.id, {
      gameId: selectedGame.id,
      gameName,
    });
    const heartbeat = window.setInterval(() => {
      void updateOwnPresenceActivity(user.id, {
        gameId: selectedGame.id,
        gameName,
      });
    }, 45_000);
    return () => {
      window.clearInterval(heartbeat);
      void updateOwnPresenceActivity(user.id, null);
    };
  }, [phase, selectedGame.id, selectedGame.shortTitle, user.id]);

  useEffect(() => {
    if (!bannerMsg) return;
    const timer = window.setTimeout(() => setBannerMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [bannerMsg]);

  const ensureAudioCtx = useCallback((): AudioContext | null => {
    if (mutedRef.current || typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playPs5Chime = useCallback(
    (kind: 'boot' | 'hover' | 'confirm' | 'loaded' | 'launchGame') => {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        if (kind === 'hover') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(isDbox ? 440 : 1040, now);
          osc.frequency.exponentialRampToValueAtTime(isDbox ? 580 : 1280, now + 0.04);
          gain.gain.setValueAtTime(isDbox ? 0.026 : 0.032, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.06);
          return;
        }

        if (kind === 'confirm' || kind === 'launchGame') {
          const notes = isDbox
            ? kind === 'confirm'
              ? [440, 659.25]
              : [392, 587.33, 783.99]
            : kind === 'confirm'
              ? [587.33, 880]
              : [523.25, 783.99, 1046.5];
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = isDbox ? 'sine' : 'triangle';
            const t0 = now + i * 0.085;
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.08, t0 + 0.022);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.58);
          });
          return;
        }

        if (kind === 'boot') {
          const freqs = isDbox
            ? [98, 196, 293.66, 392, 587.33]
            : [138.59, 207.65, 329.63, 415.3, 622.25];
          freqs.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = i < 2 ? 'sine' : 'triangle';
            const start = now + i * 0.08;
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.048 / (1 + i * 0.25), start + 0.45);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 2.35);
          });
          return;
        }

        const freqs = isDbox
          ? [261.63, 392, 523.25, 659.25]
          : [220, 329.63, 493.88, 659.25];
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + i * 0.045;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.038, start + 0.22);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 1.45);
        });
      } catch {
        // Ignore Web Audio blocks
      }
    },
    [ensureAudioCtx, isDbox],
  );

  // Live clock
  useEffect(() => {
    const tick = () => {
      setClockText(
        new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      );
    };
    tick();
    const id = window.setInterval(tick, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Boot timer: BOOT_LOGO -> PROFILE_SELECT
  useEffect(() => {
    if (phase !== 'BOOT_LOGO') {
      setBootVisible(false);
      return;
    }
    setBootVisible(false);
    const raf = window.requestAnimationFrame(() => setBootVisible(true));
    playPs5Chime('boot');
    const timer = window.setTimeout(() => {
      setPhase('PROFILE_SELECT');
    }, 2500);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [bootNonce, phase, playPs5Chime]);

  // Loading timer & symbol cycle: LOADING -> HOME
  useEffect(() => {
    if (phase !== 'LOADING' && phase !== 'GAME_BOOTING') return;
    const symTimer = window.setInterval(() => {
      setActiveSymbolIdx((prev) => (prev + 1) % 4);
    }, 240);
    const duration = phase === 'LOADING' ? 2350 : 1200;
    const doneTimer = window.setTimeout(() => {
      if (phase === 'LOADING') {
        playPs5Chime('loaded');
        setPhase('HOME');
      } else {
        setPhase('PLAYING_GAME');
      }
    }, duration);
    return () => {
      window.clearInterval(symTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase, playPs5Chime]);

  // Scroll focused PS5 tile smoothly into view
  useEffect(() => {
    if (phase !== 'HOME') return;
    const el = tileRefs.current[selectedIdx];
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [phase, selectedIdx]);

  const handleSelectProfile = useCallback(() => {
    if (phase !== 'PROFILE_SELECT') return;
    setActiveSymbolIdx(0);
    playPs5Chime('confirm');
    setPhase('LOADING');
  }, [phase, playPs5Chime]);

  const handleLaunchGame = useCallback(
    (idx?: number) => {
      if (typeof idx === 'number') {
        setSelectedIdx(idx);
      }
      setExpandedFullscreen(true);
      try {
        if (stageRef.current && !document.fullscreenElement) {
          void stageRef.current.requestFullscreen?.().catch(() => {});
        }
      } catch {
        // Fixed full-viewport overlay still renders true full screen
      }
      setActiveSymbolIdx(0);
      playPs5Chime('launchGame');
      setPhase('GAME_BOOTING');
    },
    [playPs5Chime],
  );

  const handleRestartBoot = useCallback(() => {
    setPhase('BOOT_LOGO');
    setBootNonce((n) => n + 1);
  }, []);

  const handleExitFullscreenOrConsole = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setExpandedFullscreen(false);
    onExitConsole?.();
  }, [onExitConsole]);

  const toggleFullscreen = useCallback(async () => {
    if (!expandedFullscreen) {
      setExpandedFullscreen(true);
      try {
        if (stageRef.current && !document.fullscreenElement) {
          await stageRef.current.requestFullscreen();
        }
      } catch {
        // Fixed full-viewport overlay still provides full screen inside sandboxed iframes
      }
    } else {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      setExpandedFullscreen(false);
    }
  }, [expandedFullscreen]);

  // Sync browser fullscreen exit if user presses browser ESC
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && initialFullscreen && expandedFullscreen) {
        // Keep full-viewport console open unless user explicitly clicks Exit
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [expandedFullscreen, initialFullscreen]);

  // Keyboard navigation across Console screens
  useEffect(() => {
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

      if (phase === 'BOOT_LOGO' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setPhase('PROFILE_SELECT');
        return;
      }

      if (phase === 'PROFILE_SELECT' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleSelectProfile();
        return;
      }

      if (phase === 'HOME') {
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          playPs5Chime('hover');
          setSelectedIdx((i) => (i + 1) % PLAYDATION_GAMES.length);
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          playPs5Chime('hover');
          setSelectedIdx(
            (i) => (i - 1 + PLAYDATION_GAMES.length) % PLAYDATION_GAMES.length,
          );
        } else if (e.code === 'Enter' || e.code === 'Space') {
          if (target && target.tagName === 'BUTTON' && target.dataset.ps5Control) {
            return;
          }
          e.preventDefault();
          handleLaunchGame();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleLaunchGame, handleSelectProfile, phase, playPs5Chime]);

  // Xbox / Standard Gamepad Navigation for Console Menus (paused while active game owns input)
  useEffect(() => {
    if (phase === 'PLAYING_GAME' || phase === 'LOADING' || phase === 'GAME_BOOTING') {
      return;
    }

    let rafId = 0;
    const prevBtns = new Uint8Array(18);
    let lastMoveAt = 0;

    const pollMenuGamepad = () => {
      const pads = navigator.getGamepads?.();
      if (pads) {
        let activePad: Gamepad | null = null;
        for (let i = 0; i < pads.length; i += 1) {
          const p = pads[i];
          if (!p || !p.connected) continue;
          if (!activePad) activePad = p;
          if (
            Math.abs(p.axes[0] ?? 0) > 0.35 ||
            p.buttons.some((b) => b?.pressed)
          ) {
            activePad = p;
            break;
          }
        }

        if (activePad) {
          const now = performance.now();
          const btnLen = Math.min(prevBtns.length, activePad.buttons.length);
          for (let i = 0; i < btnLen; i += 1) {
            const pressed = Boolean(activePad.buttons[i]?.pressed);
            const rising = pressed && prevBtns[i] === 0;
            prevBtns[i] = pressed ? 1 : 0;
            if (!rising) continue;

            if (i === 0 || i === 9) {
              // A or Start/Menu
              if (phase === 'BOOT_LOGO') {
                setPhase('PROFILE_SELECT');
              } else if (phase === 'PROFILE_SELECT') {
                handleSelectProfile();
              } else if (phase === 'HOME') {
                handleLaunchGame();
              }
            } else if (i === 1) {
              // B: step back
              if (phase === 'HOME') {
                if (isDbox && dboxTab === 'apps') {
                  playPs5Chime('hover');
                  setDboxTab('home');
                } else {
                  playPs5Chime('hover');
                  setPhase('PROFILE_SELECT');
                }
              }
            } else if (i === 4 || i === 5) {
              // LB / RB
              if (phase === 'HOME' && isDbox) {
                playPs5Chime('hover');
                setDboxTab((prev) => (prev === 'home' ? 'apps' : 'home'));
              } else if (phase === 'HOME') {
                playPs5Chime('hover');
                setSelectedIdx((idx) =>
                  i === 5
                    ? (idx + 1) % PLAYDATION_GAMES.length
                    : (idx - 1 + PLAYDATION_GAMES.length) % PLAYDATION_GAMES.length,
                );
              }
            } else if (i === 14 && phase === 'HOME') {
              playPs5Chime('hover');
              setSelectedIdx(
                (idx) => (idx - 1 + PLAYDATION_GAMES.length) % PLAYDATION_GAMES.length,
              );
              lastMoveAt = now;
            } else if (i === 15 && phase === 'HOME') {
              playPs5Chime('hover');
              setSelectedIdx((idx) => (idx + 1) % PLAYDATION_GAMES.length);
              lastMoveAt = now;
            }
          }

          if (phase === 'HOME' && now - lastMoveAt > 220) {
            const stickX = activePad.axes[0] ?? 0;
            if (stickX > 0.55) {
              playPs5Chime('hover');
              setSelectedIdx((idx) => (idx + 1) % PLAYDATION_GAMES.length);
              lastMoveAt = now;
            } else if (stickX < -0.55) {
              playPs5Chime('hover');
              setSelectedIdx(
                (idx) => (idx - 1 + PLAYDATION_GAMES.length) % PLAYDATION_GAMES.length,
              );
              lastMoveAt = now;
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(pollMenuGamepad);
    };

    rafId = window.requestAnimationFrame(pollMenuGamepad);
    return () => window.cancelAnimationFrame(rafId);
  }, [dboxTab, handleLaunchGame, handleSelectProfile, isDbox, phase, playPs5Chime]);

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
        if (game === 'backrooms' && res.starsEarned > 0) {
          setBannerMsg({
            text: `Key found in The Backrooms! +${res.starsEarned.toLocaleString()} Shards (+${res.starsEarned.toLocaleString()} Stars)${xpNote}${lvlNote}`,
          });
        } else if (res.starsEarned > 0) {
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

  const containerClasses = expandedFullscreen
    ? 'fixed inset-0 z-[120] bg-black flex flex-col overflow-hidden select-none'
    : 'relative w-full aspect-video min-h-[520px] rounded-2xl overflow-hidden border border-white/15 bg-black shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col select-none';

  return (
    <div className={expandedFullscreen ? '' : 'space-y-3 pb-8'}>
      {!expandedFullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center text-white shrink-0 ${
                isDbox
                  ? 'bg-[#107C10]/35 border-[#5dc21e]/45'
                  : 'bg-[#00439c]/30 border-[#4da6ff]/30'
              }`}
            >
              {isDbox ? (
                <DBoxEmblem className="w-5 h-5" variant="orb" />
              ) : (
                <PlayDationEmblem className="w-6 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h1
                className="text-lg sm:text-xl font-bold tracking-tight text-white truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {consoleName}
              </h1>
              <p className="text-xs text-white/55 truncate">
                {PLAYDATION_GAMES.length} console games ·{' '}
                {userStars.toLocaleString()} Stars
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 text-white/60" />
              ) : (
                <Volume2
                  className={`w-3.5 h-3.5 ${isDbox ? 'text-[#5dc21e]' : 'text-sky-300'}`}
                />
              )}
              <span>{muted ? 'Muted' : 'Sound'}</span>
            </button>

            <button
              type="button"
              onClick={handleRestartBoot}
              className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart Boot</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDbox
                  ? 'bg-[#107C10] hover:bg-[#149614] text-white'
                  : 'bg-white hover:bg-white/90 text-black'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Screen</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Console Screen (PlayDation 5 or DBox Xbox One) */}
      <div
        ref={stageRef}
        onClick={() => {
          void ensureAudioCtx();
        }}
        className={containerClasses}
      >
        <Ps5AmbientCanvas
          phase={phase}
          accentGlow={selectedGame.heroGlow}
          consoleTheme={consoleTheme}
        />

        {/* Dynamic Background Art Layer when browsing/booting a game */}
        {(phase === 'HOME' || phase === 'GAME_BOOTING') && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${selectedGame.gradientBg} ${
              isDbox ? 'opacity-45' : 'opacity-55'
            } transition-all duration-500`}
          >
            {selectedGame.backdropImage && (
              <img
                src={selectedGame.backdropImage}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-20 blur-[2px] scale-105 [image-rendering:pixelated]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/70" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent" />
          </div>
        )}

        {/* PHASE 1: COLD BOOT LOGO */}
        {phase === 'BOOT_LOGO' && (
          <div
            className={`relative z-10 w-full h-full flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ease-out ${
              bootVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          >
            {isDbox ? (
              <div className="flex flex-col items-center gap-5">
                <div className="relative flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="absolute w-44 h-44 rounded-full bg-[#5dc21e]/25 blur-3xl animate-pulse"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute w-32 h-32 rounded-full border border-[#5dc21e]/40"
                  />
                  <DBoxEmblem
                    className="relative w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_0_32px_rgba(93,194,30,0.65)]"
                    variant="orb"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="text-2xl sm:text-4xl font-semibold tracking-[0.26em] text-white uppercase">
                    DBox
                  </div>
                  <div className="text-[11px] font-medium tracking-[0.28em] text-[#8de855]/85 uppercase">
                    Xbox One Experience
                  </div>
                  <div className="h-[2px] w-44 mx-auto bg-gradient-to-r from-transparent via-[#5dc21e] to-transparent" />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="relative flex items-center justify-center">
                  <div
                    aria-hidden="true"
                    className="absolute w-40 h-40 rounded-full bg-amber-300/12 blur-2xl"
                  />
                  <PlayDationEmblem className="w-24 h-18 sm:w-32 sm:h-24 text-white drop-shadow-[0_0_26px_rgba(255,255,255,0.4)]" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xl sm:text-3xl font-light tracking-[0.24em] text-white uppercase">
                    PlayDation 5
                  </div>
                  <div className="h-[1px] w-40 mx-auto bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
                </div>
              </div>
            )}

            <div className="absolute bottom-5 right-6 flex items-center gap-3">
              {expandedFullscreen && (
                <button
                  type="button"
                  onClick={handleExitFullscreenOrConsole}
                  className="text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                >
                  Exit
                </button>
              )}
              <button
                type="button"
                onClick={() => setPhase('PROFILE_SELECT')}
                className="text-xs font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        {/* PHASE 2: PROFILE SIGN IN */}
        {phase === 'PROFILE_SELECT' && (
          <div className="relative z-10 w-full h-full flex flex-col justify-between px-6 sm:px-12 py-6 sm:py-8">
            <div className="flex items-center justify-between text-white/80">
              <div className="flex items-center gap-2 text-xs font-light tracking-wide text-white/75">
                {isDbox ? (
                  <>
                    <DBoxEmblem className="w-5 h-5" variant="orb" />
                    <span className="font-semibold tracking-wider uppercase text-white">
                      DBox
                    </span>
                  </>
                ) : (
                  <>
                    <PlayDationEmblem className="w-5 h-4 text-white/85" />
                    <span>PlayDation 5</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-4 text-xs sm:text-sm font-light tabular-nums text-white/85">
                <DualSenseBadge playerNum={1} consoleTheme={consoleTheme} />
                <span>{clockText}</span>
                {expandedFullscreen && (
                  <button
                    type="button"
                    onClick={handleExitFullscreenOrConsole}
                    className="h-7 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white/85 inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Minimize2 className="w-3 h-3" />
                    <span>Exit</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-7 sm:gap-9 my-auto">
              <div className="text-center space-y-1.5">
                <h2 className="text-2xl sm:text-4xl font-light tracking-tight text-white/95">
                  {isDbox ? `Hi, ${displayName}` : "Who's using this controller?"}
                </h2>
                <p className="text-xs sm:text-sm font-light text-white/60">
                  {isDbox
                    ? 'Choose your gamertag to sign in to DBox Live'
                    : 'Select your profile to load PlayDation 5'}
                </p>
              </div>

              <button
                type="button"
                onMouseEnter={() => playPs5Chime('hover')}
                onFocus={() => playPs5Chime('hover')}
                onClick={handleSelectProfile}
                className={`group relative flex flex-col items-center gap-3.5 px-8 py-6 sm:px-10 sm:py-7 transition-all duration-200 hover:scale-[1.03] active:scale-[0.985] focus-visible:outline-none cursor-pointer ${
                  isDbox
                    ? 'rounded-lg bg-[#151e15]/90 hover:bg-[#1a271a] border-2 border-[#5dc21e] shadow-[0_0_40px_rgba(93,194,30,0.28),inset_0_1px_0_rgba(255,255,255,0.18)] focus-visible:ring-4 focus-visible:ring-[#5dc21e]/55'
                    : 'rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border-2 border-white/90 shadow-[0_0_40px_rgba(120,185,255,0.28),inset_0_1px_0_rgba(255,255,255,0.25)] focus-visible:ring-4 focus-visible:ring-sky-300/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-1 opacity-75 group-hover:opacity-100 transition-opacity ${
                    isDbox
                      ? 'rounded-[10px] border border-[#5dc21e]/40'
                      : 'rounded-[18px] border border-sky-300/35'
                  }`}
                />

                <div
                  className={`relative rounded-full p-1 shadow-[0_10px_28px_rgba(0,0,0,0.55)] ${
                    isDbox
                      ? 'bg-gradient-to-b from-[#5dc21e] via-[#107C10] to-[#0a360a]'
                      : 'bg-gradient-to-b from-white/85 via-white/35 to-white/15'
                  }`}
                >
                  <AvatarMedia
                    avatarUrl={user.avatarUrl}
                    avatarColor={user.avatarColor}
                    avatarCrop={user.avatarCrop}
                    sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                    logoClass="w-16 h-16"
                  />
                </div>

                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-base sm:text-lg font-medium tracking-tight text-white max-w-[200px] truncate">
                    {displayName}
                  </span>
                  {isDbox && (
                    <span className="text-[11px] font-semibold text-[#8de855] tabular-nums">
                      {userStars.toLocaleString()} ★ Gamerscore
                    </span>
                  )}
                </div>

                <DualSenseBadge playerNum={1} consoleTheme={consoleTheme} />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5">
                {isDbox ? (
                  <XboxButtonGlyph kind="A" className="w-5 h-5 text-[11px]" />
                ) : (
                  <span className="w-5 h-5 rounded-full border border-white/65 flex items-center justify-center text-white">
                    <PlayStationGlyph kind="cross" className="w-3 h-3" />
                  </span>
                )}
                <span className="font-light">Sign In</span>
              </span>

              <button
                type="button"
                onClick={handleRestartBoot}
                className="inline-flex items-center gap-1.5 text-white/60 hover:text-white transition-colors cursor-pointer"
              >
                <span className="px-1.5 py-0.5 rounded border border-white/40 text-[10px] font-medium tracking-wider">
                  {isDbox ? 'MENU' : 'OPTIONS'}
                </span>
                <span className="font-light">Reboot</span>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 3: PROFILE LOADING SEQUENCE (SAME LOADING SCREEN ACROSS BOTH CONSOLES) */}
        {phase === 'LOADING' && (
          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-6 text-center">
            <div className="flex flex-col items-center gap-6">
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-[2.5px] border-white/12"
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full border-[2.5px] border-transparent animate-spin ${
                    isDbox
                      ? 'border-t-[#5dc21e] border-r-emerald-300'
                      : 'border-t-white border-r-sky-400'
                  }`}
                  style={{ animationDuration: '1.1s' }}
                />
                <div
                  aria-hidden="true"
                  className={`absolute inset-2 rounded-full border ${
                    isDbox ? 'border-[#5dc21e]/35' : 'border-amber-200/25'
                  }`}
                />
                <AvatarMedia
                  avatarUrl={user.avatarUrl}
                  avatarColor={user.avatarColor}
                  avatarCrop={user.avatarCrop}
                  sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                  logoClass="w-16 h-16"
                />
              </div>

              <div className="space-y-1.5">
                <div className="text-xl sm:text-2xl font-light tracking-tight text-white">
                  {displayName}
                </div>
                <div className="text-xs sm:text-sm font-light text-white/65 tracking-wide">
                  {isDbox ? 'Loading DBox One...' : 'Loading PlayDation 5...'}
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1" aria-label="Loading">
                {isDbox
                  ? (['Y', 'B', 'A', 'X'] as const).map((btn, idx) => {
                      const active = activeSymbolIdx === idx;
                      return (
                        <span
                          key={btn}
                          className={`transition-all duration-200 ${
                            active
                              ? 'scale-125 opacity-100 drop-shadow-[0_0_10px_rgba(93,194,30,0.85)]'
                              : 'scale-95 opacity-35'
                          }`}
                        >
                          <XboxButtonGlyph kind={btn} className="w-5 h-5 text-[11px]" />
                        </span>
                      );
                    })
                  : (['triangle', 'circle', 'cross', 'square'] as const).map(
                      (sym, idx) => {
                        const active = activeSymbolIdx === idx;
                        return (
                          <span
                            key={sym}
                            className={`transition-all duration-200 ${
                              active
                                ? 'text-white scale-125 drop-shadow-[0_0_10px_rgba(255,255,255,0.85)]'
                                : 'text-white/30 scale-100'
                            }`}
                          >
                            <PlayStationGlyph kind={sym} className="w-4 h-4 sm:w-5 sm:h-5" />
                          </span>
                        );
                      },
                    )}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 4: CONSOLE HOME DASHBOARD (ALL 14 GAMES) */}
        {phase === 'HOME' && (
          <div className="relative z-10 w-full h-full flex flex-col justify-between px-5 sm:px-10 lg:px-14 py-5 sm:py-7 overflow-hidden">
            {/* Top OS Bar */}
            <div className="flex items-center justify-between gap-4">
              {isDbox ? (
                <div className="flex items-center gap-3 sm:gap-5">
                  <button
                    type="button"
                    data-ps5-control="true"
                    onClick={() => {
                      playPs5Chime('hover');
                      setDboxTab('home');
                    }}
                    className={`pb-1 text-sm sm:text-base font-medium tracking-tight border-b-2 transition-colors cursor-pointer ${
                      dboxTab === 'home'
                        ? 'text-white border-[#5dc21e]'
                        : 'text-white/55 border-transparent hover:text-white/85'
                    }`}
                  >
                    Home
                  </button>
                  <button
                    type="button"
                    data-ps5-control="true"
                    onClick={() => {
                      playPs5Chime('hover');
                      setDboxTab('apps');
                    }}
                    className={`pb-1 text-sm sm:text-base font-medium tracking-tight border-b-2 transition-colors cursor-pointer ${
                      dboxTab === 'apps'
                        ? 'text-white border-[#5dc21e]'
                        : 'text-white/55 border-transparent hover:text-white/85'
                    }`}
                  >
                    My games &amp; apps
                  </button>
                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium text-[#8de855] tabular-nums">
                    <img
                      src="/stars.png"
                      alt=""
                      className="w-3.5 h-3.5 object-contain"
                    />
                    <span>{userStars.toLocaleString()} ★</span>
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-5 sm:gap-7">
                  <span className="text-base sm:text-xl font-medium text-white tracking-tight">
                    Games
                  </span>
                  <span className="text-xs sm:text-sm font-medium text-amber-200 tabular-nums inline-flex items-center gap-1.5">
                    <img
                      src="/stars.png"
                      alt=""
                      className="w-3.5 h-3.5 object-contain"
                    />
                    <span>{userStars.toLocaleString()} Stars</span>
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 sm:gap-3.5">
                <button
                  type="button"
                  data-ps5-control="true"
                  onClick={() => setMuted((prev) => !prev)}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  className={`w-8 h-8 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer ${
                    isDbox
                      ? 'rounded-md bg-white/[0.08] hover:bg-white/[0.16]'
                      : 'rounded-full bg-white/[0.08] hover:bg-white/[0.16]'
                  }`}
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2
                      className={`w-4 h-4 ${isDbox ? 'text-[#5dc21e]' : 'text-sky-300'}`}
                    />
                  )}
                </button>

                <button
                  type="button"
                  data-ps5-control="true"
                  onClick={() => {
                    playPs5Chime('hover');
                    setPhase('PROFILE_SELECT');
                  }}
                  title="Switch profile"
                  className={`h-8 pl-1 pr-2.5 inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    isDbox
                      ? 'rounded-md bg-white/[0.08] hover:bg-white/[0.16]'
                      : 'rounded-full bg-white/[0.08] hover:bg-white/[0.16]'
                  }`}
                >
                  <AvatarMedia
                    avatarUrl={user.avatarUrl}
                    avatarColor={user.avatarColor}
                    avatarCrop={user.avatarCrop}
                    sizeClass="w-6 h-6"
                    logoClass="w-4 h-4"
                  />
                  <span className="text-xs font-medium text-white max-w-[110px] truncate hidden sm:inline">
                    {displayName}
                  </span>
                </button>

                <div className="hidden sm:flex items-center">
                  <DualSenseBadge playerNum={1} consoleTheme={consoleTheme} />
                </div>

                <span className="text-xs sm:text-sm font-light tabular-nums text-white/85">
                  {clockText}
                </span>

                <button
                  type="button"
                  data-ps5-control="true"
                  onClick={() =>
                    expandedFullscreen
                      ? handleExitFullscreenOrConsole()
                      : void toggleFullscreen()
                  }
                  title={expandedFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                  className={`h-8 px-2.5 text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    isDbox
                      ? 'rounded-md bg-white/[0.09] hover:bg-white/[0.18]'
                      : 'rounded-full bg-white/[0.09] hover:bg-white/[0.18]'
                  }`}
                >
                  {expandedFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Exit</span>
                    </>
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Dashboard Main Area */}
            {isDbox && dboxTab === 'apps' ? (
              /* DBox Xbox One "My games & apps" Grid View */
              <div className="flex-1 min-h-0 overflow-y-auto my-3 pr-1">
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-3 py-1">
                  {PLAYDATION_GAMES.map((game, idx) => {
                    const isSelected = idx === selectedIdx;
                    return (
                      <button
                        key={game.id}
                        type="button"
                        onMouseEnter={() => {
                          if (selectedIdx !== idx) {
                            playPs5Chime('hover');
                            setSelectedIdx(idx);
                          }
                        }}
                        onClick={() => {
                          if (selectedIdx === idx) {
                            handleLaunchGame(idx);
                          } else {
                            playPs5Chime('hover');
                            setSelectedIdx(idx);
                          }
                        }}
                        className={`group flex flex-col rounded-[6px] overflow-hidden bg-[#181c18]/90 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-[#5dc21e] shadow-[0_0_24px_rgba(93,194,30,0.4)] scale-[1.02]'
                            : 'ring-1 ring-white/15 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="aspect-square w-full overflow-hidden">
                          <GameCoverTile game={game} imgClass="w-12 h-12" />
                        </div>
                        <div
                          className={`px-2.5 py-2 border-t ${
                            isSelected
                              ? 'bg-[#107C10] border-[#5dc21e]/50'
                              : 'bg-[#151815] border-white/10'
                          }`}
                        >
                          <div className="text-xs font-semibold text-white truncate">
                            {game.shortTitle}
                          </div>
                          <div className="text-[10px] text-white/75 truncate">
                            {getPlayDationGameStatLabel(game.id, stats)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Horizontal Game Ribbon + Hero Details (PS5 or DBox Home) */
              <div className="space-y-4 my-auto">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-ps5-control="true"
                    aria-label="Previous game"
                    onClick={() => {
                      playPs5Chime('hover');
                      setSelectedIdx(
                        (i) =>
                          (i - 1 + PLAYDATION_GAMES.length) %
                          PLAYDATION_GAMES.length,
                      );
                    }}
                    className={`hidden sm:flex w-8 h-8 bg-white/[0.08] hover:bg-white/[0.18] items-center justify-center text-white/80 hover:text-white shrink-0 transition-colors cursor-pointer ${
                      isDbox ? 'rounded-md' : 'rounded-full'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div
                    className="flex-1 flex items-center gap-3 sm:gap-3.5 overflow-x-auto py-3 px-1 scrollbar-none"
                    style={{ scrollbarWidth: 'none' }}
                  >
                    {PLAYDATION_GAMES.map((game, idx) => {
                      const isSelected = idx === selectedIdx;
                      return (
                        <button
                          key={game.id}
                          ref={(el) => {
                            tileRefs.current[idx] = el;
                          }}
                          type="button"
                          onMouseEnter={() => {
                            if (selectedIdx !== idx) {
                              playPs5Chime('hover');
                              setSelectedIdx(idx);
                            }
                          }}
                          onClick={() => {
                            if (selectedIdx === idx) {
                              handleLaunchGame(idx);
                            } else {
                              playPs5Chime('hover');
                              setSelectedIdx(idx);
                            }
                          }}
                          className={`relative shrink-0 overflow-hidden transition-all duration-200 cursor-pointer focus-visible:outline-none ${
                            isDbox
                              ? isSelected
                                ? 'w-28 h-28 sm:w-32 sm:h-32 rounded-[6px] ring-2 ring-[#5dc21e] shadow-[0_0_28px_rgba(93,194,30,0.45)] scale-[1.03]'
                                : 'w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-[6px] opacity-80 hover:opacity-100 ring-1 ring-white/15'
                              : isSelected
                                ? 'w-24 h-24 sm:w-28 sm:h-28 rounded-[18px] ring-2 ring-white shadow-[0_0_28px_rgba(255,255,255,0.35)] scale-[1.03]'
                                : 'w-[70px] h-[70px] sm:w-[78px] sm:h-[78px] rounded-[18px] opacity-75 hover:opacity-100 ring-1 ring-white/15'
                          }`}
                          title={game.title}
                        >
                          <GameCoverTile
                            game={game}
                            imgClass={
                              isSelected
                                ? 'w-14 h-14 sm:w-16 sm:h-16'
                                : 'w-10 h-10 sm:w-11 sm:h-11'
                            }
                          />
                          {isDbox && isSelected && (
                            <span className="absolute inset-x-0 bottom-0 z-20 px-1.5 py-0.5 bg-[#107C10]/95 text-[10px] font-semibold text-white truncate">
                              {game.shortTitle}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    data-ps5-control="true"
                    aria-label="Next game"
                    onClick={() => {
                      playPs5Chime('hover');
                      setSelectedIdx((i) => (i + 1) % PLAYDATION_GAMES.length);
                    }}
                    className={`hidden sm:flex w-8 h-8 bg-white/[0.08] hover:bg-white/[0.18] items-center justify-center text-white/80 hover:text-white shrink-0 transition-colors cursor-pointer ${
                      isDbox ? 'rounded-md' : 'rounded-full'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Selected Game Hero Details */}
                <div
                  className={`max-w-xl space-y-3 pt-1 sm:pt-3 ${
                    isDbox
                      ? 'bg-[#121712]/70 border border-white/15 border-l-4 border-l-[#5dc21e] rounded-[6px] p-4 sm:p-5'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-white/70 tabular-nums">
                    <span>{selectedGame.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-medium ${
                        isDbox ? 'text-[#8de855]' : 'text-amber-200'
                      }`}
                    >
                      {getPlayDationGameStatLabel(selectedGame.id, stats)}
                    </span>
                  </div>

                  <h2
                    className="text-2xl sm:text-4xl font-light tracking-tight text-white text-balance"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {selectedGame.title}
                  </h2>

                  <p className="text-xs sm:text-sm font-light text-white/70 leading-relaxed">
                    {selectedGame.description}
                  </p>

                  <div
                    className={`text-xs font-medium ${
                      isDbox ? 'text-[#8de855]/90' : 'text-amber-200/85'
                    }`}
                  >
                    {selectedGame.rewardSummary}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      data-ps5-control="true"
                      onClick={() => handleLaunchGame()}
                      className={`h-10 sm:h-11 px-7 text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                        isDbox
                          ? 'rounded-[6px] bg-[#107C10] hover:bg-[#149614] text-white shadow-[0_8px_24px_rgba(16,124,16,0.45)]'
                          : 'rounded-full bg-white text-black hover:bg-white/90 shadow-[0_8px_24px_rgba(255,255,255,0.2)]'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Play</span>
                    </button>

                    {isDbox && (
                      <button
                        type="button"
                        data-ps5-control="true"
                        onClick={() => {
                          playPs5Chime('hover');
                          setDboxTab('apps');
                        }}
                        className="h-10 sm:h-11 px-4 rounded-[6px] bg-white/[0.1] hover:bg-white/[0.18] border border-white/15 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
                      >
                        My games &amp; apps
                      </button>
                    )}

                    {onOpenStore && (
                      <button
                        type="button"
                        data-ps5-control="true"
                        onClick={() => {
                          if (expandedFullscreen) {
                            handleExitFullscreenOrConsole();
                          }
                          onOpenStore();
                        }}
                        className={`h-10 sm:h-11 px-5 bg-white/[0.1] hover:bg-white/[0.18] border border-white/15 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer ${
                          isDbox ? 'rounded-[6px]' : 'rounded-full'
                        }`}
                      >
                        Vitro Store
                      </button>
                    )}

                    <button
                      type="button"
                      data-ps5-control="true"
                      onClick={handleRestartBoot}
                      title={`Reboot ${consoleName}`}
                      className={`h-10 sm:h-11 w-10 sm:w-11 bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/80 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer ${
                        isDbox ? 'rounded-[6px]' : 'rounded-full'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Bottom Control Prompt */}
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-white/65">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  {isDbox ? (
                    <XboxButtonGlyph kind="A" className="w-5 h-5 text-[11px]" />
                  ) : (
                    <span className="w-5 h-5 rounded-full border border-white/55 flex items-center justify-center text-white">
                      <PlayStationGlyph kind="cross" className="w-2.5 h-2.5" />
                    </span>
                  )}
                  <span className="font-light">Start Game</span>
                </span>
                {isDbox && (
                  <span className="hidden md:inline font-light text-white/55">
                    LB / RB Switch Tabs
                  </span>
                )}
                <span className="hidden sm:inline font-light text-white/50">
                  ← → Browse {PLAYDATION_GAMES.length} Games
                </span>
              </div>

              <span className="font-light tabular-nums text-white/55">
                {selectedIdx + 1} / {PLAYDATION_GAMES.length}
              </span>
            </div>
          </div>
        )}

        {/* PHASE 5: GAME BOOTING SPLASH */}
        {phase === 'GAME_BOOTING' && (
          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-6 text-center">
            <div className="flex flex-col items-center gap-5">
              <div
                className={`w-28 h-28 sm:w-36 sm:h-36 overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.85)] ${
                  isDbox
                    ? 'rounded-xl ring-2 ring-[#5dc21e]'
                    : 'rounded-3xl ring-2 ring-white/80'
                }`}
              >
                <GameCoverTile
                  game={selectedGame}
                  imgClass="w-16 h-16 sm:w-20 sm:h-20"
                />
              </div>

              <div className="space-y-1">
                <div className="text-xl sm:text-3xl font-light tracking-tight text-white">
                  {selectedGame.title}
                </div>
                <div className="text-xs sm:text-sm font-light text-white/65">
                  {isDbox ? 'Getting your game ready...' : 'Starting software...'}
                </div>
              </div>

              <div className="flex items-center gap-4 pt-1" aria-label="Booting game">
                {isDbox
                  ? (['Y', 'B', 'A', 'X'] as const).map((btn, idx) => {
                      const active = activeSymbolIdx === idx;
                      return (
                        <span
                          key={btn}
                          className={`transition-all duration-200 ${
                            active
                              ? 'scale-125 opacity-100 drop-shadow-[0_0_10px_rgba(93,194,30,0.85)]'
                              : 'scale-95 opacity-35'
                          }`}
                        >
                          <XboxButtonGlyph kind={btn} className="w-5 h-5 text-[11px]" />
                        </span>
                      );
                    })
                  : (['triangle', 'circle', 'cross', 'square'] as const).map(
                      (sym, idx) => {
                        const active = activeSymbolIdx === idx;
                        return (
                          <span
                            key={sym}
                            className={`transition-all duration-200 ${
                              active
                                ? 'text-white scale-125 drop-shadow-[0_0_10px_rgba(255,255,255,0.85)]'
                                : 'text-white/30 scale-100'
                            }`}
                          >
                            <PlayStationGlyph kind={sym} className="w-4 h-4 sm:w-5 sm:h-5" />
                          </span>
                        );
                      },
                    )}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 6: ACTIVE PLAYABLE GAME INSIDE CONSOLE */}
        {phase === 'PLAYING_GAME' && (
          <div className="relative z-10 w-full h-full flex flex-col bg-transparent">
            {/* Slim Quick-Action Console Header */}
            <div
              className={`shrink-0 h-12 px-3 sm:px-5 border-b backdrop-blur-md flex items-center justify-between gap-2 ${
                isDbox
                  ? 'border-[#5dc21e]/25 bg-[#0b120b]/85'
                  : 'border-white/10 bg-black/45'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    playPs5Chime('hover');
                    setPhase('HOME');
                  }}
                  className={`h-8 px-3 border text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isDbox
                      ? 'rounded-md bg-[#107C10]/80 hover:bg-[#107C10] border-[#5dc21e]/50'
                      : 'rounded-full bg-white/[0.1] hover:bg-white/[0.2] border-white/15'
                  }`}
                >
                  {isDbox ? (
                    <DBoxEmblem className="w-4 h-4" variant="white" />
                  ) : (
                    <ArrowLeft className="w-3.5 h-3.5" />
                  )}
                  <span>{isDbox ? 'DBox Home' : 'PS5 Home'}</span>
                </button>
                <span className="text-xs sm:text-sm font-semibold text-white truncate">
                  {selectedGame.title}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {userCheatTokens > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!onOpenCheatMenu) return;
                      if (typeof document !== 'undefined' && document.fullscreenElement) {
                        void document.exitFullscreen?.().catch(() => {});
                      }
                      setExpandedFullscreen(false);
                      onOpenCheatMenu();
                    }}
                    title={
                      onOpenCheatMenu
                        ? 'Cheat Token — Open Cheat Menu'
                        : 'Cheat Token'
                    }
                    className={`h-8 px-2.5 rounded-full bg-amber-500/15 border border-amber-400/35 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 tabular-nums ${
                      onOpenCheatMenu
                        ? 'hover:bg-amber-500/25 cursor-pointer transition-colors'
                        : ''
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>×{userCheatTokens.toLocaleString()}</span>
                  </button>
                )}

                <span className="h-8 px-2.5 rounded-full bg-white/[0.06] border border-white/10 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums">
                  <img
                    src="/stars.png"
                    alt=""
                    className="w-3.5 h-3.5 object-contain"
                  />
                  <span>{userStars.toLocaleString()}</span>
                </span>

                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2
                      className={`w-3.5 h-3.5 ${isDbox ? 'text-[#5dc21e]' : 'text-sky-300'}`}
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  title={expandedFullscreen ? 'Exit Full Screen' : 'Full Screen'}
                  className="h-8 px-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {expandedFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {bannerMsg && (
              <div
                className={`shrink-0 mx-4 mt-3 rounded-xl border px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 ${
                  bannerMsg.isError
                    ? 'bg-rose-500/15 border-rose-400/30 text-rose-100'
                    : isDbox
                      ? 'bg-[#107C10]/20 border-[#5dc21e]/40 text-emerald-100'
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

            {/* Game Stage centered over live Console background */}
            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 flex flex-col">
              <div
                className={`my-auto w-full mx-auto border shadow-[0_24px_80px_rgba(0,0,0,0.45)] ${
                  isDbox
                    ? 'rounded-2xl border-[#5dc21e]/25'
                    : 'rounded-3xl border-white/10'
                } ${
                  selectedGame.id === 'backrooms'
                    ? 'max-w-5xl bg-black/55 p-3 sm:p-4'
                    : 'max-w-4xl bg-black/35 backdrop-blur-sm p-4 sm:p-6'
                }`}
              >
                {selectedGame.id === 'geometrydash' ? (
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
                ) : selectedGame.id === 'basketball' ? (
                  <BasketballGame
                    bestScore={stats.basketballBestScore}
                    bestStreak={stats.basketballBestStreak}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('basketball', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'pacman' ? (
                  <PacManGame
                    bestScore={stats.pacmanBestScore}
                    muted={muted}
                    onRunComplete={(score, runId) =>
                      handleRunComplete('pacman', score, runId)
                    }
                  />
                ) : selectedGame.id === 'tetris' ? (
                  <TetrisGame
                    bestScore={stats.tetrisBestScore}
                    muted={muted}
                    onRunComplete={(score, runId) =>
                      handleRunComplete('tetris', score, runId)
                    }
                  />
                ) : selectedGame.id === 'g2048' ? (
                  <Game2048
                    bestScore={stats.g2048BestScore}
                    muted={muted}
                    onRunComplete={(score, runId) =>
                      handleRunComplete('g2048', score, runId)
                    }
                  />
                ) : selectedGame.id === 'breakout' ? (
                  <BreakoutGame
                    bestScore={stats.breakoutBestScore}
                    muted={muted}
                    onRunComplete={(score, runId) =>
                      handleRunComplete('breakout', score, runId)
                    }
                  />
                ) : selectedGame.id === 'wordle' ? (
                  <WordleGame
                    bestStreak={stats.wordleBestStreak}
                    totalWins={stats.wordleWins}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('wordle', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'hangman' ? (
                  <HangmanGame
                    bestStreak={stats.hangmanBestStreak}
                    totalWins={stats.hangmanWins}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('hangman', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'minesweeper' ? (
                  <MinesweeperGame
                    totalWins={stats.minesweeperWins}
                    bestTimeSec={stats.minesweeperBestTimeSec}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('minesweeper', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'flappybird' ? (
                  <FlappyBirdGame
                    bestScore={stats.flappyBestScore}
                    userStars={userStars}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('flappybird', score, runId, meta)
                    }
                    onReviveWithStars={handleFlappyRevive}
                  />
                ) : selectedGame.id === 'stoptimer' ? (
                  <StopTimerGame
                    bestScore={stats.stopTimerBestScore}
                    exactHits={stats.stopTimerExactHits}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('stoptimer', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'mcwordle' ? (
                  <MinecraftWordleGame
                    bestStreak={stats.mcWordleBestStreak}
                    totalWins={stats.mcWordleWins}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('mcwordle', score, runId, meta)
                    }
                  />
                ) : selectedGame.id === 'backrooms' ? (
                  <BackroomsPsxGame
                    bestKeys={stats.backroomsBestKeys}
                    totalKeys={stats.backroomsKeysFound}
                    muted={muted}
                    onRunComplete={(score, runId, meta) =>
                      handleRunComplete('backrooms', score, runId, meta)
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
          </div>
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
