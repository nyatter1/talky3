import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, Users } from 'lucide-react';
import { BETA_MAX_ACCOUNTS } from '../lib/storage';

const TITLE_CHARS = Array.from('Talky v3!');

interface HeroTitleProps {
  betaCount: number | null;
  maxBetaCount?: number;
  isSignedIn?: boolean;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenApp: () => void;
}

export function HeroTitle({
  betaCount,
  maxBetaCount = BETA_MAX_ACCOUNTS,
  isSignedIn = false,
  onOpenLogin,
  onOpenRegister,
  onOpenApp,
}: HeroTitleProps) {
  const [isHovered, setIsHovered] = useState(false);

  const safeCount = betaCount !== null ? Math.min(maxBetaCount, Math.max(0, betaCount)) : null;
  const isFull = safeCount !== null && safeCount >= maxBetaCount;
  const spotsLeft = safeCount !== null ? Math.max(0, maxBetaCount - safeCount) : null;
  const progressPct = safeCount !== null ? Math.min(100, (safeCount / maxBetaCount) * 100) : 0;

  return (
    <section
      id="top"
      className="relative min-h-screen w-full flex flex-col items-center justify-center gap-5 px-6 select-none"
    >
      <motion.img
        src="/logo.png"
        alt="Talky v3 logo"
        referrerPolicy="no-referrer"
        whileHover={{
          scale: 1.08,
          y: -4,
          filter: 'drop-shadow(0 0 24px rgba(255,255,255,0.4))',
        }}
        transition={{ type: 'spring', stiffness: 380, damping: 22 }}
        className="w-32 h-32 sm:w-40 sm:h-40 object-contain pointer-events-auto will-change-transform"
      />

      {/* Centered pure white bold text with NO background and fluid hover animation */}
      <motion.h1
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        className="inline-flex items-baseline justify-center text-center text-white font-extrabold tracking-tight cursor-default"
        style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'clamp(3.25rem, 9vw, 7.25rem)',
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
                      y: [0, -10, -4],
                      scale: [1, 1.08, 1.04],
                      filter: [
                        'drop-shadow(0 0 0px rgba(255,255,255,0))',
                        'drop-shadow(0 0 26px rgba(255,255,255,0.45))',
                        'drop-shadow(0 0 18px rgba(255,255,255,0.28))',
                      ],
                    }
                  : {
                      y: 0,
                      scale: 1,
                      filter: 'drop-shadow(0 0 0px rgba(255,255,255,0))',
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

      {/* Beta Tester Signup Counter & Entry Controls */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.08 }}
        className="mac-glass w-full max-w-[400px] rounded-2xl p-4 sm:p-5 border border-white/15 shadow-2xl space-y-3.5 mt-1"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/75">
            {isFull ? (
              <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            ) : (
              <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            )}
            <span>Closed Beta Access</span>
          </div>
          <span
            className={`text-sm font-bold tabular-nums ${
              isFull ? 'text-rose-300' : 'text-white'
            }`}
          >
            {safeCount !== null ? `${safeCount} / ${maxBetaCount}` : `— / ${maxBetaCount}`}{' '}
            signed up
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden border border-white/[0.08]">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isFull
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-emerald-400 to-sky-400'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="text-xs text-white/60 leading-relaxed">
          {safeCount === null
            ? 'Checking beta tester spots...'
            : isFull
              ? `All ${maxBetaCount} beta tester accounts are taken. Signups are currently closed.`
              : `${spotsLeft} of ${maxBetaCount} beta tester ${
                  spotsLeft === 1 ? 'spot' : 'spots'
                } remaining.`}
        </p>

        {isSignedIn ? (
          <button
            type="button"
            onClick={onOpenApp}
            className="w-full h-10 mac-glass-button glass-sheen-layer rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Open App</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              disabled={isFull}
              onClick={onOpenRegister}
              className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                isFull
                  ? 'bg-white/[0.05] border border-white/10 text-white/40 cursor-not-allowed'
                  : 'mac-glass-button glass-sheen-layer text-white cursor-pointer'
              }`}
            >
              {isFull ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Beta Full (20/20)</span>
                </>
              ) : (
                <span>Sign Up</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenLogin}
              className="h-10 rounded-xl bg-black/35 hover:bg-white/[0.1] border border-white/15 text-xs font-semibold text-white/90 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Log In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </motion.div>
    </section>
  );
}
