import { ArrowRight, Snowflake } from 'lucide-react';
import { motion } from 'motion/react';
import { useSnowMode } from '../lib/snowfall';
import { PWAInstallButton } from './PWAInstallModal';

interface NavbarProps {
  isSignedIn?: boolean;
  onOpenLogin: () => void;
}

export function Navbar({ isSignedIn = false, onOpenLogin }: NavbarProps) {
  const [snowMode, , cycleSnow] = useSnowMode();

  const snowLabel =
    snowMode === 'blizzard'
      ? 'Blizzard'
      : snowMode === 'gentle'
        ? 'Snow'
        : 'Off';

  return (
    <header className="fixed inset-x-0 top-0 z-40 pt-[max(0.85rem,env(safe-area-inset-top))] px-4 sm:px-8 pointer-events-none">
      <div className="mx-auto max-w-6xl h-12 flex items-center justify-between gap-3">
        <a
          href="#/"
          className="pointer-events-auto inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-white/[0.04] transition-colors whitespace-nowrap shrink-0"
        >
          <img
            src="/logo.png?v=5"
            alt="Talky v3"
            referrerPolicy="no-referrer"
            className="w-6 h-6 object-contain"
          />
          <span
            className="text-sm font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Talky
          </span>
          <span className="text-[11px] font-mono text-white/45">v3</span>
        </a>

        <div className="pointer-events-auto flex items-center gap-2">
          <PWAInstallButton />

          <motion.button
            type="button"
            onClick={cycleSnow}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
            title="Toggle snowfall intensity (Gentle / Blizzard / Off)"
            aria-label={`Snowfall mode: ${snowLabel}. Click to switch.`}
            className={`mac-glass-subtle h-9 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              snowMode === 'off'
                ? 'text-white/45 hover:text-white'
                : snowMode === 'blizzard'
                  ? 'text-white border-white/40'
                  : 'text-white/85 hover:text-white'
            }`}
          >
            <Snowflake className="w-3.5 h-3.5 text-white/85" />
            <span className="hidden sm:inline">{snowLabel}</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={onOpenLogin}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
            className="mac-glass-button glass-sheen-layer group h-9 flex items-center gap-1.5 px-4 rounded-xl text-xs sm:text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>{isSignedIn ? 'Open App' : 'Log in'}</span>
            <ArrowRight className="w-3.5 h-3.5 text-white/85 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
          </motion.button>
        </div>
      </div>
    </header>
  );
}
