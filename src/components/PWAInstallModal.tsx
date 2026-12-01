import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

interface InstallAppContentProps {
  compact?: boolean;
}

export function InstallAppContent({ compact = false }: InstallAppContentProps) {
  const {
    isInstallable,
    isInstalled,
    installState,
    statusMessage,
    isInIframe,
    isIOS,
    isAndroid,
    install,
  } = usePWAInstall();
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);
  const [installAttemptedDismiss, setInstallAttemptedDismiss] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : '';

  async function handleInstallClick() {
    setInstalling(true);
    setInstallAttemptedDismiss(false);
    try {
      const accepted = await install();
      if (!accepted) {
        setInstallAttemptedDismiss(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  async function handleCopyUrl() {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Hero Banner Card */}
      <div className="mac-glass-subtle rounded-2xl p-4 sm:p-5 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/pwa-192x192.png"
            alt="Talky v3 App Icon"
            className="w-14 h-14 rounded-2xl border border-white/20 shadow-lg shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2
                className="text-base font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Talky v3 App
              </h2>
              {isInstalled ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Installed
                </span>
              ) : installState === 'installing' ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[11px] font-semibold text-amber-200">
                  Installing...
                </span>
              ) : isInstallable ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/40 text-[11px] font-semibold text-sky-200">
                  Ready to Install
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/15 text-[11px] font-medium text-white/75">
                  Mobile & Desktop PWA
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-white/60 leading-relaxed">
              Install Talky v3 directly onto your phone home screen or desktop as a full-screen standalone app with offline caching.
            </p>
          </div>
        </div>

        {!isInstalled && isInstallable && installState !== 'installing' && (
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="shrink-0 h-10 px-5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/50 text-sm font-semibold text-emerald-100 flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(16,185,129,0.22)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{installing ? 'Opening...' : 'Install App'}</span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div
          className={`rounded-xl px-3.5 py-2.5 border text-xs leading-relaxed ${
            installState === 'failed'
              ? 'bg-amber-500/10 border-amber-400/35 text-amber-100'
              : 'bg-sky-500/10 border-sky-400/35 text-sky-100'
          }`}
        >
          {statusMessage}
        </div>
      )}

      {installAttemptedDismiss && !statusMessage && (
        <div className="rounded-xl px-3.5 py-2.5 bg-white/[0.05] border border-white/12 text-xs text-white/75">
          Install prompt was dismissed — you can install anytime from your browser menu (⋮ → Install app) when ready.
        </div>
      )}

      {isInIframe && !isInstalled && (
        <div className="rounded-xl p-3.5 bg-sky-500/10 border border-sky-400/30 space-y-2.5">
          <p className="text-xs text-sky-100/90 leading-relaxed">
            You are viewing Talky v3 inside an embedded preview frame. Browsers block installing apps from inside preview frames — open the direct app URL in Chrome (Android) or Safari (iPhone) to install properly.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/45 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open App Tab</span>
            </a>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span className="text-emerald-200">Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Phone Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Platform Guides */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Android Guide */}
        <div
          className={`mac-glass-subtle rounded-xl p-4 border space-y-2 ${
            isAndroid
              ? 'border-emerald-400/45 bg-emerald-500/[0.07]'
              : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>Android (App / WebAPK)</span>
          </div>
          <ol className="text-xs text-white/70 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky v3 in Chrome, Edge, or Brave on your phone.</li>
            <li>
              Tap the <strong className="text-white">Install App</strong> button here or open the browser <strong className="text-white">⋮</strong> menu.
            </li>
            <li>
              Tap <strong className="text-white">Install app</strong> (or <strong className="text-white">Add to Home screen</strong>) to install it like a native Android app.
            </li>
          </ol>
        </div>

        {/* iOS Guide */}
        <div
          className={`mac-glass-subtle rounded-xl p-4 border space-y-2 ${
            isIOS
              ? 'border-sky-400/45 bg-sky-500/[0.07]'
              : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Share className="w-4 h-4 text-sky-300 shrink-0" />
            <span>iPhone &amp; iPad (Safari)</span>
          </div>
          <ol className="text-xs text-white/70 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky v3 in <strong className="text-white">Safari</strong> on iOS.</li>
            <li>
              Tap the <strong className="text-white">Share</strong> button in the bottom or top toolbar.
            </li>
            <li>
              Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
            </li>
          </ol>
        </div>
      </div>

      {/* Standalone .apk Guide & Copy Link */}
      <div className="mac-glass-subtle rounded-xl p-4 border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Monitor className="w-4 h-4 text-white/70 shrink-0" />
            <span>Need a downloadable .apk file?</span>
          </div>
          {!isInIframe && appUrl && (
            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-[11px] font-medium text-white/90 inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-300" />
                  <span className="text-emerald-200">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy App URL</span>
                </>
              )}
            </button>
          )}
        </div>
        <p className="text-[11px] text-white/60 leading-relaxed">
          Chrome&apos;s <strong className="text-white/85">Install app</strong> already creates a native Android WebAPK on your phone. If you want a shareable <code className="text-white/85">.apk</code> installer file, paste your public Shared App URL into <strong className="text-white/85">PWABuilder</strong> (<span className="text-white/75">pwabuilder.com → Package for stores → Android</span>) or run <code className="text-white/85">npx @bubblewrap/cli init</code> on a computer with Java/Android SDK.
        </p>
      </div>
    </div>
  );
}

interface InstallAppModalProps {
  onClose: () => void;
}

export function InstallAppModal({ onClose }: InstallAppModalProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        onClick={(e) => e.stopPropagation()}
        className="mac-glass w-full max-w-xl rounded-2xl border border-white/20 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h1
                className="text-base font-bold text-white leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Install Talky v3
              </h1>
              <p className="text-[11px] text-white/55">
                Get the mobile &amp; desktop app on your device
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[80dvh] overflow-y-auto">
          <InstallAppContent compact />
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setModalOpen(true);
      }
    } else {
      setModalOpen(true);
    }
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={handleClick}
        whileHover={{ scale: 1.04, y: -1 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        title="Download / Install Talky v3 App"
        aria-label="Install Talky v3 App"
        className={`mac-glass-subtle px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          isInstallable
            ? 'text-emerald-200 border-emerald-400/45 hover:text-white'
            : 'text-white/80 hover:text-white'
        }`}
      >
        <Download className="w-3.5 h-3.5 text-emerald-300" />
        <span className="hidden sm:inline">Install App</span>
      </motion.button>

      {modalOpen && <InstallAppModal onClose={() => setModalOpen(false)} />}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500/95 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white shadow-lg border border-amber-300/40">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached app shell active.</span>
    </div>
  );
}
