import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Sparkles, Star, Ticket, Volume2, VolumeX } from 'lucide-react';
import {
  STAR_SPIN_COST,
  STAR_WHEEL_SLICES,
  getEffectiveSpinTickets,
  getEffectiveStars,
  getStarsSoundMuted,
  playWheelTickSound,
  playWheelWinSound,
  setStarsSoundMuted,
  spinStarWheel,
  type StarWheelSlice,
} from '../lib/stars';
import type { UserProfile } from '../lib/storage';

type WheelPhase = 'IDLE' | 'SPINNING' | 'REWARD_REVEAL';

interface StarSpinWheelProps {
  user: UserProfile;
  onSpinComplete?: (slice: StarWheelSlice) => void;
}

const SLICE_COUNT = STAR_WHEEL_SLICES.length;
const SLICE_DEG = 360 / SLICE_COUNT;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function StarSpinWheel({ user, onSpinComplete }: StarSpinWheelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<WheelPhase>('IDLE');
  const [wheelAngle, setWheelAngle] = useState(0);
  const [pointerKick, setPointerKick] = useState(0);
  const [wonSlice, setWonSlice] = useState<StarWheelSlice | null>(null);
  const [spinError, setSpinError] = useState('');
  const [soundMuted, setSoundMuted] = useState(() => getStarsSoundMuted());

  const currentAngleRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const pointerTimerRef = useRef<number | null>(null);

  const stars = getEffectiveStars(user);
  const tickets = getEffectiveSpinTickets(user);
  const history = useMemo(() => user.spinState?.history ?? [], [user.spinState?.history]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (pointerTimerRef.current !== null) window.clearTimeout(pointerTimerRef.current);
    };
  }, []);

  function toggleMute() {
    const next = !soundMuted;
    setSoundMuted(next);
    setStarsSoundMuted(next);
  }

  async function handleSpin(mode: 'ticket' | 'stars') {
    if (phase === 'SPINNING') return;
    setSpinError('');

    const res = await spinStarWheel(user, mode);
    if (!res.ok || !res.slice || typeof res.sliceIndex !== 'number') {
      setSpinError(res.error || 'Could not start spin.');
      return;
    }

    const targetSlice = res.slice;
    const targetIdx = res.sliceIndex;
    setWonSlice(null);
    setPhase('SPINNING');

    // Center of slice `targetIdx` is at `targetIdx * SLICE_DEG` clockwise from 12 o'clock.
    // Rotating the wheel by `(360 - targetIdx * SLICE_DEG)` puts that slice at 12 o'clock.
    const desiredMod = (360 - targetIdx * SLICE_DEG + 360) % 360;
    const jitter = (Math.random() - 0.5) * (SLICE_DEG * 0.56); // stays cleanly inside wedge
    const startAngle = currentAngleRef.current;
    const currentMod = ((startAngle % 360) + 360) % 360;
    const deltaToTarget = (desiredMod - currentMod + 360) % 360;
    const extraSpins = prefersReducedMotion ? 0 : 6 * 360;
    const targetAngle = startAngle + extraSpins + deltaToTarget + jitter;

    if (prefersReducedMotion) {
      currentAngleRef.current = targetAngle;
      setWheelAngle(targetAngle);
      setWonSlice(targetSlice);
      setPhase('REWARD_REVEAL');
      playWheelWinSound(targetSlice.bonus === 'jackpot');
      onSpinComplete?.(targetSlice);
      return;
    }

    const durationMs = 4600;
    const startedAt = performance.now();
    let lastPegIndex = Math.floor((startAngle + SLICE_DEG / 2) / SLICE_DEG);

    const step = (now: number) => {
      const elapsed = now - startedAt;
      const t = Math.min(1, elapsed / durationMs);
      // Smooth quintic-like ease out for natural wheel deceleration
      const eased = 1 - Math.pow(1 - t, 4.15);
      const nextAngle = startAngle + (targetAngle - startAngle) * eased;

      currentAngleRef.current = nextAngle;
      setWheelAngle(nextAngle);

      const pegIndex = Math.floor((nextAngle + SLICE_DEG / 2) / SLICE_DEG);
      if (pegIndex !== lastPegIndex) {
        lastPegIndex = pegIndex;
        const speedRatio = Math.max(0.75, 1.25 - t * 0.45);
        playWheelTickSound(speedRatio);
        setPointerKick(-22);
        if (pointerTimerRef.current !== null) {
          window.clearTimeout(pointerTimerRef.current);
        }
        pointerTimerRef.current = window.setTimeout(() => {
          setPointerKick(0);
        }, 65);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setPointerKick(0);
        setWonSlice(targetSlice);
        setPhase('REWARD_REVEAL');
        playWheelWinSound(targetSlice.bonus === 'jackpot');
        onSpinComplete?.(targetSlice);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
      {/* Main Wheel Stage */}
      <div className="mac-glass-subtle rounded-2xl p-5 sm:p-6 border border-white/15 flex flex-col items-center relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[220px] rounded-full opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(251, 191, 36, 0.25) 0%, rgba(56, 189, 248, 0.08) 45%, transparent 72%)',
          }}
        />

        {/* Top bar: mode info & mute */}
        <div className="w-full flex items-center justify-between gap-3 mb-3 relative z-10">
          <div className="flex items-center gap-3 text-xs text-white/70">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300 tabular-nums">
              <Ticket className="w-3.5 h-3.5" />
              {tickets} Free Ticket{tickets === 1 ? '' : 's'}
            </span>
            <span className="text-white/25">·</span>
            <span className="inline-flex items-center gap-1 font-medium text-white/75 tabular-nums">
              <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              {STAR_SPIN_COST} Stars per spin
            </span>
          </div>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={soundMuted ? 'Unmute wheel sound effects' : 'Mute wheel sound effects'}
            title={soundMuted ? 'Sound Off' : 'Sound On'}
            className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Wheel + Pointer */}
        <div className="relative w-[min(330px,82vw)] aspect-square flex items-center justify-center my-1 select-none">
          {/* Top Pointer Clicker */}
          <div
            aria-hidden="true"
            style={{
              transform: `translateX(-50%) rotate(${pointerKick}deg)`,
              transformOrigin: '50% 6px',
              transition: 'transform 75ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="absolute -top-3 left-1/2 z-30 drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
          >
            <svg width="36" height="44" viewBox="0 0 36 44" fill="none">
              <path
                d="M18 42L4 12C2.4 8.5 4.9 4 8.8 4H27.2C31.1 4 33.6 8.5 32 12L18 42Z"
                fill="#fbbf24"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              <circle cx="18" cy="12" r="4" fill="#0f172a" />
            </svg>
          </div>

          {/* Outer Rim Glow */}
          <div
            aria-hidden="true"
            className={`absolute inset-1 rounded-full border-2 transition-shadow duration-300 ${
              phase === 'SPINNING'
                ? 'border-amber-300/60 shadow-[0_0_40px_rgba(251,191,36,0.28)]'
                : 'border-white/20 shadow-[0_14px_40px_rgba(0,0,0,0.65)]'
            }`}
          />

          {/* Rotating SVG Wheel */}
          <svg
            viewBox="0 0 360 360"
            className="w-full h-full drop-shadow-2xl"
            style={{
              transform: `rotate(${wheelAngle}deg)`,
              willChange: phase === 'SPINNING' ? 'transform' : 'auto',
            }}
          >
            <defs>
              <radialGradient id="wheelHubGrad" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </radialGradient>
            </defs>

            {/* Outer bezel */}
            <circle cx="180" cy="180" r="176" fill="#0b0f17" stroke="#334155" strokeWidth="3" />

            {/* 10 Prize Slices */}
            {STAR_WHEEL_SLICES.map((slice, idx) => {
              const centerDeg = idx * SLICE_DEG;
              const startDeg = centerDeg - SLICE_DEG / 2;
              const endDeg = centerDeg + SLICE_DEG / 2;
              const pathD = buildWedgePath(180, 180, 166, startDeg, endDeg);

              return (
                <g key={slice.id}>
                  <path
                    d={pathD}
                    fill={slice.color}
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="1.25"
                  />
                  {/* Accent inner arc */}
                  <path
                    d={buildWedgePath(180, 180, 166, startDeg + 1.5, endDeg - 1.5)}
                    fill="none"
                    stroke={slice.accent}
                    strokeOpacity="0.28"
                    strokeWidth="2"
                  />
                  {/* Wedge Label oriented along radius */}
                  <g transform={`rotate(${centerDeg} 180 180)`}>
                    <text
                      x="180"
                      y="52"
                      textAnchor="middle"
                      fill={slice.textColor}
                      fontSize={slice.bonus === 'jackpot' ? '15' : '14'}
                      fontWeight="800"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      {slice.shortLabel}
                    </text>
                    <text
                      x="180"
                      y="68"
                      textAnchor="middle"
                      fill={slice.accent}
                      fontSize="8.5"
                      fontWeight="700"
                      letterSpacing="0.08em"
                    >
                      {slice.subLabel}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Rim Pegs between slices */}
            {STAR_WHEEL_SLICES.map((_, idx) => {
              const pegDeg = idx * SLICE_DEG + SLICE_DEG / 2;
              const pos = polarToCartesian(180, 180, 168, pegDeg);
              return (
                <circle
                  key={`peg-${idx}`}
                  cx={pos.x}
                  cy={pos.y}
                  r="3.4"
                  fill="#fef3c7"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
              );
            })}

            {/* Center hub ring */}
            <circle cx="180" cy="180" r="36" fill="#090c12" stroke="#f59e0b" strokeWidth="3" />
            <circle cx="180" cy="180" r="29" fill="url(#wheelHubGrad)" />
          </svg>

          {/* Interactive Center Hub Button */}
          <button
            type="button"
            disabled={phase === 'SPINNING' || (tickets < 1 && stars < STAR_SPIN_COST)}
            onClick={() => handleSpin(tickets > 0 ? 'ticket' : 'stars')}
            aria-label="Spin the Star Wheel"
            className="absolute w-14 h-14 rounded-full flex flex-col items-center justify-center text-[#1a1103] font-extrabold text-[11px] tracking-wider uppercase cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed hover:scale-105 active:scale-95 transition-transform z-20"
          >
            <Star className="w-4 h-4 fill-[#1a1103] mb-0.5" />
            <span>{phase === 'SPINNING' ? '...' : 'SPIN'}</span>
          </button>
        </div>

        {/* Reward Reveal Banner */}
        {phase === 'REWARD_REVEAL' && wonSlice && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className={`w-full mt-4 rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
              wonSlice.bonus === 'jackpot'
                ? 'bg-amber-500/20 border-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                : 'bg-emerald-500/15 border-emerald-400/40'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-amber-300" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
                  {wonSlice.bonus === 'jackpot' ? 'Supernova Jackpot!' : 'Wheel Reward Won'}
                </p>
                <p className="text-sm font-bold text-white truncate">{wonSlice.label}</p>
              </div>
            </div>
            <span className="text-sm font-extrabold text-amber-300 tabular-nums shrink-0">
              +{wonSlice.stars} ⭐
            </span>
          </motion.div>
        )}

        {spinError && (
          <p className="mt-3 text-xs font-medium text-rose-300 text-center">{spinError}</p>
        )}

        {/* Action Spin Controls */}
        <div className="w-full mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={phase === 'SPINNING' || tickets < 1}
            onClick={() => handleSpin('ticket')}
            className="h-11 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 disabled:hover:bg-emerald-500/20 border border-emerald-400/45 text-sm font-bold text-emerald-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Ticket className="w-4 h-4 text-emerald-300" />
            <span>
              {phase === 'SPINNING'
                ? 'Spinning...'
                : `Free Ticket Spin (${tickets})`}
            </span>
          </button>

          <button
            type="button"
            disabled={phase === 'SPINNING' || stars < STAR_SPIN_COST}
            onClick={() => handleSpin('stars')}
            className="h-11 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 disabled:hover:bg-amber-500/20 border border-amber-400/45 text-sm font-bold text-amber-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
          >
            <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
            <span>
              {phase === 'SPINNING'
                ? 'Spinning...'
                : `Spin for ${STAR_SPIN_COST} Stars`}
            </span>
          </button>
        </div>
      </div>

      {/* Right Column: Prize Tiers & Recent Spins */}
      <div className="space-y-4">
        <div className="mac-glass-subtle rounded-2xl p-4 border border-white/12 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
            Wheel Prize Table
          </p>
          <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1">
            {STAR_WHEEL_SLICES.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/[0.06] last:border-0"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: s.accent }}
                  />
                  <span className="text-white/85 font-medium truncate">{s.label}</span>
                </span>
                <span className="text-[11px] text-white/45 tabular-nums shrink-0">
                  {s.weight}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mac-glass-subtle rounded-2xl p-4 border border-white/12 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
              Your Recent Spins
            </p>
            <span className="text-[11px] text-white/45 tabular-nums">
              {user.spinState?.totalSpins ?? 0} total
            </span>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-white/45 py-3 text-center">
              No spins yet — use your starter Free Ticket!
            </p>
          ) : (
            <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-1">
              {history.slice(0, 6).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-white/[0.06] last:border-0"
                >
                  <span className="text-white/85 truncate">{rec.label}</span>
                  <span className="text-amber-300 font-semibold tabular-nums shrink-0">
                    +{rec.starsWon} ⭐
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
