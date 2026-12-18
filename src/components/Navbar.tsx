import { ArrowRight } from 'lucide-react';

interface NavbarProps {
  isSignedIn?: boolean;
  onOpenLogin: () => void;
  onOpenInstall?: () => void;
}

export function Navbar({ isSignedIn = false, onOpenLogin, onOpenInstall }: NavbarProps) {
  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-white/[0.06] bg-[var(--talky-bg,#050505)]/80 backdrop-blur-xl">
      <div className="mx-auto max-w-6xl h-16 px-5 sm:px-8 flex items-center justify-between gap-8">
        {/* Zone 1: Single brand wordmark */}
        <a
          href="#/"
          className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Talky
        </a>

        {/* Zone 2: Clean single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-white/60">
          <button
            type="button"
            onClick={() => scrollToSection('preview')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Preview
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('features')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('themes')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Themes
          </button>
          {onOpenInstall && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              App Shortcut
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenLogin}
            className="group h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>{isSignedIn ? 'Open App' : 'Log in'}</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
