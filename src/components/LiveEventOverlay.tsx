import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  FastForward,
  Hash,
  Lock,
  Mic,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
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
import {
  useLiveEventCast,
  type BattleCharacterSlot,
  type ResolvedEventCast,
  type ResolvedStoryMember,
} from '../lib/liveEventCast';
import { LiveEventThreeFinale } from './LiveEventThreeFinale';
import { LiveEventBattleArena } from './LiveEventBattleArena';
import {
  LiveMemberPortrait,
  buildBattleStoryScript,
  getActiveStoryBeat,
  useTypewriterText,
  type BattleSceneId,
  type StoryBeat,
} from './LiveEventStoryCast';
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

interface FloatingReaction {
  id: string;
  emoji: string;
  leftPct: number;
}

function getActLabel(sec: number): string {
  if (sec < 24) return 'ACT I · THE BREACH';
  if (sec < 78) return 'ACT II · HACKER INVASION';
  if (sec < 164) return 'ACT III · BATTLE FOR TALKY HQ';
  if (sec < 239) return 'ACT IV · RESTORED & THE FUTURE';
  return 'VICTORY · THANK YOU';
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
  const nonce = liveState.config?.nonce ?? 'default';

  const cast = useLiveEventCast(isLive, currentUser, nonce);
  const script = useMemo(() => buildBattleStoryScript(cast), [cast]);

  const [devTimeOffsetSec, setDevTimeOffsetSec] = useState(0);
  useEffect(() => {
    setDevTimeOffsetSec(0);
  }, [nonce]);

  const rawElapsed = liveState.elapsedSinceZeroSec;
  const elapsedSec = Math.min(totalSec, Math.max(0, rawElapsed + devTimeOffsetSec));

  const [audioBlocked, setAudioBlocked] = useState(false);
  const [shatterImgFailed, setShatterImgFailed] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);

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

  useEffect(() => {
    firedCuesRef.current.clear();
  }, [nonce]);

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
    (
      freqs: number[],
      durationSec = 4.2,
      gainPeak = 0.08,
      type: OscillatorType = 'triangle',
    ) => {
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state === 'suspended') return;
      try {
        const now = ctx.currentTime;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, now);
        filter.frequency.exponentialRampToValueAtTime(280, now + durationSec);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.001, now);
        master.gain.linearRampToValueAtTime(gainPeak, now + 0.55);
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

  const playBattleImpactSound = useCallback(
    (kind: 'laser' | 'shield' | 'ult') => {
      if (mutedRef.current) return;
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state === 'suspended') return;
      try {
        const now = ctx.currentTime;
        if (kind === 'laser') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(760, now);
          osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
          gain.gain.setValueAtTime(0.055, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.16);
        } else if (kind === 'shield') {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(680, now + 0.22);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.26);
        } else {
          playSfx('/assets/cheat-token/explosion.ogg', 0.55, 1.15);
          playSynthChord([196, 293.66, 392, 587.33], 1.6, 0.11, 'sawtooth');
        }
      } catch {
        // Ignore
      }
    },
    [ensureAudioCtx, playSfx, playSynthChord],
  );

  const playCharacterVoiceBlip = useCallback(
    (member: ResolvedStoryMember) => {
      if (mutedRef.current) return;
      const ctx = ensureAudioCtx();
      if (!ctx || ctx.state === 'suspended') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const jitter = (Math.random() - 0.5) * 28;
        osc.type = member.voiceWave;
        osc.frequency.setValueAtTime(member.voiceFreq + jitter, now);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.052);
      } catch {
        // Ignore voice blip errors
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
      void ctx
        .resume()
        .then(() => setAudioBlocked(false))
        .catch(() => {});
    }
    setAudioBlocked(false);
  }, [ensureAudioCtx, onToggleMute, onUnlockAudio]);

  const activeBeat: StoryBeat = useMemo(
    () => getActiveStoryBeat(script, elapsedSec),
    [script, elapsedSec],
  );
  const speakerMeta = cast.bySlot[activeBeat.speaker] ?? cast.dev;

  const typedLine = useTypewriterText(activeBeat.line, activeBeat.id, () =>
    playCharacterVoiceBlip(speakerMeta),
  );

  // Trigger synchronized audio cues at storyline milestones
  useEffect(() => {
    if (!isLive) {
      stopAllAudio();
      return;
    }

    const fireOnce = (
      key: string,
      minSec: number,
      maxLateSec: number,
      fn: () => void,
    ) => {
      if (firedCuesRef.current.has(key)) return;
      if (elapsedSec >= minSec && elapsedSec <= minSec + maxLateSec) {
        firedCuesRef.current.add(key);
        fn();
      } else if (elapsedSec > minSec + maxLateSec) {
        firedCuesRef.current.add(key);
      }
    };

    // Act 1 Breach -> Crack -> Explosion
    fireOnce('earthquake-rumble', 2.8, 3.5, () => {
      playSfx('/assets/cheat-token/earthquake.ogg', 0.45, 0.92);
    });
    fireOnce('crack-1', 5.2, 2.5, () => {
      playSfx('/assets/cheat-token/crack.wav', 0.95, 0.95);
    });
    fireOnce('crack-2', 7.8, 2.5, () => {
      playSfx('/assets/cheat-token/crack.wav', 1, 0.85);
    });
    fireOnce('explosion', 10.2, 2.5, () => {
      playSfx('/assets/cheat-token/explosion.ogg', 1, 1);
      playSfx('/assets/cheat-token/earthquake.ogg', 0.9, 1);
    });

    // Act 2 Hacker Siege Tension & Squad Gear-up
    fireOnce('act2-hacker-breach', 24, 4, () => {
      playSynthChord([110, 146.83, 164.81, 220], 14, 0.085, 'sawtooth');
    });
    fireOnce('act2-boblox-stand', 42, 4, () => {
      playSynthChord([174.61, 220, 261.63, 349.23], 13, 0.085, 'triangle');
    });
    fireOnce('act2-squad-gearup', 54.5, 4, () => {
      playSynthChord([196, 246.94, 293.66, 392], 14, 0.09, 'sawtooth');
    });

    // Act 3 Three-Phase Boss Battle Music & SFX
    fireOnce('act3-phase1-start', 78, 4, () => {
      playSynthChord([130.81, 196, 233.08, 311.13], 18, 0.1, 'sawtooth');
    });
    fireOnce('act3-phase2-counter', 106, 3.5, () => {
      playSfx('/assets/cheat-token/crack.wav', 0.85, 0.78);
      playSfx('/assets/cheat-token/earthquake.ogg', 0.6, 1.05);
      playSynthChord([116.54, 174.61, 207.65, 277.18], 18, 0.105, 'sawtooth');
    });
    fireOnce('act3-phase3-overclock', 136, 4, () => {
      playSynthChord([196, 293.66, 392, 493.88, 587.33], 18, 0.115, 'sawtooth');
    });
    fireOnce('act3-boss-shatter', 156, 3, () => {
      playSfx('/assets/cheat-token/explosion.ogg', 0.95, 1.02);
      playSfx('/assets/cheat-token/crack.wav', 0.75, 0.9);
    });

    // Act 4 Restored Server + Three.js Cosmic Finale
    fireOnce('act4-restored', 164, 4, () => {
      playSynthChord([261.63, 329.63, 392, 523.25], 15, 0.095, 'triangle');
    });
    fireOnce('act4-quiet', 180, 4, () => {
      playSynthChord([130.81, 196, 261.63, 329.63, 392], 17, 0.09, 'triangle');
    });
    fireOnce('act4-speech', 196.5, 4, () => {
      playSynthChord([174.61, 220, 261.63, 349.23, 440], 18, 0.105, 'triangle');
    });
    fireOnce('act4-future', 214, 4, () => {
      playSynthChord([146.83, 220, 293.66, 349.23, 440, 587.33], 20, 0.11, 'triangle');
    });
    fireOnce('act4-supernova', 235, 3, () => {
      playSfx('/assets/cheat-token/explosion.ogg', 0.45, 0.8);
      playSynthChord([261.63, 329.63, 392, 523.25, 659.25], 12, 0.12, 'triangle');
    });
  }, [elapsedSec, isLive, playSfx, playSynthChord, stopAllAudio]);

  useEffect(() => {
    if (muted) {
      stopAllAudio();
    }
  }, [muted, stopAllAudio]);

  useEffect(() => {
    if (!isLive || !liveState.config?.nonce) return;
    if (elapsedSec >= totalSec) {
      stopAllAudio();
      markLiveEventNonceCompleted(liveState.config.nonce);
    }
  }, [elapsedSec, isLive, liveState.config?.nonce, stopAllAudio, totalSec]);

  // High-FPS Canvas 2D Fracture Veins + Explosion Shards + Screen Shake Driver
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

      // Screen Shake: Act 1 crack/explosion (5.2s-16.5s), Hacker Counter-Hit (106s-107.6s), Boss Shatter (156s-158.4s)
      const isAct1Shake = sec >= 5.2 && sec < 16.5;
      const isCounterShake = sec >= 106 && sec < 107.6;
      const isBossShatterShake = sec >= 156 && sec < 158.4;

      if (!prefersReducedMotion && (isAct1Shake || isCounterShake || isBossShatterShake)) {
        let mag = 0;
        if (isAct1Shake) {
          if (sec < 10.2) {
            mag = sec >= 7.8 ? 13 : 6.5;
            const sinceHit = sec >= 7.8 ? sec - 7.8 : sec - 5.2;
            mag *= Math.max(0.18, Math.exp(-sinceHit * 2.2));
          } else {
            const tExp = (sec - 10.2) / 6.3;
            mag = 34 * Math.pow(Math.max(0, 1 - tExp), 1.6);
          }
        } else if (isCounterShake) {
          mag = 16 * Math.max(0, 1 - (sec - 106) / 1.6);
        } else {
          mag = 26 * Math.max(0, 1 - (sec - 156) / 2.4);
        }
        const sx = (Math.random() - 0.5) * 2 * mag;
        const sy = (Math.random() - 0.5) * 2 * mag;
        const rot = (Math.random() - 0.5) * (mag * 0.08);
        stage.style.transform = `translate3d(${sx}px, ${sy}px, 0) rotate(${rot}deg)`;
      } else if (stage.style.transform) {
        stage.style.transform = '';
      }

      if (sec >= 5.2 && sec < 16.6) {
        const crackReveal = Math.min(1, (sec - 5.2) / 0.55);
        const fade = sec > 14.5 ? Math.max(0, 1 - (sec - 14.5) / 2.1) : 1;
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

      if (sec >= 10.2 && sec < 16.6) {
        const bt = sec - 10.2;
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

  function emitReaction(emoji: string) {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const leftPct = 76 + Math.random() * 18;
    setFloatingReactions((prev) => [...prev.slice(-16), { id, emoji, leftPct }]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((item) => item.id !== id));
    }, 2200);
  }

  if (!isLive || typeof document === 'undefined') return null;

  const isAct1 = elapsedSec < 24;
  const isCracked = elapsedSec >= 5.2 && elapsedSec < 16.6;
  const isExploding = elapsedSec >= 10.2 && elapsedSec < 16.5;
  const explosionFlashOpacity =
    elapsedSec >= 10.2 && elapsedSec < 11.7
      ? Math.pow(Math.max(0, 1 - (elapsedSec - 10.2) / 1.5), 2.2)
      : 0;
  const bossShatterFlash =
    elapsedSec >= 156 && elapsedSec < 157.3
      ? Math.pow(Math.max(0, 1 - (elapsedSec - 156) / 1.3), 2)
      : 0;
  const isBlackout = elapsedSec >= 16.5 && elapsedSec < 24;

  const isAct2 = elapsedSec >= 24 && elapsedSec < 78;
  const isAct3 = elapsedSec >= 78 && elapsedSec < 164;
  const isServerRestored = elapsedSec >= 164 && elapsedSec < 180;
  const isThreeFinale = elapsedSec >= 180 && elapsedSec < 239;
  const isAct5 = elapsedSec >= 239;

  const act4Intensity = isThreeFinale
    ? Math.min(1, Math.max(0, (elapsedSec - 180) / 57))
    : 0;
  const supernovaFlash =
    elapsedSec >= 235 && elapsedSec < 240.5
      ? Math.max(0, 1 - Math.abs(elapsedSec - 238.5) / 2.6)
      : 0;

  const actLabel = getActLabel(elapsedSec);
  const progressPct = Math.min(100, Math.max(0, (elapsedSec / totalSec) * 100));

  // Cast roster pills shown above dialogue box
  const visibleCastSlots: BattleCharacterSlot[] =
    elapsedSec >= 24 && elapsedSec < 164
      ? ['dev', 'ally1', 'ally2', 'ally3', 'hacker']
      : ['dev', 'ally1', 'ally2', 'ally3'];

  const curtainSquad = [
    { member: cast.ally1, msg: '"gg 🔥 best raid night ever"' },
    { member: cast.ally2, msg: '"we actually cooked NULL_ROOT 😭"' },
    { member: cast.ally3, msg: '"pure cinema!! see u in #general"' },
    { member: cast.dev, msg: '"thank you guys so much <3"' },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Talky 3 Live Story Event"
      className={`fixed inset-0 z-[9800] overflow-hidden select-none ${
        isAct1 && !isBlackout ? 'bg-transparent' : 'bg-[#030305]'
      }`}
    >
      {/* Top Progress Bar */}
      <div className="fixed top-0 inset-x-0 z-[9950] h-[2px] bg-white/10 pointer-events-none">
        <div
          className="h-full bg-white transition-[width] duration-200"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Top HUD Bar */}
      <div className="fixed top-3 inset-x-4 z-[9960] flex items-center justify-between gap-3 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <span
            className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.26em] text-white/75"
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
                  if (nonce) {
                    stopAllAudio();
                    markLiveEventNonceCompleted(nonce);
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

      {/* Floating Audience Emote Reactions */}
      <div className="fixed inset-0 pointer-events-none z-[9945] overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map((r) => (
            <motion.div
              key={r.id}
              initial={{ opacity: 0, y: 0, scale: 0.7 }}
              animate={{ opacity: [0, 1, 1, 0], y: -220, scale: [0.8, 1.25, 1] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.1, ease: 'easeOut' }}
              className="fixed bottom-24 text-2xl sm:text-3xl"
              style={{ left: `${r.leftPct}%` }}
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Main Stage */}
      <div
        ref={stageRef}
        className="relative w-screen h-screen overflow-hidden will-change-transform"
      >
        {/* ACT 1: LIVE SERVER VIEW -> VECTEEZY SHATTER -> EXPLOSION & SHAKE -> BLACKOUT */}
        {isAct1 && (
          <div className="absolute inset-0">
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
                  <div className="p-6 flex flex-col justify-between pb-36">
                    <div className="space-y-3">
                      <div className="text-sm font-semibold text-white">
                        # general
                      </div>
                      <div className="text-xs text-white/60">
                        {cast.ally1.displayName}, {cast.ally2.displayName}, {cast.ally3.displayName}, and {cast.dev.displayName} are inside Talky HQ right as the countdown hits 00:00...
                      </div>
                    </div>
                    <div className="h-10 rounded-xl border border-white/10 bg-white/[0.03] px-4 flex items-center text-xs text-white/40">
                      Message #general
                    </div>
                  </div>
                </div>
              </div>
            )}

            {elapsedSec >= 2.8 && elapsedSec < 5.2 && (
              <div className="absolute inset-0 pointer-events-none bg-rose-500/[0.08] animate-pulse" />
            )}

            {isCracked && !shatterImgFailed && (
              <img
                src={LIVE_EVENT_SHATTER_IMAGE_URL}
                alt="Screen Shattered"
                referrerPolicy="no-referrer"
                onError={() => setShatterImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none mix-blend-screen z-[4]"
                style={{
                  transform:
                    elapsedSec >= 7.8 ? 'scale(1.06)' : 'scale(1.0)',
                  opacity: isExploding
                    ? Math.max(0.25, 1 - (elapsedSec - 10.2) / 5.5)
                    : 0.96,
                  transition: 'transform 160ms ease-out',
                }}
              />
            )}

            <canvas
              ref={fxCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none z-[6]"
            />

            {explosionFlashOpacity > 0 && (
              <div
                className="absolute inset-0 bg-white pointer-events-none z-[10]"
                style={{ opacity: explosionFlashOpacity }}
              />
            )}

            {isBlackout && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35 }}
                className="absolute inset-0 bg-black z-[12] flex items-center justify-center p-6"
              >
                <p className="text-xs sm:text-sm font-mono uppercase tracking-[0.34em] text-rose-400/75 text-center">
                  FIREWALL BREACHED · UNAUTHORIZED ROOT SESSION DETECTED
                </p>
              </motion.div>
            )}
          </div>
        )}

        {/* ACT 2: HACKER INVASION -> BOBLOX/YAPCORD TAUNT -> SQUAD OVERRIDE GEAR-UP */}
        {isAct2 && (
          <Act2HackerSiegeStage
            scene={activeBeat.scene}
            cast={cast}
          />
        )}

        {/* ACT 3: MULTI-PHASE INTERACTIVE BOSS FIGHT AGAINST NULL_ROOT */}
        {isAct3 && (
          <div className="relative w-full h-full">
            <LiveEventBattleArena
              cast={cast}
              elapsedSec={elapsedSec}
              activeSpeaker={activeBeat.speaker}
              onPlayImpactSound={playBattleImpactSound}
            />
            {bossShatterFlash > 0 && (
              <div
                className="absolute inset-0 bg-white pointer-events-none z-[40]"
                style={{ opacity: bossShatterFlash }}
              />
            )}
          </div>
        )}

        {/* ACT 4 PART A: SERVER RESTORED ("LOOK AT THE SITE NOW") */}
        {isServerRestored && <Act4ServerRestoredStage cast={cast} />}

        {/* ACT 4 PART B: THREE.JS COSMIC CORE + THANK YOU SPEECH + FUTURE REVEAL */}
        {isThreeFinale && (
          <div className="relative w-full h-full bg-[#030306]">
            <LiveEventThreeFinale intensity={act4Intensity} />
            <Act4StoryVisuals scene={activeBeat.scene} />
            {supernovaFlash > 0 && (
              <div
                className="absolute inset-0 bg-white pointer-events-none z-[30]"
                style={{ opacity: supernovaFlash }}
              />
            )}
          </div>
        )}

        {/* ACT 5: MVP SQUAD VICTORY CURTAIN CALL */}
        {isAct5 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0 }}
            className="relative w-full h-full bg-[#040406] flex flex-col items-center justify-center p-6 text-center pb-36"
          >
            <div className="max-w-4xl w-full space-y-6">
              <div className="text-[11px] font-bold uppercase tracking-[0.32em] text-emerald-300/80">
                NULL_ROOT Purged · Talky 3 Defended
              </div>
              <h1
                className="text-4xl sm:text-6xl font-black uppercase tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                THANK YOU FOR EVERYTHING.
              </h1>

              {/* Real Squad MVP Victory Cards (Dev + 3 Random Online Users) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-left">
                {curtainSquad.map(({ member, msg }) => (
                  <div
                    key={member.slot}
                    className="rounded-xl border border-white/15 bg-white/[0.04] p-3.5 flex flex-col items-center text-center gap-2"
                  >
                    <LiveMemberPortrait
                      member={member}
                      size={52}
                      highlight
                    />
                    <div className="min-w-0 w-full">
                      <div className="text-xs font-bold text-white truncate">
                        {member.displayName}
                      </div>
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border border-white/15 bg-white/[0.06]"
                          style={{ color: member.rankColor }}
                        >
                          {member.rankLabel}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] text-white/65 italic leading-snug">
                      {msg}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (nonce) {
                      stopAllAudio();
                      markLiveEventNonceCompleted(nonce);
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

      {/* BOTTOM CINEMATIC CHARACTER DIALOGUE BOX */}
      {!(elapsedSec >= 10.2 && elapsedSec < 12.2) && (
        <div className="fixed bottom-4 inset-x-0 z-[9955] px-3 sm:px-6 pointer-events-none flex flex-col items-center gap-2">
          {/* Cast Presence Bar + Interactive Reaction Buttons */}
          <div className="w-full max-w-4xl flex items-center justify-between gap-2 px-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleCastSlots.map((slot) => {
                const member = cast.bySlot[slot];
                const speaking = activeBeat.speaker === slot;
                return (
                  <div
                    key={slot}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-all ${
                      speaking
                        ? 'bg-black/90 border-white/50 text-white scale-105 shadow-lg'
                        : 'bg-black/60 border-white/10 text-white/50'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: member.accentHex,
                        opacity: speaking ? 1 : 0.45,
                      }}
                    />
                    <span className="max-w-[96px] truncate">{member.displayName}</span>
                    <span
                      className="text-[8px] font-black uppercase tracking-wider opacity-85"
                      style={{ color: member.rankColor }}
                    >
                      {member.rankLabel}
                    </span>
                  </div>
                );
              })}
            </div>

            {elapsedSec >= 24 && elapsedSec < 239 && (
              <div className="pointer-events-auto flex items-center gap-1 shrink-0">
                {['🔥', '❤️', '💀', '⚔️'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => emitReaction(emoji)}
                    className="w-8 h-8 rounded-lg bg-black/65 hover:bg-white/15 border border-white/15 text-sm flex items-center justify-center transition-transform active:scale-125 cursor-pointer"
                    title={`React with ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Dialogue Card */}
          <motion.div
            key={activeBeat.id}
            initial={{ opacity: 0.7, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-4xl rounded-2xl border border-white/18 bg-[#07080c]/92 backdrop-blur-xl px-4 py-3.5 sm:px-5 sm:py-4 shadow-[0_20px_60px_rgba(0,0,0,0.9)] flex items-center gap-3.5 sm:gap-4"
          >
            <LiveMemberPortrait
              member={speakerMeta}
              size={58}
              highlight
            />

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-sm font-extrabold tracking-tight"
                  style={{ color: speakerMeta.accentHex }}
                >
                  {speakerMeta.displayName}
                </span>
                <span className="text-[11px] text-white/45 font-mono">
                  @{speakerMeta.username}
                </span>
                <span
                  className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15 text-[9px] font-extrabold uppercase tracking-wider"
                  style={{ color: speakerMeta.rankColor }}
                >
                  {speakerMeta.rankLabel}
                </span>
                {activeBeat.aside && (
                  <span className="text-[11px] text-white/40 italic hidden sm:inline">
                    — {activeBeat.aside}
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base font-medium text-white leading-snug min-h-[1.5em]">
                {typedLine}
                {typedLine.length < activeBeat.line.length && (
                  <span className="inline-block w-1.5 h-4 bg-white/75 ml-0.5 align-middle animate-pulse" />
                )}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/* ============================================================================
   ACT 2 VISUAL STAGES: HACKER BREACH -> BOBLOX/YAPCORD TAUNT -> SQUAD GEAR-UP
   ============================================================================ */
function Act2HackerSiegeStage({
  scene,
  cast,
}: {
  scene: BattleSceneId;
  cast: ResolvedEventCast;
}) {
  const squad = [cast.dev, cast.ally1, cast.ally2, cast.ally3];

  return (
    <div className="relative w-full h-full bg-[#050305] flex items-center justify-center p-5 sm:p-8 pb-40 overflow-hidden">
      {/* Red Tactical Threat Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(239,68,68,0.22) 0%, transparent 62%), repeating-linear-gradient(0deg, rgba(239,68,68,0.06) 0px, rgba(239,68,68,0.06) 1px, transparent 1px, transparent 4px)',
        }}
      />

      <AnimatePresence mode="wait">
        {scene === 'hacker-breach' && (
          <motion.div
            key="siege-breach"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.35 }}
            className="relative z-10 w-full max-w-4xl rounded-2xl border border-rose-500/45 bg-[#090406]/95 overflow-hidden shadow-[0_24px_80px_rgba(239,68,68,0.25)]"
          >
            <div className="bg-rose-950/60 border-b border-rose-500/30 px-4 py-2.5 flex items-center justify-between text-xs font-mono text-rose-200">
              <div className="flex items-center gap-2 font-bold">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>TALKY HQ // ROOT BREACH IN PROGRESS</span>
              </div>
              <span className="text-rose-400 animate-pulse">NULL_ROOT CONNECTED</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] min-h-[260px]">
              <div className="border-b md:border-b-0 md:border-r border-rose-500/20 p-3.5 space-y-2 text-xs font-mono">
                <div className="text-[10px] uppercase tracking-wider text-rose-400/75 mb-1">
                  Locked Channels
                </div>
                {['# general', '# announcements', '# vitro-store', '# arcade'].map((ch) => (
                  <div
                    key={ch}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-200/80"
                  >
                    <span>{ch}</span>
                    <Lock className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                ))}
              </div>

              <div className="p-5 flex flex-col justify-between gap-4 font-mono text-xs">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-3">
                    <LiveMemberPortrait member={cast.hacker} size={46} highlight />
                    <div>
                      <div className="text-sm font-black text-rose-300">
                        NULL_ROOT // 0xDEAD_BOTNET
                      </div>
                      <div className="text-[11px] text-rose-400/80">
                        Seizing Stars Vault · Locking Admin Permissions
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/70 border border-rose-500/25 p-3 space-y-1 text-rose-200/85">
                    <div>&gt; injecting rogue botnet swarm into Talky HQ...</div>
                    <div>&gt; target_vault: STARS &amp; VITRO ITEMS [LOCKED]</div>
                    <div className="text-amber-300">
                      &gt; defending squad detected: {cast.dev.displayName}, {cast.ally1.displayName}, {cast.ally2.displayName}, {cast.ally3.displayName}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {scene === 'boblox-taunt' && (
          <motion.div
            key="siege-taunt"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.38 }}
            className="relative z-10 w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {/* Left: Hacker mocking the early prototype era */}
            <div className="rounded-2xl border border-rose-500/40 bg-[#0b0406]/95 p-5 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between text-[11px] font-mono text-rose-300 border-b border-rose-500/20 pb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" /> NULL_ROOT INTERCEPT
                </span>
                <span>0xORIGIN_LOG</span>
              </div>
              <div className="rounded-lg border border-white/15 bg-[#e5e5e5] text-[#111827] p-3 text-xs font-sans opacity-90">
                <div className="bg-[#2563eb] text-white px-2.5 py-1 text-[11px] font-bold flex justify-between">
                  <span>Boblox / Yapcord Early Logs</span>
                  <span>2 Buttons</span>
                </div>
                <div className="bg-white border border-[#9ca3af] p-2.5 mt-2 space-y-1">
                  <div>
                    <strong>{cast.dev.username}:</strong> ok i think chat actually works now
                  </div>
                  <div className="text-[#6b7280] italic">
                    Day 1 prototype · months of late-night code
                  </div>
                </div>
              </div>
              <p className="text-xs font-mono text-rose-300/85">
                &gt; &quot;you built this from two grey buttons... why fight for it?&quot;
              </p>
            </div>

            {/* Right: Dev's Stand */}
            <div className="rounded-2xl border border-emerald-400/40 bg-[#040b09]/95 p-5 flex flex-col justify-between gap-4 shadow-2xl">
              <div className="flex items-center gap-3">
                <LiveMemberPortrait member={cast.dev} size={52} highlight />
                <div className="min-w-0">
                  <div className="text-sm font-black text-white truncate">
                    {cast.dev.displayName}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border border-white/15 bg-white/[0.08]"
                      style={{ color: cast.dev.rankColor }}
                    >
                      {cast.dev.rankLabel}
                    </span>
                    <span className="text-[11px] text-white/50 font-mono">
                      @{cast.dev.username}
                    </span>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-950/30 p-3.5 text-xs text-emerald-100 leading-relaxed">
                &ldquo;During months of code there was once Boblox, Yapcord... and now after many countless days, Talky 3. Nobody is wiping the home we built together.&rdquo;
              </div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-300/80">
                Counter-Protocol Initializing...
              </div>
            </div>
          </motion.div>
        )}

        {scene === 'squad-gearup' && (
          <motion.div
            key="siege-gearup"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.38 }}
            className="relative z-10 w-full max-w-4xl space-y-4"
          >
            <div className="text-center space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-[0.28em] text-amber-300">
                FIREWALL OVERRIDE TOKENS DEPLOYED
              </div>
              <h2
                className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                SQUAD READY TO FIGHT BACK
              </h2>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {squad.map((member) => (
                <div
                  key={member.slot}
                  className="rounded-2xl border border-white/20 bg-black/85 p-4 flex flex-col items-center text-center gap-2.5 shadow-xl"
                >
                  <LiveMemberPortrait member={member} size={60} highlight />
                  <div className="min-w-0 w-full">
                    <div className="text-sm font-extrabold text-white truncate">
                      {member.displayName}
                    </div>
                    <div className="text-[11px] text-white/50 font-mono truncate">
                      @{member.username}
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border border-white/15 bg-white/[0.08]"
                    style={{ color: member.rankColor }}
                  >
                    {member.rankLabel}
                  </span>
                  <div className="text-[10px] font-mono text-emerald-300 uppercase tracking-wider">
                    ● OVERRIDE ARMED
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ============================================================================
   ACT 4 PART A: SERVER RESTORED ("LOOK AT THE SITE NOW") WITH REAL CAST CHAT
   ============================================================================ */
function Act4ServerRestoredStage({ cast }: { cast: ResolvedEventCast }) {
  const messages = [
    {
      member: cast.ally1,
      text: 'we actually purged NULL_ROOT and saved every channel!! 🔥',
    },
    {
      member: cast.ally2,
      text: 'look at Talky HQ right now — zero glitches, frosted glass shining clean.',
    },
    {
      member: cast.ally3,
      text: 'best squad clutch ever. GG everyone!!',
    },
    {
      member: cast.dev,
      text: 'all systems 100% online. step into the Core with me for one second...',
    },
  ];

  return (
    <div className="relative w-full h-full bg-[#050609] flex items-center justify-center p-5 sm:p-8 pb-40 overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none opacity-25"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(16,185,129,0.22) 0%, transparent 60%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-4xl rounded-2xl border border-emerald-400/35 bg-[#090b10]/95 overflow-hidden shadow-2xl grid grid-cols-[56px_190px_1fr]"
      >
        <div className="bg-[#06070a] border-r border-white/[0.07] py-3 flex flex-col items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white text-black font-black text-xs flex items-center justify-center">
            HQ
          </div>
          <div className="w-9 h-9 rounded-full bg-emerald-400/20 border border-emerald-400/40" />
          <div className="w-9 h-9 rounded-full bg-sky-400/20 border border-sky-400/40" />
        </div>

        <div className="border-r border-white/[0.07] p-3 space-y-2 text-xs hidden sm:block">
          <div className="font-bold text-white pb-2 border-b border-white/[0.06] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Talky HQ · Safe</span>
          </div>
          <div className="px-2 py-1 rounded bg-white/10 text-white font-medium flex items-center gap-1.5">
            <Hash className="w-3 h-3" /> general
          </div>
          <div className="px-2 py-1 rounded text-white/75 flex items-center gap-1.5">
            <Hash className="w-3 h-3" /> announcements
          </div>
          <div className="px-2 py-1 rounded bg-emerald-500/15 border border-emerald-400/25 text-emerald-200 flex items-center gap-1.5">
            <Mic className="w-3 h-3" /> Victory Stage
          </div>
          <div className="px-2 py-1 rounded text-white/75 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-amber-300" /> Vitro Store
          </div>
        </div>

        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3 col-span-2 sm:col-span-1">
          <div className="space-y-3">
            {messages.map(({ member, text }) => (
              <div key={member.slot} className="flex items-start gap-2.5">
                <LiveMemberPortrait member={member} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-xs font-extrabold"
                      style={{ color: member.accentHex }}
                    >
                      {member.displayName}
                    </span>
                    <span
                      className="px-1.5 py-0.2 rounded text-[8px] font-black uppercase tracking-wider border border-white/15 bg-white/[0.06]"
                      style={{ color: member.rankColor }}
                    >
                      {member.rankLabel}
                    </span>
                  </div>
                  <p className="text-xs text-white/85 mt-0.5">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="h-8 rounded-lg border border-emerald-400/25 bg-emerald-500/[0.06] px-3 flex items-center text-[11px] text-emerald-200/80">
            Firewall 100% Secured · All Channels Online
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ============================================================================
   ACT 4 OVERLAY TITLES FLOATING OVER 3D THREE.JS SCENE
   ============================================================================ */
function Act4StoryVisuals({ scene }: { scene: StoryBeat['scene'] }) {
  let banner = 'TALKY 3 CORE';
  let sub = '';
  if (scene === 'core-quiet') {
    banner = 'WE SAVED TALKY HQ';
    sub = 'Every friend who showed up made this real.';
  } else if (scene === 'core-speech') {
    banner = 'THANK YOU GUYS SO MUCH';
    sub = 'I never expected this.';
  } else if (scene === 'core-future') {
    banner = 'THE NEXT FUTURE OF TALKY 3';
    sub = 'Bigger Live Events · Deeper Server Worlds · Community First';
  } else if (scene === 'supernova') {
    banner = 'CHAPTER TWO LOADING...';
    sub = '';
  }

  return (
    <div className="relative z-10 w-full h-full flex flex-col items-center justify-center pb-36 px-6 text-center pointer-events-none">
      <AnimatePresence mode="wait">
        <motion.div
          key={banner}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.55 }}
          className="max-w-3xl space-y-2"
        >
          <h2
            className="text-3xl sm:text-6xl font-black uppercase tracking-tight text-white"
            style={{
              fontFamily: 'var(--font-display)',
              textShadow: '0 4px 36px rgba(0,0,0,0.95)',
            }}
          >
            {banner}
          </h2>
          {sub && (
            <p
              className="text-sm sm:text-xl font-medium text-white/80"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.95)' }}
            >
              {sub}
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
