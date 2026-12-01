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

export function HeroTitle({
  betaCount,
  maxBetaCount = BETA_MAX_ACCOUNTS,
}: HeroTitleProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [countdown, setCountdown] = useState(() => getChristmasCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getChristmasCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const safeCount = betaCount !== null ? Math.min(maxBetaCount, Math.max(0, betaCount)) : null;
  const isFull = safeCount !== null && safeCount >= maxBetaCount;
  const spotsLeft = safeCount !== null ? Math.max(0, maxBetaCount - safeCount) : null;

  return (
    <section
      id="top"
      className="relative min-h-dvh w-full flex flex-col items-center justify-center gap-4 sm:gap-5 px-5 sm:px-6 select-none"
    >
      {/* Draped Christmas fairy lights across the top edge */}
      <div className="fixed inset-x-0 top-0 z-30 pointer-events-none">
        <ChristmasLightsBar bulbCount={22} />
      </div>

      {/* Festive holiday logo with subtle North Pole aura & burst click */}
      <button
        type="button"
        onClick={() => triggerSnowBurst()}
        title="Click for a snow flurry!"
        className="relative cursor-pointer focus:outline-none group"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 rounded-full blur-2xl opacity-65 group-hover:opacity-95 transition-opacity"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.32) 0%, rgba(16, 185, 129, 0.22) 45%, rgba(225, 29, 72, 0.18) 75%, transparent 100%)',
          }}
        />
        <motion.img
          src="/logo.png"
          alt="Talky v3 logo"
          referrerPolicy="no-referrer"
          whileHover={{
            scale: 1.09,
            y: -4,
            filter: 'drop-shadow(0 0 28px rgba(186,230,253,0.6))',
          }}
          transition={{ type: 'spring', stiffness: 380, damping: 22 }}
          className="relative w-28 h-28 sm:w-40 sm:h-40 object-contain pointer-events-auto will-change-transform"
        />
      </button>

      {/* Centered frosted-white bold text with festive winter hover shimmer */}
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

          const festiveColor =
            index % 3 === 0
              ? 'rgba(186, 230, 253, 0.55)'
              : index % 3 === 1
                ? 'rgba(110, 231, 183, 0.52)'
                : 'rgba(251, 113, 133, 0.52)';

          return (
            <motion.span
              key={`char-${index}`}
              aria-hidden="true"
              className="inline-block text-white will-change-transform"
              animate={
                isHovered
                  ? {
                      y: [0, -10, -4],
                      scale: [1, 1.08, 1.04],
                      filter: [
                        'drop-shadow(0 0 0px rgba(255,255,255,0))',
                        `drop-shadow(0 0 28px ${festiveColor})`,
                        'drop-shadow(0 0 18px rgba(224,242,254,0.34))',
                      ],
                    }
                  : {
                      y: 0,
                      scale: 1,
                      filter: 'drop-shadow(0 0 10px rgba(186,230,253,0.16))',
                    }
              }
              whileHover={{
                y: -14,
                scale: 1.14,
                transition: { type: 'spring', stiffness: 500, damping: 18 },
              }}
              transition={{
                duration: 0.42,
                delay: isHovered ? index * 0.032 : (TITLE_CHARS.length - index) * 0.015,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              {char}
            </motion.span>
          );
        })}
      </motion.h1>

      {/* Unboxed Beta Counter & Live Christmas Countdown directly under Talky v3! */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, delay: 0.06 }}
        className="text-center space-y-1.5 tabular-nums"
      >
        <p className="text-base sm:text-lg font-semibold text-white/90">
          {safeCount !== null ? `${safeCount} / ${maxBetaCount}` : `— / ${maxBetaCount}`} signed up
        </p>
        <p
          className={`text-sm sm:text-base font-medium ${
            isFull ? 'text-rose-300' : 'text-sky-100/70'
          }`}
        >
          Spaces left: {spotsLeft !== null ? spotsLeft : '—'}
        </p>
        <p className="pt-1 text-xs sm:text-sm font-medium text-emerald-200/85 inline-flex items-center justify-center gap-1.5">
          <Snowflake className="w-3.5 h-3.5 text-sky-300" />
          <span>Winter Christmas Edition</span>
          <span className="text-white/35">·</span>
          <span className="text-rose-200/90">{countdown.label}</span>
        </p>
      </motion.div>
    </section>
  );
}
