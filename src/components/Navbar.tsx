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
        ? 'Snow On'
        : 'Snow Off';

  return (
    <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] sm:top-6 sm:right-6 z-40 flex items-center gap-2">
      <PWAInstallButton />
      <motion.button
        type="button"
        onClick={cycleSnow}
        whileHover={{ scale: 1.04, y: -1 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        title="Toggle snowfall intensity (Gentle / Blizzard / Off)"
        aria-label={`Snowfall mode: ${snowLabel}. Click to switch.`}
        className={`mac-glass-subtle px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          snowMode === 'off'
            ? 'text-white/50 hover:text-white'
            : snowMode === 'blizzard'
              ? 'text-white border-white/45'
              : 'text-white/85 hover:text-white'
        }`}
      >
        <Snowflake className="w-3.5 h-3.5 text-white/85" />
        <span className="hidden sm:inline">{snowLabel}</span>
      </motion.button>

      <motion.button
        type="button"
        onClick={onOpenLogin}
        whileHover={{ scale: 1.03, y: -1 }}
        whileTap={{ scale: 0.97 }}
        transition={{ duration: 0.1, ease: [0.2, 0, 0, 1] }}
        className="mac-glass-button glass-sheen-layer group flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span>{isSignedIn ? 'Open App' : 'Log in'}</span>
        <ArrowRight className="w-4 h-4 text-white/85 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
      </motion.button>
    </div>
  );
}
