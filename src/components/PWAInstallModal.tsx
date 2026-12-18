import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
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
      {/* App Banner */}
      <div className="rounded-xl p-4 sm:p-5 border border-white/10 bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/logo.png?v=6"
            alt="Talky app icon"
            className="w-12 h-12 rounded-xl border border-white/12 bg-[var(--talky-sidebar,#0b0b0e)] object-contain p-1 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-white/45">
              <h2
                className="text-base font-bold text-white tracking-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Talky App Shortcut
              </h2>
              <span aria-hidden="true">·</span>
              {isInstalled ? (
                <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Installed
                </span>
              ) : isInstallable ? (
                <span className="text-emerald-300 font-medium">Ready</span>
              ) : (
                <span>Android · iOS · Browser</span>
              )}
            </div>
            <p className="mt-1 text-xs text-white/55 leading-relaxed">
              Add Talky to your phone home screen or browser dock as a full-screen app shortcut (WebAPK).
            </p>
          </div>
        </div>

        {!isInstalled && isInstallable && installState !== 'installing' && (
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="shrink-0 h-10 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{installing ? 'Opening...' : 'Install Shortcut'}</span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div
          className={`rounded-lg px-3.5 py-2.5 border text-xs leading-relaxed ${
            installState === 'failed'
              ? 'bg-amber-500/10 border-amber-400/35 text-amber-100'
              : 'bg-white/[0.06] border-white/15 text-white'
          }`}
        >
          {statusMessage}
        </div>
      )}

      {installAttemptedDismiss && !statusMessage && (
        <div className="rounded-lg px-3.5 py-2.5 bg-white/[0.04] border border-white/10 text-xs text-white/70">
          Install prompt was dismissed — you can add it anytime from your browser menu (⋮ → Install app).
        </div>
      )}

      {isInIframe && !isInstalled && (
        <div className="rounded-xl p-3.5 bg-white/[0.04] border border-white/12 space-y-2.5">
          <p className="text-xs text-white/75 leading-relaxed">
            Open Talky in its own tab to trigger the native home screen / app shortcut prompt.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in Tab</span>
            </a>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy App Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Platform Guides */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`rounded-xl p-4 border space-y-2 ${
            isAndroid
              ? 'border-white/30 bg-white/[0.05]'
              : 'border-white/[0.08] bg-white/[0.02]'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Smartphone className="w-4 h-4 text-white/80 shrink-0" />
            <span>Android (APK / Shortcut)</span>
          </div>
          <ol className="text-xs text-white/60 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky in Chrome, Edge, or Brave.</li>
            <li>
              Tap <strong className="text-white/90">Install Shortcut</strong> above or open the <strong className="text-white/90">⋮</strong> menu.
            </li>
            <li>
              Choose <strong className="text-white/90">Install app</strong> to create a native home screen app (WebAPK).
            </li>
          </ol>
        </div>

        <div
          className={`rounded-xl p-4 border space-y-2 ${
            isIOS
              ? 'border-white/30 bg-white/[0.05]'
              : 'border-white/[0.08] bg-white/[0.02]'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Share className="w-4 h-4 text-white/80 shrink-0" />
            <span>iPhone &amp; iPad (Safari)</span>
          </div>
          <ol className="text-xs text-white/60 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky in <strong className="text-white/90">Safari</strong>.</li>
            <li>
              Tap the <strong className="text-white/90">Share</strong> button in the bar.
            </li>
            <li>
              Tap <strong className="text-white/90">Add to Home Screen</strong>.
            </li>
          </ol>
        </div>
      </div>

      {/* Standalone APK note */}
      <div className="rounded-xl p-3.5 border border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-white/55 leading-relaxed flex-1 min-w-[200px]">
          Want a shareable <code className="text-white/80">.apk</code> package? Paste this app link into <strong className="text-white/80">pwabuilder.com</strong> → Android.
        </p>
        {!isInIframe && appUrl && (
          <button
            type="button"
            onClick={handleCopyUrl}
            className="h-7 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] text-[11px] font-medium text-white/90 inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-300" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy URL</span>
              </>
            )}
          </button>
        )}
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
      transition={{ duration: 0.12 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h1
              className="text-base font-bold text-white leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Get the App Shortcut
            </h1>
            <p className="text-[11px] text-white/50">
              Android WebAPK, iOS home screen shortcut &amp; standalone install
            </p>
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

        <div className="p-5 max-h-[82dvh] overflow-y-auto">
          <InstallAppContent compact />
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function PWAInstallButton() {
  const { isInstalled } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="h-8 px-2.5 rounded-lg text-xs font-medium text-white/75 hover:text-white hover:bg-white/[0.07] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
      >
        Get App
      </button>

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
      <span>Offline — cached app shell active.</span>
    </div>
  );
}
