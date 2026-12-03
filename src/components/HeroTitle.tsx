import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Snowflake } from 'lucide-react';
import { BETA_MAX_ACCOUNTS } from '../lib/storage';
import { getChristmasCountdown, triggerSnowBurst } from '../lib/snowfall';
import { ChristmasLightsBar } from './ChristmasLightsBar';

const TITLE_CHARS = Array.from('Talky v3!');

interface HeroTitleProps {
  betaCount: number | null;
  maxBetaCount?: number;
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
    <p className="pt-1 text-xs sm:text-sm font-medium text-white/75 inline-flex items-center justify-center gap-1.5">
      <Snowflake className="w-3.5 h-3.5 text-white/85" />
      <span>Winter Edition</span>
      <span className="text-white/35">·</span>
      <span className="text-white/60">{countdown.label}</span>
    </p>
  );
}

export function HeroTitle({
  betaCount,
  maxBetaCount = BETA_MAX_ACCOUNTS,
}: HeroTitleProps) {
  const [isHovered, setIsHovered] = useState(false);

  const safeCount = betaCount !== null ? Math.min(maxBetaCount, Math.max(0, betaCount)) : null;
  const isFull = safeCount !== null && safeCount >= maxBetaCount;
  const spotsLeft = safeCount !== null ? Math.max(0, maxBetaCount - safeCount) : null;

  return (
    <section
      id="top"
      className="relative min-h-dvh w-full flex flex-col items-center justify-center gap-4 sm:gap-5 px-5 sm:px-6 select-none"
    >
      {/* Monochrome frosted lights across top edge */}
      <div className="fixed inset-x-0 top-0 z-30 pointer-events-none">
        <ChristmasLightsBar bulbCount={22} />
      </div>

      {/* Monochrome hero logo with radial spotlight & burst click */}
      <button
        type="button"
        onClick={() => triggerSnowBurst()}
        title="Click for a snow flurry!"
        className="relative cursor-pointer focus:outline-none group"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 rounded-full opacity-55 group-hover:opacity-90 transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 48%, transparent 72%)',
          }}
        />
        <motion.img
          src="/logo.png?v=4"
          alt="Talky v3 logo"
          referrerPolicy="no-referrer"
          whileHover={{
            scale: 1.07,
            y: -3,
          }}
          transition={{ duration: 0.14, ease: [0.2, 0, 0, 1] }}
          className="relative w-28 h-28 sm:w-40 sm:h-40 object-contain pointer-events-auto will-change-transform"
        />
      </button>

      {/* Centered frosted-white bold text with crisp silver hover shimmer */}
      <motion.h1
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        className="inline-flex items-baseline justify-center text-center text-white font-extrabold tracking-tight cursor-default"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(2.75rem, 11vw, 7.25rem)',
          lineHeight: 1.05,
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
              className="inline-block text-white will-change-transform"
              animate={
                isHovered
                  ? {
                      y: [0, -8, -3],
                      scale: [1, 1.06, 1.02],
                    }
                  : {
                      y: 0,
                      scale: 1,
                    }
              }
              whileHover={{
                y: -12,
                scale: 1.12,
                transition: { duration: 0.12, ease: [0.2, 0, 0, 1] },
              }}
              transition={{
                duration: 0.24,
                delay: isHovered ? index * 0.022 : (TITLE_CHARS.length - index) * 0.01,
                ease: [0.2, 0, 0, 1],
              }}
            >
              {char}
            </motion.span>
          );
        })}
      </motion.h1>

      {/* Unboxed Beta Counter & Live Countdown directly under Talky v3! */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
        className="text-center space-y-1.5 tabular-nums"
      >
        <p className="text-base sm:text-lg font-semibold text-white/95">
          {safeCount !== null ? `${safeCount} / ${maxBetaCount}` : `— / ${maxBetaCount}`} signed up
        </p>
        <p
          className={`text-sm sm:text-base font-medium ${
            isFull ? 'text-rose-300' : 'text-white/65'
          }`}
        >
          Spaces left: {spotsLeft !== null ? spotsLeft : '—'}
        </p>
        <LaunchCountdown />
      </motion.div>
    </section>
  );
}
