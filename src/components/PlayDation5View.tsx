import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import { AvatarMedia } from './ProfileMedia';

type Ps5Phase = 'BOOT_LOGO' | 'PROFILE_SELECT' | 'LOADING' | 'LOADED';

interface PlayDation5ViewProps {
  user: UserProfile;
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

function PlayStationGlyph({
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

function DualSenseBadge({ playerNum = 1 }: { playerNum?: number }) {
  return (
    <div className="inline-flex items-center gap-1.5 text-white/75">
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
      <span className="text-[11px] font-semibold tabular-nums text-white/80">
        {playerNum}
      </span>
    </div>
  );
}

function PlayDationEmblem({ className = 'w-20 h-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 140 100" fill="none" className={className} aria-hidden="true">
      {/* Standing P pillar */}
      <path
        d="M54 12V86L68 91V24C68 20.5 70.3 18.6 73.2 19.6C76.7 20.8 78.2 24.4 78.2 29.8V50.5C89.8 56 98 49.5 98 35.8C98 21 89.2 13 73.6 8.2C64.5 5.4 54 6.2 54 12Z"
        fill="currentColor"
      />
      {/* Left swept floor arc */}
      <path
        d="M49 69.5L23.5 78.5C15.5 81.4 13.8 86.2 20.4 89.2C27.5 92.4 38.6 91.8 48.2 88.2L49 87.9V78.8L38.2 82.8C34.2 84.3 30.8 83.9 29.6 82.3C28.5 80.9 30.6 79 34.8 77.4L49 72.3V69.5Z"
        fill="currentColor"
        opacity="0.95"
      />
      {/* Right swept floor arc */}
      <path
        d="M73 72.5L101.2 62.6C110.2 59.4 121.6 60.2 127.6 64.2C133.5 68.1 130.6 73.8 121.5 77.2L73 94.2V84.6L109.6 71.7C113.8 70.2 115.6 68.4 114.2 66.9C112.7 65.4 108.5 65.5 103.6 67.2L73 78.1V72.5Z"
        fill="currentColor"
        opacity="0.95"
      />
    </svg>
  );
}

function Ps5AmbientCanvas({ phase }: { phase: Ps5Phase }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<Ps5Phase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: DustParticle[] = Array.from({ length: 105 }, () => {
      const r = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.35) * 0.00018,
        vy: -(0.00012 + Math.random() * 0.00038),
        size: 0.7 + Math.random() * 2.4,
        alpha: 0.12 + Math.random() * 0.68,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.035,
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
      t += cur === 'LOADING' ? 0.022 : 0.011;

      const targetIntensity = cur === 'BOOT_LOGO' ? 0.48 : 1;
      bootFade += (targetIntensity - bootFade) * 0.035;

      // Base deep PS5 midnight gradient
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

      // Warm champagne-gold volumetric haze on right/upper center (iconic PS5 login look)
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
        `rgba(246, 194, 112, ${(0.14 * bootFade).toFixed(3)})`,
      );
      goldGlow.addColorStop(
        0.45,
        `rgba(186, 134, 62, ${(0.06 * bootFade).toFixed(3)})`,
      );
      goldGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = goldGlow;
      ctx.fillRect(0, 0, w, h);

      // PlayStation cobalt left sweep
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
        `rgba(0, 112, 209, ${(0.22 * bootFade).toFixed(3)})`,
      );
      blueGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = blueGlow;
      ctx.fillRect(0, 0, w, h);

      // Flowing translucent PS5 silk wave curves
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
            : `rgba(54, 145, 255, ${(0.03 * bootFade).toFixed(3)})`;
        ctx.fill();
      }

      // Golden & sapphire bokeh stardust particles
      const speedMult = cur === 'LOADING' ? 2.1 : cur === 'BOOT_LOGO' ? 1.45 : 1;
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

        const color =
          p.hue === 'gold'
            ? `rgba(255, 214, 132, ${alpha.toFixed(3)})`
            : p.hue === 'blue'
              ? `rgba(116, 188, 255, ${alpha.toFixed(3)})`
              : `rgba(255, 255, 255, ${alpha.toFixed(3)})`;

        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, radius * 2.2), 0, Math.PI * 2);
        ctx.fillStyle =
          p.hue === 'gold'
            ? `rgba(255, 198, 102, ${(alpha * 0.24).toFixed(3)})`
            : `rgba(90, 170, 255, ${(alpha * 0.2).toFixed(3)})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.5, radius), 0, Math.PI * 2);
        ctx.fillStyle = color;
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

export function PlayDation5View({ user }: PlayDation5ViewProps) {
  const [phase, setPhase] = useState<Ps5Phase>('BOOT_LOGO');
  const [bootVisible, setBootVisible] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bootNonce, setBootNonce] = useState(0);
  const [activeSymbolIdx, setActiveSymbolIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const displayName = (user.displayName || user.username || 'Player').trim();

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
    (kind: 'boot' | 'hover' | 'confirm' | 'loaded') => {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        if (kind === 'hover') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1040, now);
          osc.frequency.exponentialRampToValueAtTime(1280, now + 0.04);
          gain.gain.setValueAtTime(0.035, now);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.065);
          return;
        }

        if (kind === 'confirm') {
          // Signature PlayStation warm two-note crystalline confirm chime
          const notes = [587.33, 880]; // D5 -> A5
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.095;
            osc.frequency.setValueAtTime(freq, t0);
            gain.gain.setValueAtTime(0.001, t0);
            gain.gain.linearRampToValueAtTime(0.09, t0 + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.68);
          });
          return;
        }

        if (kind === 'boot') {
          // Warm PS5 startup ambient pad chord (C#m9 shimmer)
          const freqs = [138.59, 207.65, 329.63, 415.3, 622.25];
          freqs.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = i < 2 ? 'sine' : 'triangle';
            const start = now + i * 0.07;
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(0.045 / (1 + i * 0.25), start + 0.45);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 2.35);
          });
          return;
        }

        // Loaded arrival swell
        const freqs = [220, 329.63, 493.88, 659.25];
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + i * 0.045;
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.038, start + 0.22);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 1.55);
        });
      } catch {
        // Ignore audio errors
      }
    },
    [ensureAudioCtx],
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
    }, 2700);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [bootNonce, phase, playPs5Chime]);

  // Loading timer & symbol cycle: LOADING -> LOADED
  useEffect(() => {
    if (phase !== 'LOADING') return;
    const symTimer = window.setInterval(() => {
      setActiveSymbolIdx((prev) => (prev + 1) % 4);
    }, 280);
    const doneTimer = window.setTimeout(() => {
      playPs5Chime('loaded');
      setPhase('LOADED');
    }, 2700);
    return () => {
      window.clearInterval(symTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase, playPs5Chime]);

  const handleSelectProfile = useCallback(() => {
    if (phase !== 'PROFILE_SELECT') return;
    setActiveSymbolIdx(0);
    playPs5Chime('confirm');
    setPhase('LOADING');
  }, [phase, playPs5Chime]);

  const handleRestartBoot = useCallback(() => {
    setPhase('BOOT_LOGO');
    setBootNonce((n) => n + 1);
  }, []);

  // Keyboard support (Enter / Space selects profile, R restarts boot)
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
      if (phase === 'PROFILE_SELECT' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleSelectProfile();
      } else if (phase === 'BOOT_LOGO' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setPhase('PROFILE_SELECT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectProfile, phase]);

  // Fullscreen sync
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await stageRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded iframes
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Slim Console Bezel Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#00439c]/30 border border-[#4da6ff]/30 flex items-center justify-center text-white shrink-0">
            <PlayDationEmblem className="w-6 h-4" />
          </div>
          <div className="min-w-0">
            <h1
              className="text-lg sm:text-xl font-bold tracking-tight text-white truncate"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              PlayDation 5
            </h1>
            <p className="text-xs text-white/55 truncate">
              Console boot &amp; profile sign-in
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
              <Volume2 className="w-3.5 h-3.5 text-sky-300" />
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
            className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Exit Full' : 'Fullscreen'}
            </span>
          </button>
        </div>
      </div>

      {/* 16:9 PlayStation 5 Output Viewport */}
      <div
        ref={stageRef}
        onClick={() => {
          void ensureAudioCtx();
        }}
        className="relative w-full aspect-video min-h-[380px] rounded-2xl overflow-hidden border border-white/15 bg-black shadow-[0_24px_70px_rgba(0,0,0,0.75)] select-none"
      >
        <Ps5AmbientCanvas phase={phase} />

        {/* Subtle PS5 curved top edge reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/[0.03] to-transparent"
        />

        {/* PHASE 1: COLD BOOT LOGO */}
        {phase === 'BOOT_LOGO' && (
          <div
            className={`relative z-10 w-full h-full flex flex-col items-center justify-center px-6 text-center transition-all duration-700 ease-out ${
              bootVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
          >
            <div className="flex flex-col items-center gap-4">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute w-36 h-36 rounded-full bg-amber-300/10 blur-2xl"
                />
                <PlayDationEmblem className="w-24 h-18 sm:w-28 sm:h-20 text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.35)]" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xl sm:text-2xl font-light tracking-[0.22em] text-white uppercase">
                  PlayDation 5
                </div>
                <div className="h-[1px] w-36 mx-auto bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhase('PROFILE_SELECT')}
              className="absolute bottom-5 right-6 text-[11px] font-medium text-white/45 hover:text-white/85 transition-colors cursor-pointer"
            >
              Skip
            </button>
          </div>
        )}

        {/* PHASE 2: WHO'S USING THIS CONTROLLER? (PS5 PROFILE SELECT) */}
        {phase === 'PROFILE_SELECT' && (
          <div className="relative z-10 w-full h-full flex flex-col justify-between px-6 sm:px-12 py-6 sm:py-8">
            {/* Top PS5 Status Strip */}
            <div className="flex items-center justify-between text-white/80">
              <div className="flex items-center gap-2 text-xs font-light tracking-wide text-white/60">
                <PlayDationEmblem className="w-5 h-4 text-white/80" />
                <span>PlayDation 5</span>
              </div>
              <div className="flex items-center gap-4 text-xs sm:text-sm font-light tabular-nums text-white/85">
                <DualSenseBadge playerNum={1} />
                <span>{clockText}</span>
              </div>
            </div>

            {/* Center PS5 Login Heading + Single User Tile */}
            <div className="flex flex-col items-center justify-center gap-7 sm:gap-9 my-auto">
              <div className="text-center space-y-1.5">
                <h2 className="text-2xl sm:text-4xl font-light tracking-tight text-white/95">
                  Who&apos;s using this controller?
                </h2>
                <p className="text-xs sm:text-sm font-light text-white/55">
                  Select your profile to load PlayDation 5
                </p>
              </div>

              {/* PS5 Single Profile Card — purely your PFP and username */}
              <button
                type="button"
                onMouseEnter={() => playPs5Chime('hover')}
                onFocus={() => playPs5Chime('hover')}
                onClick={handleSelectProfile}
                className="group relative flex flex-col items-center gap-3.5 px-7 py-6 sm:px-9 sm:py-7 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border-2 border-white/90 shadow-[0_0_38px_rgba(120,185,255,0.28),inset_0_1px_0_rgba(255,255,255,0.25)] transition-all duration-200 hover:scale-[1.03] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300/60 cursor-pointer"
              >
                {/* Soft outer PS5 selection glow */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-[18px] border border-sky-300/35 opacity-75 group-hover:opacity-100 transition-opacity"
                />

                {/* PFP */}
                <div className="relative rounded-full p-1 bg-gradient-to-b from-white/85 via-white/35 to-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
                  <AvatarMedia
                    avatarUrl={user.avatarUrl}
                    avatarColor={user.avatarColor}
                    avatarCrop={user.avatarCrop}
                    sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                    logoClass="w-16 h-16"
                  />
                </div>

                {/* Username */}
                <span className="text-base sm:text-lg font-medium tracking-tight text-white max-w-[200px] truncate">
                  {displayName}
                </span>

                <DualSenseBadge playerNum={1} />
              </button>
            </div>

            {/* Bottom PlayStation Control Prompt */}
            <div className="flex items-center justify-between text-xs text-white/70">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full border border-white/65 flex items-center justify-center text-white">
                    <PlayStationGlyph kind="cross" className="w-3 h-3" />
                  </span>
                  <span className="font-light">Sign In</span>
                </span>
              </div>

              <button
                type="button"
                onClick={handleRestartBoot}
                className="inline-flex items-center gap-1.5 text-white/60 hover:text-white transition-colors cursor-pointer"
              >
                <span className="px-1.5 py-0.5 rounded border border-white/40 text-[10px] font-medium tracking-wider">
                  OPTIONS
                </span>
                <span className="font-light">Reboot</span>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 3: PS5 LOADING SEQUENCE */}
        {phase === 'LOADING' && (
          <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-6 text-center">
            <div className="flex flex-col items-center gap-6">
              {/* Spinning PS5 blue/white dual-ring around PFP */}
              <div className="relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-[2.5px] border-white/12"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-[2.5px] border-transparent border-t-white border-r-sky-400 animate-spin"
                  style={{ animationDuration: '1.1s' }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-2 rounded-full border border-amber-200/25"
                />
                <AvatarMedia
                  avatarUrl={user.avatarUrl}
                  avatarColor={user.avatarColor}
                  avatarCrop={user.avatarCrop}
                  sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                  logoClass="w-16 h-16"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xl sm:text-2xl font-light tracking-tight text-white">
                  {displayName}
                </div>
                <div className="text-xs sm:text-sm font-light text-white/65 tracking-wide">
                  Logging in to PlayDation 5...
                </div>
              </div>

              {/* Iconic PlayStation 4-symbol sequential loader */}
              <div className="flex items-center gap-4 pt-1" aria-label="Loading">
                {(['triangle', 'circle', 'cross', 'square'] as const).map(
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

        {/* PHASE 4: LOADED PLAYDATION 5 SHELL (EMPTY FOR NOW) */}
        {phase === 'LOADED' && (
          <div className="relative z-10 w-full h-full flex flex-col justify-between px-6 sm:px-10 py-5 sm:py-7">
            {/* Authentic PS5 Top-Right Signed-In Bar */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white/80">
                <PlayDationEmblem className="w-6 h-4 text-white" />
                <span className="text-sm font-light tracking-wide text-white/90">
                  PlayDation 5
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-full p-[1.5px] bg-white/75">
                    <AvatarMedia
                      avatarUrl={user.avatarUrl}
                      avatarColor={user.avatarColor}
                      avatarCrop={user.avatarCrop}
                      sizeClass="w-7 h-7"
                      logoClass="w-5 h-5"
                    />
                  </div>
                  <span className="text-xs sm:text-sm font-medium text-white max-w-[140px] truncate">
                    {displayName}
                  </span>
                </div>
                <DualSenseBadge playerNum={1} />
                <span className="text-xs sm:text-sm font-light tabular-nums text-white/85">
                  {clockText}
                </span>
              </div>
            </div>

            {/* Quiet Loaded State */}
            <div className="my-auto flex flex-col items-center justify-center text-center gap-4">
              <PlayDationEmblem className="w-16 h-12 text-white/90 drop-shadow-[0_0_20px_rgba(255,255,255,0.25)]" />
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-light tracking-tight text-white">
                  Welcome back, {displayName}
                </h2>
                <p className="text-xs sm:text-sm font-light text-white/55">
                  PlayDation 5 loaded · Nothing else here yet
                </p>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playPs5Chime('hover');
                    setPhase('PROFILE_SELECT');
                  }}
                  className="h-9 px-4 rounded-full bg-white text-black text-xs font-semibold hover:bg-white/90 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Switch Profile
                </button>
                <button
                  type="button"
                  onClick={handleRestartBoot}
                  className="h-9 px-4 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/20 text-xs font-medium text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Replay Boot
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-light text-white/45">
              <span>PlayDation 5</span>
              <span>{displayName}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
