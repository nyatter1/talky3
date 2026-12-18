import { ArrowRight, Snowflake } from 'lucide-react';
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
      <div className="mx-auto max-w-5xl h-12 px-2.5 sm:px-3 rounded-2xl bg-[#090a0d]/60 backdrop-blur-xl border border-white/[0.08] flex items-center justify-between gap-3">
        <a
          href="#/"
          className="pointer-events-auto inline-flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
        >
          <img
            src="/logo.png?v=5"
            alt="Talky"
            referrerPolicy="no-referrer"
            className="w-6 h-6 object-contain"
          />
          <span
            className="text-sm font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Talky
          </span>
        </a>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <PWAInstallButton />

          <button
            type="button"
            onClick={cycleSnow}
            title="Toggle snowfall intensity (Gentle / Blizzard / Off)"
            aria-label={`Snowfall mode: ${snowLabel}. Click to switch.`}
            className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              snowMode === 'off'
                ? 'text-white/40 hover:text-white/80 hover:bg-white/[0.06]'
                : snowMode === 'blizzard'
                  ? 'text-white bg-white/[0.1]'
                  : 'text-white/75 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Snowflake className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{snowLabel}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLogin}
            className="group h-8 flex items-center gap-1.5 px-3.5 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ml-1"
          >
            <span>{isSignedIn ? 'Open App' : 'Log in'}</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 ease-out group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
