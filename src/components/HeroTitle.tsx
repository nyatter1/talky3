import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { BETA_MAX_ACCOUNTS } from '../lib/storage';
import { getChristmasCountdown, triggerSnowBurst } from '../lib/snowfall';

const TITLE_CHARS = Array.from('Talky v3!');

interface HeroTitleProps {
  betaCount: number | null;
  maxBetaCount?: number;
  isSignedIn?: boolean;
  onPrimaryAction?: () => void;
  onCreateAccount?: () => void;
}

function LaunchCountdown() {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getChristmasCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <p className="text-xs sm:text-sm font-medium text-white/50 inline-flex items-center justify-center gap-1.5 tabular-nums">
      <span className="text-white/75">Winter Edition</span>
      <span className="text-white/25">·</span>
      <span>{countdown.label}</span>
    </p>
  );
}

export function HeroTitle({
  betaCount,
  maxBetaCount = BETA_MAX_ACCOUNTS,
  isSignedIn = false,
  onPrimaryAction,
  onCreateAccount,
}: HeroTitleProps) {
  const [isHovered, setIsHovered] = useState(false);

  const safeCount = betaCount !== null ? Math.min(maxBetaCount, Math.max(0, betaCount)) : null;
  const isFull = safeCount !== null && safeCount >= maxBetaCount;
  const spotsLeft = safeCount !== null ? Math.max(0, maxBetaCount - safeCount) : null;

  return (
    <section
      id="top"
      className="relative min-h-dvh w-full flex flex-col items-center justify-center pt-16 pb-10 px-5 sm:px-6 select-none"
    >
      <div className="w-full max-w-2xl mx-auto flex flex-col items-center text-center gap-5 sm:gap-6">
        {/* Monochrome hero logo with radial spotlight & burst click */}
        <button
          type="button"
          onClick={() => triggerSnowBurst()}
          title="Click for a snow flurry!"
          className="relative cursor-pointer focus:outline-none group"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-6 rounded-full opacity-55 group-hover:opacity-95 transition-opacity duration-200"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 48%, transparent 72%)',
            }}
          />
          <motion.img
            src="/logo.png?v=5"
            alt="Talky v3 logo"
            referrerPolicy="no-referrer"
            whileHover={{ scale: 1.06, y: -3 }}
            transition={{ duration: 0.15, ease: [0.2, 0, 0, 1] }}
            className="relative w-24 h-24 sm:w-32 sm:h-32 object-contain pointer-events-auto"
          />
        </button>

        {/* Centered frosted-white bold title */}
        <div className="space-y-3">
          <motion.h1
            onHoverStart={() => setIsHovered(true)}
            onHoverEnd={() => setIsHovered(false)}
            className="inline-flex items-baseline justify-center text-center text-white font-extrabold tracking-tight cursor-default"
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.85rem, 10vw, 6.25rem)',
              lineHeight: 1.02,
            }}
            aria-label="Talky v3!"
          >
            {TITLE_CHARS.map((char, index) => {
              if (char === ' ') {
                return (
                  <span key={`space-${index}`} className="inline-block w-[0.26em]" aria-hidden="true" />
                );
              }

              return (
                <motion.span
                  key={`char-${index}`}
                  aria-hidden="true"
                  className="inline-block text-white"
                  animate={
                    isHovered
                      ? {
                          y: [0, -7, -2],
                          scale: [1, 1.05, 1.01],
                        }
                      : {
                          y: 0,
                          scale: 1,
                        }
                  }
                  whileHover={{
                    y: -10,
                    scale: 1.1,
                    transition: { duration: 0.12, ease: [0.2, 0, 0, 1] },
                  }}
                  transition={{
                    duration: 0.22,
                    delay: isHovered ? index * 0.02 : (TITLE_CHARS.length - index) * 0.008,
                    ease: [0.2, 0, 0, 1],
                  }}
                >
                  {char}
                </motion.span>
              );
            })}
          </motion.h1>

          <p className="max-w-md mx-auto text-sm sm:text-base text-white/55 font-normal leading-relaxed">
            A calm, dark frosted glass space for servers, voice rooms, and direct messages.
          </p>
        </div>

        {/* Clean Primary CTA Row */}
        {onPrimaryAction && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="flex flex-wrap items-center justify-center gap-3 pt-1"
          >
            <motion.button
              type="button"
              onClick={onPrimaryAction}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
              className="group h-11 px-6 rounded-xl bg-white hover:bg-neutral-200 text-black text-sm font-semibold inline-flex items-center gap-2 shadow-[0_8px_28px_rgba(255,255,255,0.14)] cursor-pointer transition-colors"
            >
              <span>{isSignedIn ? 'Open Talky' : 'Sign in'}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </motion.button>

            {!isSignedIn && onCreateAccount && !isFull && (
              <motion.button
                type="button"
                onClick={onCreateAccount}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
                className="mac-glass-subtle h-11 px-5 rounded-xl text-sm font-semibold text-white/90 hover:text-white hover:border-white/25 cursor-pointer transition-colors"
              >
                Create account
              </motion.button>
            )}
          </motion.div>
        )}

        {/* Unboxed Beta Counter, Hairline Progress Bar & Live Countdown */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, delay: 0.04, ease: [0.2, 0, 0, 1] }}
          className="pt-2 w-full max-w-[260px] flex flex-col items-center gap-2 tabular-nums"
        >
          <p className="text-xs sm:text-sm font-medium text-white/75 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span className="text-white/95 font-semibold">
              {safeCount !== null ? `${safeCount} / ${maxBetaCount}` : `— / ${maxBetaCount}`} signed up
            </span>
            <span className="text-white/25">·</span>
            <span className={isFull ? 'text-rose-300 font-semibold' : 'text-white/60'}>
              {isFull ? 'Beta full' : `${spotsLeft !== null ? spotsLeft : '—'} left`}
            </span>
          </p>
          <div className="w-full h-1 rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                isFull ? 'bg-rose-400' : 'bg-white/75'
              }`}
              style={{
                width: `${safeCount !== null && maxBetaCount > 0 ? Math.min(100, Math.round((safeCount / maxBetaCount) * 100)) : 0}%`,
              }}
            />
          </div>
          <LaunchCountdown />
        </motion.div>
      </div>
    </section>
  );
}
