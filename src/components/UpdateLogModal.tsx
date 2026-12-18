import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Gift,
  Snowflake,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  LATEST_UPDATE_DROP,
  UPDATE_LOG,
  type UpdateDrop,
  type UpdateLogEntry,
} from '../data/updateLog';

interface UpdateLogModalProps {
  open: boolean;
  drop?: UpdateDrop;
  onClose: () => void;
}

const CHRISTMAS_LIGHTS = [
  { fill: '#ef4444', glow: 'rgba(239, 68, 68, 0.85)' },   // Holly Red
  { fill: '#facc15', glow: 'rgba(250, 204, 21, 0.85)' },  // Warm Gold
  { fill: '#22c55e', glow: 'rgba(34, 197, 94, 0.85)' },   // Pine Green
  { fill: '#f8fafc', glow: 'rgba(248, 250, 252, 0.85)' }, // Frost White
];

const TAG_STYLES: Record<
  UpdateLogEntry['tag'],
  { label: string; colorClass: string; dotClass: string }
> = {
  Features: {
    label: 'New',
    colorClass: 'text-emerald-300',
    dotClass: 'bg-emerald-400',
  },
  Design: {
    label: 'Design',
    colorClass: 'text-amber-200',
    dotClass: 'bg-amber-300',
  },
  Fixes: {
    label: 'Patch',
    colorClass: 'text-rose-300',
    dotClass: 'bg-rose-400',
  },
  Backend: {
    label: 'System',
    colorClass: 'text-sky-300',
    dotClass: 'bg-sky-400',
  },
};

function HolidayLightsGarland() {
  const bulbs = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const color = CHRISTMAS_LIGHTS[i % CHRISTMAS_LIGHTS.length];
        const xPct = ((i + 0.5) / 16) * 100;
        const drop = i % 2 === 0 ? 5 : 8;
        return {
          id: i,
          color,
          xPct,
          drop,
          delay: `${(i % 4) * 0.45}s`,
        };
      }),
    [],
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none relative w-full h-5 overflow-hidden"
    >
      <svg
        viewBox="0 0 800 20"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <path
          d="M0,2 Q100,11 200,4 T400,4 T600,4 T800,3"
          fill="none"
          stroke="rgba(134, 239, 172, 0.28)"
          strokeWidth="1.5"
        />
      </svg>
      <div className="absolute inset-0">
        {bulbs.map((b) => (
          <span
            key={b.id}
            style={{
              left: `${b.xPct}%`,
              top: `${b.drop}px`,
              backgroundColor: b.color.fill,
              boxShadow: `0 0 8px ${b.color.glow}`,
              animationDelay: b.delay,
            }}
            className="absolute -translate-x-1/2 w-[6px] h-[8px] rounded-full animate-christmas-bulb"
          />
        ))}
      </div>
    </div>
  );
}

function HollyClusterSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Left leaf */}
      <path
        d="M23 16C16 6 5 7 3 15C8 17 11 21 15 24C19 23 22 20 23 16Z"
        fill="#166534"
        stroke="#4ade80"
        strokeWidth="0.9"
        strokeOpacity="0.45"
      />
      {/* Right leaf */}
      <path
        d="M25 16C32 6 43 7 45 15C40 17 37 21 33 24C29 23 26 20 25 16Z"
        fill="#14532d"
        stroke="#4ade80"
        strokeWidth="0.9"
        strokeOpacity="0.45"
      />
      {/* Berries */}
      <circle cx="24" cy="14" r="3.4" fill="#dc2626" />
      <circle cx="20.5" cy="18.2" r="3.1" fill="#ef4444" />
      <circle cx="27.5" cy="18.2" r="3.1" fill="#b91c1c" />
      <circle cx="23.2" cy="12.8" r="1" fill="#fecaca" opacity="0.8" />
    </svg>
  );
}

export function UpdateLogModal({
  open,
  drop = LATEST_UPDATE_DROP,
  onClose,
}: UpdateLogModalProps) {
  const [showAllNotes, setShowAllNotes] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowAllNotes(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const latestEntries = useMemo(() => {
    const idSet = new Set(drop.entryNumbers);
    const matched = UPDATE_LOG.filter((e) => idSet.has(e.number));
    return matched.length > 0 ? matched : UPDATE_LOG.slice(0, 6);
  }, [drop.entryNumbers]);

  const olderEntries = useMemo(() => {
    const idSet = new Set(latestEntries.map((e) => e.number));
    return UPDATE_LOG.filter((e) => !idSet.has(e.number));
  }, [latestEntries]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="talky-updates-title"
          className="fixed inset-0 z-[150] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/72 backdrop-blur-sm"
          />

          {/* Centered Christmas Updates Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            style={{
              background:
                'linear-gradient(180deg, rgba(16, 28, 22, 0.97) 0%, rgba(11, 12, 16, 0.985) 48%, rgba(24, 12, 15, 0.975) 100%)',
            }}
            className="relative w-full max-w-[540px] max-h-[min(680px,calc(100dvh-2rem))] flex flex-col rounded-3xl border border-white/[0.14] shadow-[0_32px_80px_rgba(0,0,0,0.85),0_0_0_1px_rgba(250,204,21,0.08)] overflow-hidden text-white"
          >
            {/* Subtle festive radial glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-44"
              style={{
                background:
                  'radial-gradient(ellipse 65% 85% at 50% 0%, rgba(220, 38, 38, 0.2) 0%, rgba(22, 163, 74, 0.12) 48%, transparent 80%)',
              }}
            />

            {/* Top snow-frosted rim & string lights */}
            <div className="relative z-10 shrink-0">
              <div
                aria-hidden="true"
                className="h-[2px] w-full"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.65) 20%, rgba(254,240,138,0.6) 50%, rgba(255,255,255,0.65) 80%, transparent 100%)',
                }}
              />
              <HolidayLightsGarland />
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close updates"
              className="absolute top-6 right-4 z-20 w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/65 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Centered Christmas Header */}
            <div className="relative z-10 shrink-0 px-6 pt-2 pb-5 text-center border-b border-white/[0.08]">
              <div className="flex items-center justify-center mb-2">
                <HollyClusterSvg className="w-12 h-7" />
              </div>

              <div className="inline-flex items-center justify-center gap-2.5">
                <Snowflake className="w-5 h-5 text-sky-200/80 shrink-0" />
                <h2
                  id="talky-updates-title"
                  className="text-3xl sm:text-[34px] font-extrabold tracking-[0.12em] uppercase text-white"
                  style={{
                    fontFamily: 'var(--font-display)',
                    textShadow: '0 2px 20px rgba(254, 240, 138, 0.22)',
                  }}
                >
                  UPDATES
                </h2>
                <Snowflake className="w-5 h-5 text-sky-200/80 shrink-0" />
              </div>

              <p className="mt-2 text-xs font-medium text-amber-200/90 inline-flex items-center justify-center gap-1.5 tabular-nums w-full">
                <span>{drop.version}</span>
                <span className="text-white/25">·</span>
                <span className="text-white/60">{drop.date}</span>
              </p>

              <p className="mt-1.5 text-xs sm:text-[13px] text-white/65 max-w-sm mx-auto leading-relaxed">
                {drop.subtitle}
              </p>
            </div>

            {/* Scrollable Updates & Patches List */}
            <div className="relative z-10 flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
              <div className="divide-y divide-white/[0.07]">
                {latestEntries.map((entry) => {
                  const tagMeta = TAG_STYLES[entry.tag];
                  return (
                    <article
                      key={entry.number}
                      className="py-3.5 first:pt-1 last:pb-1 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className={`mt-[7px] w-2 h-2 rounded-full shrink-0 ${tagMeta.dotClass}`}
                          />
                          <h3 className="text-sm font-semibold text-white leading-snug">
                            {entry.title}
                          </h3>
                        </div>
                        <span
                          className={`text-[10.5px] font-semibold uppercase tracking-wider shrink-0 mt-0.5 tabular-nums ${tagMeta.colorClass}`}
                        >
                          {tagMeta.label}
                        </span>
                      </div>
                      <p className="pl-[18px] text-[12.5px] leading-relaxed text-white/65">
                        {entry.summary}
                      </p>
                    </article>
                  );
                })}
              </div>

              {/* Expandable Older Patch Notes */}
              {olderEntries.length > 0 && showAllNotes && (
                <div className="pt-3 border-t border-white/[0.08] space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40 flex items-center gap-1.5">
                    <Wrench className="w-3 h-3" />
                    <span>Earlier Patch Notes</span>
                  </p>
                  <div className="divide-y divide-white/[0.06]">
                    {olderEntries.map((entry) => {
                      const tagMeta = TAG_STYLES[entry.tag];
                      return (
                        <article key={entry.number} className="py-3 space-y-1">
                          <div className="flex items-baseline justify-between gap-3">
                            <h4 className="text-[13px] font-medium text-white/90">
                              <span className="text-white/35 font-mono text-[11px] mr-1.5 tabular-nums">
                                #{entry.number}
                              </span>
                              {entry.title}
                            </h4>
                            <span
                              className={`text-[10px] font-semibold uppercase tracking-wider shrink-0 ${tagMeta.colorClass}`}
                            >
                              {tagMeta.label}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed text-white/50">
                            {entry.summary}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Festive Footer */}
            <div className="relative z-10 shrink-0 px-5 sm:px-6 py-4 border-t border-white/[0.08] bg-black/25 flex items-center justify-between gap-3">
              {olderEntries.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAllNotes((prev) => !prev)}
                  className="h-9 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-white/75 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200/80" />
                  <span>{showAllNotes ? 'Hide earlier' : 'Earlier notes'}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-150 ${
                      showAllNotes ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={onClose}
                className="h-10 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(220,38,38,0.35)] border border-red-400/30 transition-colors cursor-pointer"
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>Got it</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
