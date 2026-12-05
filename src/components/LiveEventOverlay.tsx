import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  FastForward,
  Gamepad2,
  Hash,
  Mic,
  Palette,
  Radio,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  LIVE_EVENT_DURATION_SEC,
  LIVE_EVENT_SHATTER_IMAGE_URL,
  isLiveEventDeveloper,
  markLiveEventNonceCompleted,
  type LiveEventSnapshot,
} from '../lib/liveEvent';
import { LiveEventThreeFinale } from './LiveEventThreeFinale';
import type { UserProfile } from '../lib/storage';

interface LiveEventOverlayProps {
  liveState: LiveEventSnapshot;
  currentUser: UserProfile | null;
  muted: boolean;
  onToggleMute: () => void;
  onUnlockAudio?: () => void;
}

interface ShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  alpha: number;
  color: string;
}

interface FractureLine {
  pts: Array<{ x: number; y: number }>;
  width: number;
}

function getActLabel(sec: number): string {
  if (sec < 16) return 'ACT I · THE BREACH';
  if (sec < 82) return 'ACT II · BEFORE ALL OF THIS';
  if (sec < 132) return 'ACT III · LOOK AT THE SITE NOW';
  if (sec < 184) return 'ACT IV · THE FUTURE OF TALKY 3';
  return 'FINALE · THANK YOU';
}

export function LiveEventOverlay({
  liveState,
  currentUser,
  muted,
  onToggleMute,
  onUnlockAudio,
}: LiveEventOverlayProps) {
  const isLive = liveState.phase === 'live';
  const isDev = isLiveEventDeveloper(currentUser);
  const totalSec = liveState.config?.eventDurationSec ?? LIVE_EVENT_DURATION_SEC;

  // Developer can preview/scrub offset locally during testing without shifting everyone else
  const [devTimeOffsetSec, setDevTimeOffsetSec] = useState(0);
  useEffect(() => {
    setDevTimeOffsetSec(0);
  }, [liveState.config?.nonce]);

  const rawElapsed = liveState.elapsedSinceZeroSec;
  const elapsedSec = Math.min(totalSec, Math.max(0, rawElapsed + devTimeOffsetSec));

  const [audioBlocked, setAudioBlocked] = useState(false);
  const [shatterImgFailed, setShatterImgFailed] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeAudioElsRef = useRef<HTMLAudioElement[]>([]);
  const firedCuesRef = useRef<Set<string>>(new Set());
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const elapsedRef = useRef(elapsedSec);
  elapsedRef.current = elapsedSec;

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  );

  // Reset fired cues when a new event nonce begins
  useEffect(() => {
    firedCuesRef.current.clear();
  }, [liveState.config?.nonce]);

  const stopAllAudio = useCallback(() => {
    for (const el of activeAudioElsRef.current) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    activeAudioElsRef.current = [];
  }, []);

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
        audioCtxRef.current
          .resume()
          .then(() => setAudioBlocked(false))
          .catch(() => setAudioBlocked(true));
      }
      if (audioCtxRef.current.state === 'suspended') {
        setAudioBlocked(true);
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const playSfx = useCallback((src: string, volume = 0.85, rate = 1) => {
    if (mutedRef.current || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(src);
      el.volume = Math.max(0, Math.min(1, volume));
      el.playbackRate = rate;
      activeAudioElsRef.current.push(el);
      el.play()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    } catch {
      // Ignore
    }
  }, []);

  const playSynthChord = useCallback(
    (freqs: number[], durationSec = 4.2, gainPeak = 0.08, type: OscillatorType = 'triangle') => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state === 'suspended') return;
      try {
        const now = ctx.currentTime;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + durationSec);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.001, now);
        master.gain.linearRampToValueAtTime(gainPeak, now + 0.65);
        master.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

        filter.connect(master);
        master.connect(ctx.destination);

        for (const freq of freqs) {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.setValueAtTime(freq, now);
          osc.connect(filter);
          osc.start(now);
          osc.stop(now + durationSec + 0.05);
        }
      } catch {
        // Ignore synth errors
      }
    },
    [ensureAudioCtx],
  );

  const handleUnlockAudio = useCallback(() => {
    if (mutedRef.current) {
      onToggleMute();
    }
    onUnlockAudio?.();
    const ctx = ensureAudioCtx();
    if (ctx) {
      void ctx.resume().then(() => setAudioBlocked(false)).catch(() => {});
    }
    setAudioBlocked(false);
  }, [ensureAudioCtx, onToggleMute, onUnlockAudio]);

  // Trigger synchronized audio cues at timeline milestones
  useEffect(() => {
    if (!isLive) {
      stopAllAudio();
      return;
    }

    const fireOnce = (key: string, minSec: number, maxLateSec: number, fn: () => void) => {
      if (firedCuesRef.current.has(key)) return;
      if (elapsedSec >= minSec && elapsedSec <= minSec + maxLateSec) {
        firedCuesRef.current.add(key);
        fn();
      } else if (elapsedSec > minSec + maxLateSec) {
        firedCuesRef.current.add(key);
      }
    };

    fireOnce('earthquake-rumble', 0.5, 4, () => {
      playSfx('/assets/cheat-token/earthquake.ogg', 0.45, 0.92);
    });
    fireOnce('crack-1', 2.2, 2.5, () => {
      playSfx('/assets/cheat-token/crack.wav', 0.95, 0.95);
    });
    fireOnce('crack-2', 4.3, 2.5, () => {
      playSfx('/assets/cheat-token/crack.wav', 1, 0.85);
    });
    fireOnce('explosion', 6.2, 2.5, () => {
      playSfx('/assets/cheat-token/explosion.ogg', 1, 1);
      playSfx('/assets/cheat-token/earthquake.ogg', 0.9, 1);
    });

    // Act 2 Warm Nostalgic Synth Progression
    fireOnce('act2-c1', 16, 4, () => playSynthChord([220, 261.63, 329.63, 392], 9, 0.075));
    fireOnce('act2-c2', 25, 4, () => playSynthChord([174.61, 220, 261.63, 329.63], 9.5, 0.075));
    fireOnce('act2-c3', 35, 4, () => playSynthChord([196, 246.94, 293.66, 392], 9.5, 0.075));
    fireOnce('act2-c4', 45, 4, () => playSynthChord([220, 261.63, 329.63, 440], 9.5, 0.08));
    fireOnce('act2-c5', 55, 4, () => playSynthChord([174.61, 261.63, 349.23, 440], 9.5, 0.08));
    fireOnce('act2-c6', 65, 4, () => playSynthChord([261.63, 329.63, 392, 493.88], 10, 0.085));

    // Act 3 Talky 3 Drop & Showcase Pulse
    fireOnce('act3-drop', 82, 3, () => {
      playSfx('/assets/cheat-token/crack.wav', 0.4, 0.72);
      playSynthChord([130.81, 261.63, 329.63, 392, 523.25], 11, 0.11, 'sawtooth');
    });
    fireOnce('act3-b1', 94, 4, () => playSynthChord([220, 329.63, 440, 523.25], 10, 0.09));
    fireOnce('act3-b2', 105, 4, () => playSynthChord([196, 293.66, 392, 493.88], 10, 0.09));
    fireOnce('act3-b3', 116, 4, () => playSynthChord([174.61, 261.63, 349.23, 440], 11, 0.095));

    // Act 4 Emotional Three.js Cosmic Finale
    fireOnce('act4-start', 132, 4, () =>
      playSynthChord([130.81, 196, 261.63, 329.63, 392, 523.25], 14, 0.105),
    );
    fireOnce('act4-future', 152, 4, () =>
      playSynthChord([146.83, 220, 293.66, 349.23, 440, 587.33], 15, 0.11),
    );
    fireOnce('act4-crescendo', 174, 3, () => {
      playSfx('/assets/cheat-token/explosion.ogg', 0.45, 0.8);
      playSynthChord([261.63, 329.63, 392, 523.25, 659.25], 12, 0.125);
    });
  }, [elapsedSec, isLive, playSfx, playSynthChord, stopAllAudio]);

  useEffect(() => {
    if (muted) {
      stopAllAudio();
    }
  }, [muted, stopAllAudio]);

  // Complete cleanly once timeline reaches end
  useEffect(() => {
    if (!isLive || !liveState.config?.nonce) return;
    if (elapsedSec >= totalSec) {
      stopAllAudio();
      markLiveEventNonceCompleted(liveState.config.nonce);
    }
  }, [elapsedSec, isLive, liveState.config?.nonce, stopAllAudio, totalSec]);

  // High-FPS Canvas 2D Fracture Veins + Explosion Shards + Screen Shake Driver for Act 1 (0s - 13s)
  useEffect(() => {
    if (!isLive) return;
    const canvas = fxCanvasRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !stage) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-generate crisp radiating crack veins around screen center
    const fractures: FractureLine[] = [];
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy) * 1.15;
    for (let i = 0; i < 18; i++) {
      let a = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      let px = cx;
      let py = cy;
      let dist = 0;
      const pts = [{ x: px, y: py }];
      while (dist < maxR) {
        a += (Math.random() - 0.5) * 0.45;
        const step = 22 + Math.random() * 28;
        px += Math.cos(a) * step;
        py += Math.sin(a) * step;
        dist += step;
        pts.push({ x: px, y: py });
      }
      fractures.push({ pts, width: 1.5 + Math.random() * 2.2 });
    }

    // Generate burst glass shards
    const shards: ShardParticle[] = [];
    for (let i = 0; i < 130; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 280 + Math.random() * 980;
      shards.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5 + Math.random() * 14,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
        alpha: 0.75 + Math.random() * 0.25,
        color: Math.random() > 0.3 ? '#ffffff' : '#bae6fd',
      });
    }

    let rafId = 0;
    const tick = () => {
      rafId = window.requestAnimationFrame(tick);
      const sec = elapsedRef.current;

      ctx.clearRect(0, 0, width, height);

      // Screen shake during crack & explosion (2.2s -> 12.2s)
      if (!prefersReducedMotion && sec >= 2.2 && sec < 12.3) {
        let mag = 0;
        if (sec < 6.2) {
          mag = sec >= 4.3 ? 12 : 6;
          // Decay quickly after each crack
          const sinceHit = sec >= 4.3 ? sec - 4.3 : sec - 2.2;
          mag *= Math.max(0.18, Math.exp(-sinceHit * 2.2));
        } else {
          // Huge explosion shake decaying across 6s
          const tExp = (sec - 6.2) / 6.0;
          mag = 34 * Math.pow(Math.max(0, 1 - tExp), 1.6);
        }
        const sx = (Math.random() - 0.5) * 2 * mag;
        const sy = (Math.random() - 0.5) * 2 * mag;
        const rot = (Math.random() - 0.5) * (mag * 0.08);
        stage.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
      } else if (stage.style.transform) {
        stage.style.transform = '';
      }

      // Draw glowing fracture lines (2.2s -> 12.2s)
      if (sec >= 2.2 && sec < 12.4) {
        const crackReveal = Math.min(1, (sec - 2.2) / 0.55);
        const fade = sec > 10.5 ? Math.max(0, 1 - (sec - 10.5) / 1.9) : 1;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.72 * fade})`;
        ctx.shadowColor = 'rgba(186, 230, 253, 0.9)';
        ctx.shadowBlur = 10;
        ctx.lineCap = 'round';
        for (const f of fractures) {
          const count = Math.floor(f.pts.length * crackReveal);
          if (count < 2) continue;
          ctx.lineWidth = f.width;
          ctx.beginPath();
          ctx.moveTo(f.pts[0].x, f.pts[0].y);
          for (let i = 1; i < count; i++) {
            ctx.lineTo(f.pts[i].x, f.pts[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw outward shattering glass shards & shockwave (6.2s -> 12.2s)
      if (sec >= 6.2 && sec < 12.4) {
        const bt = sec - 6.2;
        const shockR = bt * Math.hypot(width, height) * 0.9;
        const shockAlpha = Math.max(0, 1 - bt * 0.75);
        if (shockAlpha > 0.01) {
          ctx.save();
          ctx.strokeStyle = `rgba(255,255,255,${shockAlpha})`;
          ctx.lineWidth = 18 * shockAlpha;
          ctx.beginPath();
          ctx.arc(width / 2, height / 2, shockR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const shardFade = Math.max(0, 1 - bt / 4.2);
        if (shardFade > 0.01) {
          ctx.save();
          for (const s of shards) {
            const px = width / 2 + s.vx * bt * 0.45;
            const py = height / 2 + s.vy * bt * 0.45 + 140 * bt * bt;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(s.rot + s.vRot * bt);
            ctx.globalAlpha = s.alpha * shardFade;
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.moveTo(0, -s.size);
            ctx.lineTo(s.size * 0.7, s.size * 0.6);
            ctx.lineTo(-s.size * 0.5, s.size * 0.8);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (stage) stage.style.transform = '';
    };
  }, [isLive, prefersReducedMotion]);

  if (!isLive || typeof document === 'undefined') return null;

  // Determine exact Act & sub-scene
  const isAct1 = elapsedSec < 16;
  const isBlackout = elapsedSec >= 12.2 && elapsedSec < 16;
  const isCracked = elapsedSec >= 2.2 && elapsedSec < 12.6;
  const isExploding = elapsedSec >= 6.2 && elapsedSec < 12.5;
  const explosionFlashOpacity =
    elapsedSec >= 6.2 && elapsedSec < 7.6
      ? Math.pow(Math.max(0, 1 - (elapsedSec - 6.2) / 1.4), 2.2)
      : 0;

  const isAct2 = elapsedSec >= 16 && elapsedSec < 82;
  const isAct3 = elapsedSec >= 82 && elapsedSec < 132;
  const isAct4 = elapsedSec >= 132 && elapsedSec < 184;
  const isAct5 = elapsedSec >= 184;

  const act4Intensity = isAct4 ? Math.min(1, Math.max(0, (elapsedSec - 132) / 50)) : 0;
  const supernovaFlash =
    elapsedSec >= 179.5 && elapsedSec < 185
      ? Math.max(0, 1 - Math.abs(elapsedSec - 182.5) / 2.6)
      : 0;

  const actLabel = getActLabel(elapsedSec);
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Talky 3 Global Live Event"
      className={`fixed inset-0 z-[9800] overflow-hidden select-none ${
        isAct1 && !isBlackout ? 'bg-transparent' : 'bg-[#030305]'
      }`}
    >
      {/* Top thin cinematic progress bar */}
      <div className="fixed top-0 inset-x-0 z-[9950] h-[2px] bg-white/10 pointer-events-none">
        <div
          className="h-full bg-white transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Top HUD Controls: Act label + Sound Unlock/Mute + Dev Testing Controls */}
      <div className="fixed top-3 inset-x-4 z-[9960] flex items-center justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <span
            className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.26em] text-white/65"
            style={{
              fontFamily: 'var(--font-display)',
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            {actLabel}
          </span>
          {isDev && (
            <div className="flex items-center gap-1.5 ml-2">
              <button
                type="button"
                onClick={() => setDevTimeOffsetSec((prev) => prev + 15)}
                className="h-7 px-2.5 rounded-md bg-black/75 hover:bg-white text-white hover:text-black border border-white/20 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Developer Preview: Skip +15 seconds"
              >
                <FastForward className="w-3 h-3" />
                <span>+15s</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (liveState.config?.nonce) {
                    stopAllAudio();
                    markLiveEventNonceCompleted(liveState.config.nonce);
                  }
                }}
                className="h-7 px-2.5 rounded-md bg-black/75 hover:bg-white text-white hover:text-black border border-white/20 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title="Developer Preview: End Event"
              >
                <X className="w-3 h-3" />
                <span>End</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {(audioBlocked || muted) && (
            <button
              type="button"
              onClick={handleUnlockAudio}
              className="h-8 px-3 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Enable Event Audio</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Live Event' : 'Mute Live Event'}
            className="w-8 h-8 rounded-lg bg-black/65 hover:bg-black/90 border border-white/15 text-white/80 flex items-center justify-center cursor-pointer transition-colors"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Main Animated Stage */}
      <div
        ref={stageRef}
        className="relative w-screen h-screen overflow-hidden will-change-transform"
      >
        {/* ACT 1: Starts right on the Server Screen -> Vecteezy Glass Crack -> Shake & Explosion -> Pitch Black */}
        {isAct1 && (
          <div className="absolute inset-0">
            {/* If user is on Home/Login (not signed in on #/app), show a realistic live Server Screen frame underneath */}
            {!currentUser && (
              <div className="absolute inset-0 bg-[#070709] flex items-center justify-center p-4">
                <div className="w-full max-w-5xl h-[80vh] rounded-2xl border border-white/10 bg-[#0b0b0e] overflow-hidden grid grid-cols-[64px_220px_1fr] shadow-2xl">
                  <div className="bg-[#070709] border-r border-white/[0.06] flex flex-col items-center py-4 gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white text-black font-black flex items-center justify-center text-sm">
                      HQ
                    </div>
                    <div className="w-10 h-10 rounded-full bg-white/10" />
                    <div className="w-10 h-10 rounded-full bg-white/10" />
                  </div>
                  <div className="border-r border-white/[0.06] p-3 space-y-2">
                    <div className="text-xs font-bold text-white uppercase tracking-wider px-2 pb-2 border-b border-white/[0.06]">
                      Talky HQ
                    </div>
                    {['# announcements', '# general', '# showcase', '🔊 Main Stage'].map(
                      (ch) => (
                        <div
                          key={ch}
                          className="px-2.5 py-1.5 rounded-lg text-xs text-white/70 bg-white/[0.03]"
                        >
                          {ch}
                        </div>
                      ),
                    )}
                  </div>
                  <div className="p-6 flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="text-sm font-semibold text-white">
                        # general
                      </div>
                      <div className="text-xs text-white/60">
                        Everyone is gathered in the server waiting for 00:00...
                      </div>
                    </div>
                    <div className="h-10 rounded-xl border border-white/10 bg-white/[0.03] px-4 flex items-center text-xs text-white/40">
                      Message #general
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Subtle warning glitch lines just before first crack (0.8s - 2.2s) */}
            {elapsedSec >= 0.8 && elapsedSec < 2.2 && (
              <div className="absolute inset-0 pointer-events-none bg-white/[0.03] animate-pulse" />
            )}

            {/* EXACT VECTEEZY SHATTERED GLASS IMAGE OVER THE SERVER SCREEN */}
            {isCracked && !shatterImgFailed && (
              <img
                src={LIVE_EVENT_SHATTER_IMAGE_URL}
                alt="Screen Shattered"
                referrerPolicy="no-referrer"
                onError={() => setShatterImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none mix-blend-screen z-[4]"
                style={{
                  transform:
                    elapsedSec >= 4.3 ? 'scale(1.06)' : 'scale(1.0)',
                  opacity: isExploding
                    ? Math.max(0.25, 1 - (elapsedSec - 6.2) / 5.5)
                    : 0.96,
                  transition: 'transform 160ms ease-out',
                }}
              />
            )}

            {/* Canvas 2D Fracture Veins & Exploding Glass Shards */}
            <canvas
              ref={fxCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none z-[6]"
            />

            {/* Explosion Flash */}
            {explosionFlashOpacity > 0 && (
              <div
                className="absolute inset-0 bg-white pointer-events-none z-[10]"
                style={{ opacity: explosionFlashOpacity }}
              />
            )}

            {/* Blackout Cut */}
            {isBlackout && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black z-[12] flex items-center justify-center p-6"
              >
                <p className="text-xs sm:text-sm uppercase tracking-[0.34em] text-white/45 text-center">
                  Signal Lost
                </p>
              </motion.div>
            )}
          </div>
        )}

        {/* ACT 2: Retro Eras & Creator Story ("What the site used to look like...") */}
        {isAct2 && <Act2RetroMuseum elapsedSec={elapsedSec} />}

        {/* ACT 3: "Now After Many Countless Days... Talky 3 — Look At The Site Now!" */}
        {isAct3 && <Act3TalkyNowShowcase elapsedSec={elapsedSec} />}

        {/* ACT 4: Three.js 3D Monolith & Cosmic Future Finale */}
        {isAct4 && (
          <div className="relative w-full h-full bg-[#030306]">
            <LiveEventThreeFinale intensity={act4Intensity} />
            <Act4DialogueOverlay elapsedSec={elapsedSec} />
            {supernovaFlash > 0 && (
              <div
                className="absolute inset-0 bg-white pointer-events-none z-[30]"
                style={{ opacity: supernovaFlash }}
              />
            )}
          </div>
        )}

        {/* ACT 5: Grand Curtain Call & Return to Talky 3 */}
        {isAct5 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.1 }}
            className="relative w-full h-full bg-[#040406] flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="max-w-2xl space-y-6">
              <div className="text-[11px] font-bold uppercase tracking-[0.32em] text-white/50">
                Talky 3 Live Event Complete
              </div>
              <h1
                className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                THANK YOU FOR BEING HERE.
              </h1>
              <p className="text-sm sm:text-base text-white/70 max-w-lg mx-auto leading-relaxed">
                From Boblox to Yapcord to Talky 1, v1.2, 2, 2.5, and now Talky 3 — the next chapter starts right now.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (liveState.config?.nonce) {
                      stopAllAudio();
                      markLiveEventNonceCompleted(liveState.config.nonce);
                    }
                  }}
                  className="h-11 px-7 rounded-xl bg-white text-black hover:bg-white/90 text-sm font-bold tracking-wide cursor-pointer transition-colors"
                >
                  Return to Talky 3
                </button>
              </div>
              <p className="text-[11px] text-white/40 tabular-nums">
                Returning automatically in{' '}
                {Math.max(1, Math.ceil(totalSec - elapsedSec))}s
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ============================================================================
   ACT 2: RETRO ERA MUSEUM + MONOLOGUE (16s -> 82s)
   Shows what the site used to look like: simple, basic, barely any features
   ============================================================================ */
function Act2RetroMuseum({ elapsedSec }: { elapsedSec: number }) {
  type EraKey =
    | 'intro'
    | 'boblox'
    | 'yapcord'
    | 'talky1'
    | 'talky12'
    | 'talky2'
    | 'talky25';

  let era: EraKey = 'intro';
  let yearTag = 'MONTHS OF CODE';
  let eraTitle = 'BEFORE ANY OF THIS';
  let dialogue =
    'During months of code... before servers, profiles, minigames, or glowing glass... it looked nothing like today.';

  if (elapsedSec >= 24 && elapsedSec < 34) {
    era = 'boblox';
    yearTag = 'ERA 01 · THE FIRST SPARK';
    eraTitle = 'BOBLOX';
    dialogue =
      'There was once Boblox. Simple, boxy, barely any features at all — just raw text inputs and an idea.';
  } else if (elapsedSec >= 34 && elapsedSec < 44) {
    era = 'yapcord';
    yearTag = 'ERA 02 · FIRST CHAT CLIENT';
    eraTitle = 'YAPCORD';
    dialogue =
      'Then came Yapcord — one hardcoded #general room, plain text lines, and late nights fixing bugs just to send a single message.';
  } else if (elapsedSec >= 44 && elapsedSec < 54) {
    era = 'talky1';
    yearTag = 'ERA 03 · FIRST REAL NAME';
    eraTitle = 'TALKY 1';
    dialogue =
      'Talky 1 — still basic, barely a handful of buttons, no accessories or games... yet real friends actually showed up.';
  } else if (elapsedSec >= 54 && elapsedSec < 63) {
    era = 'talky12';
    yearTag = 'ERA 04 · STEP BY STEP';
    eraTitle = 'TALKY v1.2';
    dialogue =
      'Talky v1.2 — tiny updates commit by commit. Online dots, small avatars, and the very first DMs.';
  } else if (elapsedSec >= 63 && elapsedSec < 72) {
    era = 'talky2';
    yearTag = 'ERA 05 · SERVERS BORN';
    eraTitle = 'TALKY 2';
    dialogue =
      'Talky 2 — real servers, roles, faster messaging, and watching strangers turn into a real community.';
  } else if (elapsedSec >= 72) {
    era = 'talky25';
    yearTag = 'ERA 06 · PUSHING LIMITS';
    eraTitle = 'TALKY 2.5';
    dialogue =
      'Talky 2.5 — badges, Vitro concepts, first minigames... pushing far past what a simple site was supposed to be.';
  }

  return (
    <div className="relative w-full h-full bg-[#040406] flex flex-col items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-4xl flex flex-col items-center gap-6 sm:gap-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={era}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.45 }}
            className="w-full flex flex-col items-center gap-5"
          >
            {/* Era Header */}
            <div className="text-center space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-[0.3em] text-white/50">
                {yearTag}
              </div>
              <h2
                className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {eraTitle}
              </h2>
            </div>

            {/* Authentic Historical UI Recreation Window */}
            {era === 'intro' ? (
              <div className="w-full max-w-2xl h-64 sm:h-72 rounded-xl border border-white/10 bg-[#08080b] flex flex-col items-center justify-center p-6 text-center">
                <div className="font-mono text-xs sm:text-sm text-white/55 space-y-2">
                  <div>&gt; git log --oneline --all</div>
                  <div className="text-white/35">01 · boblox_prototype.html</div>
                  <div className="text-white/40">02 · yapcord_basic_chat.tsx</div>
                  <div className="text-white/50">03 · talky_v1 → v1.2 → v2 → v2.5</div>
                  <div className="text-white/80 animate-pulse">
                    04 · loading early builds_
                  </div>
                </div>
              </div>
            ) : era === 'boblox' ? (
              /* Retro Ultra-Basic Boxy Boblox Mockup */
              <div className="w-full max-w-2xl rounded-none border-2 border-[#a3a3a3] bg-[#e5e5e5] text-[#171717] p-4 font-sans shadow-2xl">
                <div className="bg-[#2563eb] text-white px-3 py-1.5 text-sm font-bold flex items-center justify-between">
                  <span>Boblox Chat (Early Build)</span>
                  <span className="text-xs font-normal">v0.1 · 2 buttons</span>
                </div>
                <div className="mt-3 bg-white border border-[#a3a3a3] p-3 h-40 text-xs space-y-1.5 overflow-hidden">
                  <div>
                    <strong>System:</strong> Welcome to Boblox.
                  </div>
                  <div>
                    <strong>dev:</strong> testing if messages send...
                  </div>
                  <div>
                    <strong>guest1:</strong> yo it works lol
                  </div>
                  <div className="text-[#737373] italic">
                    (No profiles · No servers · No themes · No games)
                  </div>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <div className="flex-1 bg-white border border-[#737373] px-2.5 py-1.5 text-xs text-[#737373]">
                    Say something...
                  </div>
                  <div className="bg-[#d4d4d4] border border-[#525252] px-3 py-1.5 text-xs font-bold">
                    Send
                  </div>
                </div>
              </div>
            ) : era === 'yapcord' ? (
              /* Retro Barebones Dark Yapcord Mockup */
              <div className="w-full max-w-2xl rounded-lg border border-white/15 bg-[#1e1f22] text-white overflow-hidden shadow-2xl font-sans">
                <div className="bg-[#111214] px-4 py-2 border-b border-white/10 text-xs font-bold flex justify-between">
                  <span>Yapcord — Basic Prototype</span>
                  <span className="text-white/40 font-mono">1 channel only</span>
                </div>
                <div className="grid grid-cols-[120px_1fr] h-48">
                  <div className="bg-[#17181c] border-r border-white/10 p-2.5 text-xs space-y-1.5">
                    <div className="text-white/40 text-[10px] uppercase">
                      Channels
                    </div>
                    <div className="bg-white/10 px-2 py-1 rounded text-white">
                      # general
                    </div>
                  </div>
                  <div className="p-3 flex flex-col justify-between text-xs">
                    <div className="space-y-2 text-white/80">
                      <div>
                        <span className="font-bold text-white">dev</span>{' '}
                        <span className="text-[10px] text-white/35">11:42 PM</span>
                        <div>barely works but we can talk now</div>
                      </div>
                      <div>
                        <span className="font-bold text-white">friend</span>{' '}
                        <span className="text-[10px] text-white/35">11:43 PM</span>
                        <div>wait add DMs next</div>
                      </div>
                    </div>
                    <div className="border border-white/15 bg-[#111214] px-3 py-1.5 rounded text-white/40">
                      Message #general
                    </div>
                  </div>
                </div>
              </div>
            ) : era === 'talky1' ? (
              /* Talky 1 Simple Early UI */
              <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-[#0f1014] overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <span className="font-bold text-sm text-white">Talky 1</span>
                  <span className="text-[11px] text-white/45">
                    Simple Chat · Basic Profiles
                  </span>
                </div>
                <div className="grid grid-cols-[140px_1fr] h-48">
                  <div className="border-r border-white/10 p-3 space-y-2 text-xs text-white/70">
                    <div className="font-semibold text-white">Home</div>
                    <div># lobby</div>
                    <div># hangout</div>
                  </div>
                  <div className="p-4 flex flex-col justify-between">
                    <div className="space-y-2 text-xs text-white/75">
                      <div>• Basic chat rooms</div>
                      <div>• Plain text usernames</div>
                      <div>• Simple member list — zero extras</div>
                    </div>
                    <div className="h-8 rounded border border-white/15 bg-black/40 px-3 flex items-center text-xs text-white/40">
                      Type a message...
                    </div>
                  </div>
                </div>
              </div>
            ) : era === 'talky12' ? (
              /* Talky v1.2 */
              <div className="w-full max-w-2xl rounded-xl border border-white/20 bg-[#101218] overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <span className="font-bold text-sm text-white">
                    Talky <span className="text-emerald-300">v1.2</span>
                  </span>
                  <span className="text-[11px] text-white/50">
                    Friends + DMs + Status Dots
                  </span>
                </div>
                <div className="grid grid-cols-[150px_1fr] h-48">
                  <div className="border-r border-white/10 p-3 space-y-2.5 text-xs">
                    <div className="flex items-center gap-2 text-white">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span>@developer</span>
                    </div>
                    <div className="flex items-center gap-2 text-white/75">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span>@early_tester</span>
                    </div>
                    <div className="flex items-center gap-2 text-white/50">
                      <span className="w-2.5 h-2.5 rounded-full bg-zinc-500" />
                      <span>@beta_01</span>
                    </div>
                  </div>
                  <div className="p-4 flex flex-col justify-between text-xs text-white/75">
                    <div className="space-y-2">
                      <div className="font-semibold text-white">
                        v1.2 Changelog
                      </div>
                      <div>+ Direct Messages added</div>
                      <div>+ Live Presence Status Dots</div>
                      <div>+ Small square avatars</div>
                    </div>
                    <div className="h-8 rounded-lg border border-white/15 bg-white/[0.04] px-3 flex items-center text-white/45">
                      DMs are live...
                    </div>
                  </div>
                </div>
              </div>
            ) : era === 'talky2' ? (
              /* Talky 2 */
              <div className="w-full max-w-2xl rounded-xl border border-white/20 bg-[#0c0d11] overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <span className="font-bold text-sm text-white">Talky 2</span>
                  <span className="text-[11px] text-sky-300">
                    Multi-Server Era
                  </span>
                </div>
                <div className="grid grid-cols-[54px_150px_1fr] h-48">
                  <div className="border-r border-white/10 p-2 flex flex-col items-center gap-2 bg-black/30">
                    <div className="w-8 h-8 rounded-xl bg-white text-black text-xs font-bold flex items-center justify-center">
                      T2
                    </div>
                    <div className="w-8 h-8 rounded-full bg-white/15" />
                    <div className="w-8 h-8 rounded-full bg-white/10" />
                  </div>
                  <div className="border-r border-white/10 p-3 text-xs space-y-1.5 text-white/75">
                    <div className="font-semibold text-white mb-2">
                      Servers &amp; Roles
                    </div>
                    <div className="bg-white/10 rounded px-2 py-1 text-white">
                      # main-chat
                    </div>
                    <div className="px-2 py-1 text-white/50"># voice-call</div>
                  </div>
                  <div className="p-4 text-xs text-white/75 space-y-2">
                    <div className="font-semibold text-white">
                      Everything Felt Real Now
                    </div>
                    <div>+ Create your own servers</div>
                    <div>+ Custom roles &amp; reactions</div>
                    <div>+ Early dark glass UI</div>
                  </div>
                </div>
              </div>
            ) : (
              /* Talky 2.5 */
              <div className="w-full max-w-2xl rounded-xl border border-white/25 bg-[#0a0a0e] overflow-hidden shadow-2xl">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                  <span className="font-bold text-sm text-white">
                    Talky 2.5
                  </span>
                  <span className="text-[11px] text-white/60">
                    Final Bridge Before v3
                  </span>
                </div>
                <div className="p-5 grid grid-cols-3 gap-3 h-48">
                  <div className="rounded-lg border border-white/12 bg-white/[0.04] p-3 flex flex-col justify-between">
                    <Sparkles className="w-4 h-4 text-white/80" />
                    <div className="text-xs font-semibold text-white">
                      Early Shop &amp; Badges
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-white/[0.04] p-3 flex flex-col justify-between">
                    <Gamepad2 className="w-4 h-4 text-white/80" />
                    <div className="text-xs font-semibold text-white">
                      First Minigames
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/12 bg-white/[0.04] p-3 flex flex-col justify-between">
                    <Users className="w-4 h-4 text-white/80" />
                    <div className="text-xs font-semibold text-white">
                      Growing Community
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Cinematic Dialogue Caption */}
            <p className="max-w-2xl text-center text-sm sm:text-lg font-medium text-white/90 leading-relaxed pt-2">
              &ldquo;{dialogue}&rdquo;
            </p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ============================================================================
   ACT 3: "NOW LOOK AT THE SITE NOW" — TALKY 3 PANORAMA (82s -> 132s)
   ============================================================================ */
function Act3TalkyNowShowcase({ elapsedSec }: { elapsedSec: number }) {
  const isRevealTitle = elapsedSec < 92;
  const slideIdx =
    elapsedSec < 102
      ? 0
      : elapsedSec < 112
        ? 1
        : elapsedSec < 122
          ? 2
          : 3;

  const slides = [
    {
      badge: '01 · LOOK AT THE SERVER NOW',
      title: 'OBSIDIAN GLASS SERVERS & REAL-TIME VOICE',
      caption:
        'Look at the site now — custom styled servers, category dividers, live polls, role hierarchies, voice rooms, screen share, and instant messaging.',
      cards: [
        { icon: Hash, label: 'Styled Channels & Dividers', sub: '11 divider presets, custom fonts, polls & GIFs' },
        { icon: Mic, label: 'Voice Lounges & Screen Share', sub: 'Real-time WebRTC rooms, soundboard & floating PIP' },
        { icon: Radio, label: 'Bots & Dev Scripting', sub: 'Custom bots, webhooks & window.talky blueprint engine' },
      ],
    },
    {
      badge: '02 · IDENTITY & ART STUDIO',
      title: 'VITRO MARKETPLACE, PETS & SNAP CANVAS',
      caption:
        'Creator-made avatar decorations, animated profile frames, background music players, holographic name styles, and pixel-customizable profile layouts.',
      cards: [
        { icon: Palette, label: 'Art Studio Creator Marketplace', sub: 'Draw & publish decorations, frames, banners & pets' },
        { icon: Sparkles, label: 'Holographic Name Styles', sub: 'Gradients, animated effects, guild tags & badges' },
        { icon: Users, label: 'Snap-Canvas Profiles', sub: 'Drag, resize & personalize your own card showcase' },
      ],
    },
    {
      badge: '03 · PLAYDATION 5 & 14 MINIGAMES',
      title: 'FULL ARCADE BUILT RIGHT INTO CHAT',
      caption:
        'Geometry Dash, Pac-Man, Backrooms PSX, Minecraft Wordle, Tetris, Minesweeper, 2048, global leaderboards, Shards economy, and rare Cheat Tokens.',
      cards: [
        { icon: Gamepad2, label: '14 Playable Games', sub: 'From retro arcade classics to 3D PSX Backrooms' },
        { icon: Sparkles, label: 'Global Leaderboards & XP', sub: 'Live rankings, Daily Rewards & Advent Calendar' },
        { icon: Radio, label: 'Rare Cheat Token Drops', sub: 'Global server announcements & 3-day token vault' },
      ],
    },
    {
      badge: '04 · EVERYTHING CONVERGED',
      title: 'FROM TWO BUTTONS IN BOBLOX TO TALKY 3',
      caption:
        'Every single feature on screen right now started from a blank file and grew because you kept coming back.',
      cards: [
        { icon: Hash, label: 'Boblox → Yapcord → Talky 1', sub: 'Raw barebones prototypes' },
        { icon: Users, label: 'Talky v1.2 → 2 → 2.5', sub: 'Servers, DMs, friends & first games' },
        { icon: Sparkles, label: 'Talky 3', sub: 'Built together, commit after commit' },
      ],
    },
  ];

  const activeSlide = slides[slideIdx];

  return (
    <div className="relative w-full h-full bg-[#050507] flex items-center justify-center p-6 overflow-hidden">
      {/* Subtle monochrome architectural grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <AnimatePresence mode="wait">
        {isRevealTitle ? (
          <motion.div
            key="talky3-drop"
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 text-center max-w-3xl space-y-4"
          >
            <div className="text-xs font-mono uppercase tracking-[0.36em] text-white/60">
              Now, After Many Countless Days...
            </div>
            <h1
              className="text-6xl sm:text-8xl font-black uppercase tracking-tight text-white"
              style={{
                fontFamily: 'var(--font-display)',
                textShadow: '0 0 60px rgba(255,255,255,0.28)',
              }}
            >
              TALKY 3
            </h1>
            <p className="text-lg sm:text-2xl font-medium text-white/85">
              Look at the site now.
            </p>
          </motion.div>
        ) : (
          <motion.div
            key={slideIdx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 w-full max-w-5xl space-y-6 sm:space-y-8"
          >
            <div className="text-center space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-[0.3em] text-white/55">
                {activeSlide.badge}
              </div>
              <h2
                className="text-2xl sm:text-5xl font-black uppercase tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {activeSlide.title}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeSlide.cards.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="mac-glass-subtle rounded-2xl border border-white/14 p-5 space-y-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white/[0.08] border border-white/15 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <div className="text-base font-bold text-white">
                      {card.label}
                    </div>
                    <p className="text-xs text-white/65 leading-relaxed">
                      {card.sub}
                    </p>
                  </div>
                );
              })}
            </div>

            <p className="max-w-3xl mx-auto text-center text-sm sm:text-lg text-white/85 leading-relaxed">
              &ldquo;{activeSlide.caption}&rdquo;
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================================
   ACT 4: THREE.JS COSMIC DIALOGUE OVERLAY (132s -> 184s)
   ============================================================================ */
function Act4DialogueOverlay({ elapsedSec }: { elapsedSec: number }) {
  let heading = 'THANK YOU GUYS SO MUCH FOR THE SUPPORT';
  let body = 'I never expected this.';
  let subline =
    'What started as Boblox and Yapcord turned into something real because of every single person here.';

  if (elapsedSec >= 142 && elapsedSec < 152) {
    heading = 'I NEVER EXPECTED THIS';
    body = 'Every late night, every message, every friend invited kept it alive.';
    subline =
      'Thank you for watching Talky grow from two plain buttons into a living world.';
  } else if (elapsedSec >= 152 && elapsedSec < 164) {
    heading = 'THE NEXT FUTURE OF TALKY 3';
    body = "And I can't wait to show you guys what comes next.";
    subline =
      'Next-gen spatial voice cinema rooms, custom creator worlds, live seasonal events, and deeper servers.';
  } else if (elapsedSec >= 164 && elapsedSec < 175) {
    heading = 'BUILT FOR WHAT COMES NEXT';
    body = 'New worlds. Faster rooms. Bigger live events together.';
    subline = 'You helped build Chapter One — Chapter Two is just getting started.';
  } else if (elapsedSec >= 175) {
    heading = 'TALKY 3';
    body = 'See you in the future.';
    subline = '';
  }

  return (
    <div className="relative z-10 w-full h-full flex flex-col items-center justify-between py-16 px-6 text-center pointer-events-none">
      <div className="pt-4">
        <div
          className="text-[11px] font-mono uppercase tracking-[0.34em] text-white/60"
          style={{ textShadow: '0 2px 12px rgba(0,0,0,0.9)' }}
        >
          Transmission · Talky 3 Core
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={heading}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl space-y-4"
        >
          <h2
            className="text-3xl sm:text-6xl font-black uppercase tracking-tight text-white"
            style={{
              fontFamily: 'var(--font-display)',
              textShadow: '0 4px 32px rgba(0,0,0,0.95)',
            }}
          >
            {heading}
          </h2>
          <p
            className="text-lg sm:text-2xl font-semibold text-white/90"
            style={{ textShadow: '0 2px 18px rgba(0,0,0,0.95)' }}
          >
            {body}
          </p>
          {subline && (
            <p
              className="text-xs sm:text-base text-white/70 max-w-xl mx-auto leading-relaxed"
              style={{ textShadow: '0 2px 14px rgba(0,0,0,0.95)' }}
            >
              {subline}
            </p>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="pb-2 text-[10px] font-mono uppercase tracking-[0.3em] text-white/45">
        From Boblox to Talky 3 — Forever Grateful
      </div>
    </div>
  );
}
