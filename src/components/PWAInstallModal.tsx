import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  Laptop,
  Link2,
  Monitor,
  Play,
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
  const [downloadNote, setDownloadNote] = useState('');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const appUrl = origin ? `${origin}/` : '';
  const encodedOrigin = encodeURIComponent(origin);

  const launcherUrl = `/api/download/windows-launcher?url=${encodedOrigin}`;
  const shortcutUrl = `/api/download/windows-shortcut?url=${encodedOrigin}`;
  const exeKitUrl = `/api/download/windows-exe-kit?url=${encodedOrigin}`;

  function handleDownloadFeedback(label: string) {
    setDownloadNote(label);
    window.setTimeout(() => {
      setDownloadNote((curr) => (curr === label ? '' : curr));
    }, 3500);
  }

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
      <div className="mac-glass-subtle rounded-2xl p-4 sm:p-5 border border-white/[0.12] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src="/logo.png?v=6"
            alt="Talky v3 App Icon"
            className="w-14 h-14 rounded-2xl border border-white/15 bg-[#0b0e16] object-contain p-0.5 shadow-lg shrink-0"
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
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Installed
                </span>
              ) : installState === 'installing' ? (
                <span className="text-[11px] font-semibold text-amber-200">
                  Installing...
                </span>
              ) : isInstallable ? (
                <span className="text-[11px] font-semibold text-emerald-300">
                  Ready to Install
                </span>
              ) : (
                <span className="text-[11px] font-medium text-white/45">
                  Windows · Android · iOS
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-white/60 leading-relaxed">
              Download the standalone desktop launcher, build a native Windows <code className="text-white/85">.exe</code>, or install directly to your home screen or taskbar.
            </p>
          </div>
        </div>

        {!isInstalled && isInstallable && installState !== 'installing' && (
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="shrink-0 h-10 px-5 rounded-xl bg-white hover:bg-neutral-200 text-sm font-semibold text-black flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{installing ? 'Opening...' : 'Install Now'}</span>
          </button>
        )}
      </div>

      {/* Direct Windows Downloads */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/50">
            <Laptop className="w-3.5 h-3.5" />
            <span>Windows Desktop Downloads</span>
          </div>
          {downloadNote && (
            <span className="text-[11px] font-medium text-emerald-300">
              {downloadNote}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <a
            href={launcherUrl}
            download="Talky-v3-Launcher.bat"
            onClick={() => handleDownloadFeedback('Downloading launcher...')}
            className="group mac-glass-subtle rounded-xl p-3.5 border border-white/[0.12] hover:border-white/30 hover:bg-white/[0.06] flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-8 h-8 rounded-lg bg-white text-black flex items-center justify-center shrink-0">
                <Play className="w-4 h-4 fill-current" />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Instant
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-white">App Launcher</p>
              <p className="text-[11px] text-white/50 leading-snug">
                Opens in a clean standalone window (<code className="text-white/75">.bat</code>)
              </p>
            </div>
          </a>

          <a
            href={shortcutUrl}
            download="Talky v3.url"
            onClick={() => handleDownloadFeedback('Downloading shortcut...')}
            className="group mac-glass-subtle rounded-xl p-3.5 border border-white/[0.1] hover:border-white/25 hover:bg-white/[0.05] flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/[0.1] text-white flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Shortcut
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-white">Desktop Icon</p>
              <p className="text-[11px] text-white/50 leading-snug">
                Drop onto Desktop or Taskbar (<code className="text-white/75">.url</code>)
              </p>
            </div>
          </a>

          <a
            href={exeKitUrl}
            download="Talky-v3-Windows-EXE-Kit.zip"
            onClick={() => handleDownloadFeedback('Downloading EXE builder kit...')}
            className="group mac-glass-subtle rounded-xl p-3.5 border border-white/[0.1] hover:border-white/25 hover:bg-white/[0.05] flex flex-col justify-between gap-3 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/[0.1] text-white flex items-center justify-center shrink-0">
                <FileArchive className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/90">
                .EXE Kit
              </span>
            </div>
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-white">Build Real .exe</p>
              <p className="text-[11px] text-white/50 leading-snug">
                Electron kit — run <code className="text-white/75">build-exe.bat</code> (<code className="text-white/75">.zip</code>)
              </p>
            </div>
          </a>
        </div>

        <p className="text-[11px] text-white/45 leading-relaxed px-0.5">
          Because this app runs on a cloud server, it can&apos;t compile a native binary directly — use <strong className="text-white/75">App Launcher</strong> to run Talky v3 right now in its own window, or extract the <strong className="text-white/75">.EXE Kit</strong> and run <code className="text-white/75">build-exe.bat</code> on Windows to generate <code className="text-white/75">Talky-v3-Portable.exe</code> and <code className="text-white/75">Talky v3 Setup.exe</code>.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`rounded-xl px-3.5 py-2.5 border text-xs leading-relaxed ${
            installState === 'failed'
              ? 'bg-amber-500/10 border-amber-400/35 text-amber-100'
              : 'bg-white/[0.08] border-white/25 text-white'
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
        <div className="rounded-xl p-3.5 bg-white/[0.05] border border-white/15 space-y-2.5">
          <p className="text-xs text-white/80 leading-relaxed">
            Embedded previews block direct browser installs — open the app in its own tab to use one-click Install Now, or grab the Windows downloads above right away.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 transition-colors"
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
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span className="text-white">Link Copied</span>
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
        {/* Android Guide */}
        <div
          className={`mac-glass-subtle rounded-xl p-4 border space-y-2 ${
            isAndroid
              ? 'border-white/35 bg-white/[0.06]'
              : 'border-white/[0.08]'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Smartphone className="w-4 h-4 text-white/85 shrink-0" />
            <span>Android (App / WebAPK)</span>
          </div>
          <ol className="text-xs text-white/65 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky v3 in Chrome, Edge, or Brave on your phone.</li>
            <li>
              Tap <strong className="text-white">Install Now</strong> above or open the browser <strong className="text-white">⋮</strong> menu.
            </li>
            <li>
              Tap <strong className="text-white">Install app</strong> (or <strong className="text-white">Add to Home screen</strong>) to install it like a native app.
            </li>
          </ol>
        </div>

        {/* iOS Guide */}
        <div
          className={`mac-glass-subtle rounded-xl p-4 border space-y-2 ${
            isIOS
              ? 'border-white/35 bg-white/[0.06]'
              : 'border-white/[0.08]'
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Share className="w-4 h-4 text-white/85 shrink-0" />
            <span>iPhone &amp; iPad (Safari)</span>
          </div>
          <ol className="text-xs text-white/65 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>Open Talky v3 in <strong className="text-white">Safari</strong> on iOS.</li>
            <li>
              Tap the <strong className="text-white">Share</strong> button in the toolbar.
            </li>
            <li>
              Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
            </li>
          </ol>
        </div>
      </div>

      {/* Standalone .apk Guide & Copy Link */}
      <div className="mac-glass-subtle rounded-xl p-3.5 border border-white/[0.08] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Monitor className="w-4 h-4 text-white/65 shrink-0" />
            <span>Need a shareable .apk file?</span>
          </div>
          {!isInIframe && appUrl && (
            <button
              type="button"
              onClick={handleCopyUrl}
              className="h-7 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[11px] font-medium text-white/90 inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-white" />
                  <span className="text-white">Copied</span>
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
        <p className="text-[11px] text-white/55 leading-relaxed">
          Chrome&apos;s <strong className="text-white/80">Install app</strong> creates a native Android WebAPK automatically. For a standalone <code className="text-white/80">.apk</code> file, paste your public App URL into <strong className="text-white/80">pwabuilder.com</strong> → Package for stores → Android.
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
        className="discord-glass-popover w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/[0.1] border border-white/20 flex items-center justify-center text-white">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h1
                className="text-base font-bold text-white leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Download Talky v3
              </h1>
              <p className="text-[11px] text-white/55">
                Windows launcher, .exe builder kit, desktop shortcut &amp; mobile app
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download dialog"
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
  const { isInstallable, isInstalled } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        title="Download Talky v3 App"
        aria-label="Download Talky v3 App"
        className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
          isInstallable
            ? 'text-white bg-white/[0.07] hover:bg-white/[0.12]'
            : 'text-white/75 hover:text-white hover:bg-white/[0.07]'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Download App</span>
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
      <span>Offline Mode — Cached app shell active.</span>
    </div>
  );
}
