import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  formatCountdownClock,
  type LiveEventSnapshot,
} from '../lib/liveEvent';
import { useLiveEventCast } from '../lib/liveEventCast';
import { LiveMemberPortrait } from './LiveEventStoryCast';
import type { UserProfile } from '../lib/storage';

interface LiveEventHudProps {
  liveState: LiveEventSnapshot;
  currentUser: UserProfile | null;
  muted: boolean;
  onToggleMute: () => void;
}

export function LiveEventHud({
  liveState,
  currentUser,
  muted,
  onToggleMute,
}: LiveEventHudProps) {
  const { phase, remainingMs } = liveState;

  if (typeof document === 'undefined') return null;
  if (phase === 'live' || phase === 'completed') return null;

  const isUrgent = remainingMs > 0 && remainingMs <= 10_000;
  const formattedClock = formatCountdownClock(remainingMs);

  return createPortal(
    <>
      <LiveEventPreShowOverlay
        liveState={liveState}
        currentUser={currentUser}
        muted={muted}
        onToggleMute={onToggleMute}
      />

      {/* Bottom-Right Fortnite-Style Pure Text Countdown (Zero Background, Zero Card) */}
      <div
        aria-live="off"
        className="fixed bottom-4 right-5 sm:bottom-5 sm:right-6 z-[9400] pointer-events-none select-none text-right"
      >
        <div
          className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.28em] text-white/75"
          style={{
            fontFamily: 'var(--font-display)',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.95), 0 0 2px rgba(0, 0, 0, 1)',
          }}
        >
          {phase === 'preshow' ? 'CINEMA PRE-SHOW' : 'LIVE EVENT'}
        </div>
        <div
          className={`font-black tabular-nums leading-none tracking-[0.06em] transition-transform duration-200 ${
            isUrgent
              ? 'text-3xl sm:text-5xl text-white scale-105'
              : 'text-2xl sm:text-4xl text-white'
          }`}
          style={{
            fontFamily: 'var(--font-display)',
            textShadow:
              '0 3px 16px rgba(0, 0, 0, 0.98), 0 1px 4px rgba(0, 0, 0, 1)',
          }}
        >
          {formattedClock}
        </div>
      </div>
    </>,
    document.body,
  );
}

function LiveEventPreShowOverlay({
  liveState,
  currentUser,
  muted,
  onToggleMute,
}: LiveEventHudProps) {
  const { phase, remainingMs } = liveState;
  const isPreShow = phase === 'preshow' && remainingMs > 0;
  const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
  const [projectorPulse, setProjectorPulse] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const cast = useLiveEventCast(
    isPreShow,
    currentUser,
    liveState.config?.nonce ?? 'default',
  );

  // Subtle warm cinema projector hum during pre-show
  useEffect(() => {
    if (!isPreShow || muted || typeof window === 'undefined') return;
    let cancelled = false;
    let osc: OscillatorNode | null = null;
    let gain: GainNode | null = null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return;
      const ctx = audioCtxRef.current ?? new Ctx();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      if (cancelled) return;
      osc = ctx.createOscillator();
      gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      osc.type = 'triangle';
      osc.frequency.value = 65;
      gain.gain.value = 0.035;
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
    } catch {
      // Autoplay may wait for gesture
    }
    return () => {
      cancelled = true;
      try {
        osc?.stop();
        osc?.disconnect();
        gain?.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [isPreShow, muted]);

  useEffect(() => {
    if (!isPreShow) return;
    const t = window.setInterval(() => {
      setProjectorPulse((p) => (p + 1) % 1000);
    }, 180);
    return () => window.clearInterval(t);
  }, [isPreShow]);

  // 3 distinct Cinema Pre-Show beats:
  // > 24s: Classic Green MPAA-style "ALL AGES" Cinema Rating Bumper
  // 24s -> 10s: "Now Showing at the Talky Cinema" Feature Presentation Marquee
  // 10s -> 0s: Curtains Open Onto the Live Server Screen (transparent stage reveal)
  const subBeat =
    secLeft > 24 ? 'rating' : secLeft > 10 ? 'marquee' : 'curtains-open';

  return (
    <AnimatePresence>
      {isPreShow && (
        <motion.div
          key="preshow-cinema"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-0 z-[9300] pointer-events-none overflow-hidden"
        >
          {/* Cinema Dark Vignette & Velvet Curtain Edges */}
          <div
            className="absolute inset-0 transition-opacity duration-700"
            style={{
              background:
                subBeat === 'curtains-open'
                  ? 'radial-gradient(circle at center, transparent 42%, rgba(0,0,0,0.82) 100%)'
                  : 'radial-gradient(circle at center, rgba(6,6,8,0.88) 0%, rgba(0,0,0,0.96) 100%)',
            }}
          />

          {/* Left & Right Theater Velvet Curtain Silhouettes (part open cleanly in last 10s) */}
          <div
            className="absolute inset-y-0 left-0 w-16 sm:w-28 transition-transform duration-1000 ease-out"
            style={{
              transform:
                subBeat === 'curtains-open' ? 'translateX(-72%)' : 'translateX(0)',
              background:
                'repeating-linear-gradient(90deg, rgba(45,6,12,0.9) 0px, rgba(95,12,24,0.75) 14px, rgba(25,3,7,0.92) 28px)',
              boxShadow: '20px 0 60px rgba(0,0,0,0.9)',
            }}
          />
          <div
            className="absolute inset-y-0 right-0 w-16 sm:w-28 transition-transform duration-1000 ease-out"
            style={{
              transform:
                subBeat === 'curtains-open' ? 'translateX(72%)' : 'translateX(0)',
              background:
                'repeating-linear-gradient(90deg, rgba(25,3,7,0.92) 0px, rgba(95,12,24,0.75) 14px, rgba(45,6,12,0.9) 28px)',
              boxShadow: '-20px 0 60px rgba(0,0,0,0.9)',
            }}
          />

          {/* Top-right sound toggle (clickable) */}
          <div className="fixed top-4 right-5 z-[9350] pointer-events-auto">
            <button
              type="button"
              onClick={onToggleMute}
              className="h-9 px-3 rounded-lg bg-black/70 hover:bg-black/90 border border-white/15 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 text-white/70" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-white" />
              )}
              <span>{muted ? 'Unmute Cinema' : 'Sound On'}</span>
            </button>
          </div>

          <AnimatePresence mode="wait">
            {subBeat === 'rating' && (
              <motion.div
                key="cinema-rating"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                transition={{ duration: 0.45 }}
                className="relative z-10 h-full w-full flex items-center justify-center p-6"
              >
                {/* Authentic MPAA-style Green Cinema Rating Screen */}
                <div
                  className="w-full max-w-2xl rounded-xl border-4 border-white/90 px-6 py-8 sm:px-10 sm:py-11 text-center shadow-[0_30px_100px_rgba(0,0,0,0.95)]"
                  style={{
                    background:
                      projectorPulse % 2 === 0
                        ? 'radial-gradient(circle at 50% 42%, #196b38 0%, #0e4a25 65%, #072914 100%)'
                        : 'radial-gradient(circle at 50% 42%, #186836 0%, #0d4723 65%, #062713 100%)',
                  }}
                >
                  <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.26em] text-white/90">
                    The Following Feature Live Event Has Been Approved For
                  </p>
                  <div className="my-5 sm:my-6 border-y-2 border-white/85 py-4 sm:py-5">
                    <div
                      className="text-4xl sm:text-6xl font-black uppercase tracking-[0.12em] text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      ALL AGES
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-emerald-100/90">
                      General Audience · Rated G · Talky Cinema Standard
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-white/85 max-w-lg mx-auto leading-relaxed">
                    Suitable for everyone on Talky v3 — clean visuals, an interactive squad battle defending Talky HQ, and our celebration for the future ahead.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-4 text-[10px] font-mono uppercase tracking-[0.25em] text-white/70">
                    <span>Reel 01 · Sync Ready</span>
                    <span>•</span>
                    <span>Starting in {secLeft}s</span>
                  </div>
                </div>
              </motion.div>
            )}

            {subBeat === 'marquee' && (
              <motion.div
                key="cinema-marquee"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.45 }}
                className="relative z-10 h-full w-full flex items-center justify-center p-6"
              >
                <div className="w-full max-w-2xl rounded-2xl border border-white/20 bg-black/88 px-6 py-8 sm:px-10 sm:py-10 text-center shadow-[0_30px_100px_rgba(0,0,0,0.95)]">
                  <div className="inline-block border border-white/25 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.3em] text-white/80 mb-4">
                    Now Showing At The Talky Cinema
                  </div>
                  <h2
                    className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-[1.04]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    THE NIGHT THE SERVER CRACKED
                  </h2>
                  <p className="mt-2.5 text-xs sm:text-sm uppercase tracking-[0.18em] text-white/65">
                    Starring {cast.dev.displayName} · {cast.ally1.displayName} · {cast.ally2.displayName} · {cast.ally3.displayName} vs NULL_ROOT
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {[cast.dev, cast.ally1, cast.ally2, cast.ally3].map((m) => (
                      <div
                        key={m.slot}
                        className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] pl-1.5 pr-2.5 py-1"
                      >
                        <LiveMemberPortrait member={m} size={28} />
                        <span className="text-[11px] font-bold text-white max-w-[90px] truncate">
                          {m.displayName}
                        </span>
                        <span
                          className="text-[9px] font-black uppercase tracking-wider"
                          style={{ color: m.rankColor }}
                        >
                          {m.rankLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 pt-5 border-t border-white/12 grid grid-cols-3 gap-3 text-center">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-white/45">
                        Rating
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        ALL AGES
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-white/45">
                        Runtime
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        ~4m 15s
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-white/45">
                        Starts In
                      </div>
                      <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                        {secLeft}s
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 rounded-xl bg-white/[0.04] border border-white/10 px-4 py-2.5 text-left text-xs text-white/75 space-y-1">
                    <div>
                      <span className="font-bold text-sky-300">{cast.ally1.displayName}:</span>{' '}
                      yo grab popcorn it&apos;s actually starting
                    </div>
                    <div>
                      <span className="font-bold text-amber-300">{cast.ally3.displayName}:</span>{' '}
                      watch {cast.dev.displayName} accidentally crash prod at 00:00 💀
                    </div>
                    <div>
                      <span className="font-bold text-emerald-300">{cast.dev.displayName}:</span>{' '}
                      BRO STOP JINXING IT
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {subBeat === 'curtains-open' && (
              <motion.div
                key="curtains-open"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative z-10 h-full w-full flex flex-col items-center justify-between py-8 px-4"
              >
                <div className="text-center space-y-1">
                  <div
                    className="text-[11px] font-bold uppercase tracking-[0.32em] text-white/80"
                    style={{
                      fontFamily: 'var(--font-display)',
                      textShadow: '0 2px 10px rgba(0,0,0,0.95)',
                    }}
                  >
                    Feature Presentation Beginning On Your Server Screen
                  </div>
                </div>

                <div className="text-center">
                  <div
                    className="text-6xl sm:text-8xl font-black tabular-nums text-white"
                    style={{
                      fontFamily: 'var(--font-display)',
                      textShadow: '0 4px 30px rgba(0,0,0,0.95)',
                    }}
                  >
                    {secLeft}
                  </div>
                </div>

                <div className="text-[11px] uppercase tracking-[0.26em] text-white/60 font-medium">
                  Rated All Ages · Stand By
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
