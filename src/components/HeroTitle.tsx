import { useState } from 'react';
import { motion } from 'motion/react';

const TITLE_CHARS = Array.from('Talky v3!');

export function HeroTitle() {
  const [isHovered, setIsHovered] = useState(false);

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
    </section>
  );
}
