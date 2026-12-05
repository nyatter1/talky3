import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import {
  subscribeToGlobalCheatTokenAnnouncement,
  type CheatTokenAnnouncement,
} from '../lib/cheatMenu';

export function GlobalCheatTokenBanner() {
  const [announcement, setAnnouncement] = useState<CheatTokenAnnouncement | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    return subscribeToGlobalCheatTokenAnnouncement((incoming) => {
      setAnnouncement(incoming);
      setNowMs(Date.now());
    });
  }, []);

  const isVisible =
    Boolean(announcement) &&
    announcement!.id !== dismissedId &&
    nowMs < announcement!.expiresAt;

  useEffect(() => {
    if (!announcement || !isVisible) return;
    const msLeft = Math.max(250, announcement.expiresAt - Date.now());
    const timer = window.setTimeout(() => {
      setNowMs(Date.now());
    }, msLeft + 50);
    return () => window.clearTimeout(timer);
  }, [announcement, isVisible]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isVisible && announcement && (
        <motion.header
          key={announcement.id}
          initial={{ opacity: 0, y: -36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -28 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="fixed top-0 inset-x-0 z-[9500] px-3 pt-[max(0.5rem,env(safe-area-inset-top))] pointer-events-none flex justify-center"
        >
          <div className="pointer-events-auto max-w-2xl w-full sm:w-auto rounded-2xl border border-amber-300/45 bg-gradient-to-r from-[#171104]/95 via-[#0e0c07]/95 to-[#171104]/95 backdrop-blur-xl px-4 py-2.5 shadow-[0_12px_40px_rgba(245,158,11,0.28)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
              <p className="text-xs sm:text-sm font-medium text-white truncate">
                <span className="font-bold text-amber-200">
                  @{announcement.username}
                </span>{' '}
                has found{' '}
                <span className="font-extrabold uppercase tracking-wider text-amber-300">
                  the Cheat Token
                </span>
                {announcement.gameName ? (
                  <span className="text-white/75">
                    {' '}
                    in {announcement.gameName}
                  </span>
                ) : null}
                !
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDismissedId(announcement.id)}
              aria-label="Dismiss announcement"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.header>
      )}
    </AnimatePresence>,
    document.body,
  );
}
