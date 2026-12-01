import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAInstallState =
  | 'idle'
  | 'prompting'
  | 'installing'
  | 'installed'
  | 'failed';

// Module-level store so `beforeinstallprompt` is captured even before React
// components mount or when navigating between routes.
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
let globalInstalled = false;
let globalInstallState: PWAInstallState = 'idle';
let globalStatusMessage = '';
let installWatchdogTimer: number | null = null;
const listeners = new Set<() => void>();

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function clearWatchdog() {
  if (installWatchdogTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(installWatchdogTimer);
    installWatchdogTimer = null;
  }
}

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

if (typeof window !== 'undefined') {
  globalInstalled = checkStandalone();
  if (globalInstalled) {
    globalInstallState = 'installed';
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    if (!globalInstalled && globalInstallState !== 'installing') {
      globalInstallState = 'idle';
      globalStatusMessage = '';
    }
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    clearWatchdog();
    globalInstalled = true;
    globalDeferredPrompt = null;
    globalInstallState = 'installed';
    globalStatusMessage = '';
    notifyListeners();
  });

  const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
  if (mediaQuery?.addEventListener) {
    mediaQuery.addEventListener('change', (ev) => {
      if (ev.matches) {
        clearWatchdog();
        globalInstalled = true;
        globalDeferredPrompt = null;
        globalInstallState = 'installed';
        globalStatusMessage = '';
        notifyListeners();
      }
    });
  }
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  const isInIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
    setIsAndroid(/android/.test(ua));

    if (checkStandalone() && !globalInstalled) {
      globalInstalled = true;
      globalInstallState = 'installed';
    }

    const onChange = () => setTick((t) => t + 1);
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    if (isInIframe) {
      globalInstallState = 'failed';
      globalStatusMessage =
        'Preview frames cannot install apps directly to your device. Open the direct app tab below, then tap Install App.';
      notifyListeners();
      return false;
    }

    if (!globalDeferredPrompt) return false;

    clearWatchdog();
    globalInstallState = 'prompting';
    globalStatusMessage = '';
    notifyListeners();

    try {
      await globalDeferredPrompt.prompt();
      const { outcome } = await globalDeferredPrompt.userChoice;
      // Clear consumed prompt event regardless of outcome
      globalDeferredPrompt = null;

      if (outcome === 'accepted') {
        // Wait for the genuine `appinstalled` browser event before marking installed
        globalInstallState = 'installing';
        globalStatusMessage =
          'Confirming installation with your browser...';
        notifyListeners();

        installWatchdogTimer = window.setTimeout(() => {
          installWatchdogTimer = null;
          if (!globalInstalled && globalInstallState === 'installing') {
            globalInstallState = 'failed';
            globalStatusMessage =
              'Your browser accepted the prompt but did not finish installing the app. Open this page in Chrome or Edge directly and use the browser menu (⋮ → Install app / Add to Home screen).';
            notifyListeners();
          }
        }, 7000);

        return true;
      }

      globalInstallState = 'idle';
      globalStatusMessage = '';
      notifyListeners();
      return false;
    } catch {
      globalDeferredPrompt = null;
      globalInstallState = 'failed';
      globalStatusMessage =
        'Browser blocked the install prompt. Use your browser menu (⋮ → Install app) to install.';
      notifyListeners();
      return false;
    }
  }, [isInIframe]);

  return {
    isInstallable: !!globalDeferredPrompt && !isInIframe,
    isInstalled: globalInstalled,
    installState: globalInstallState,
    statusMessage: globalStatusMessage,
    isInIframe,
    isIOS,
    isAndroid,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
