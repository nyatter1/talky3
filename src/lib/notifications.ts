export interface NotificationPrefs {
  soundEnabled: boolean;
  desktopEnabled: boolean;
}

const NOTIF_PREFS_STORAGE_KEY = 'talky_notif_prefs_v1';

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  soundEnabled: true,
  desktopEnabled: true,
};

let sharedNotifAudioCtx: AudioContext | null = null;

function getNotifAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedNotifAudioCtx) {
    try {
      sharedNotifAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedNotifAudioCtx.state === 'suspended') {
    void sharedNotifAudioCtx.resume().catch(() => {});
  }
  return sharedNotifAudioCtx;
}

export function loadNotificationPrefs(): NotificationPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_NOTIF_PREFS };
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIF_PREFS };
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_NOTIF_PREFS.soundEnabled,
      desktopEnabled:
        typeof parsed.desktopEnabled === 'boolean'
          ? parsed.desktopEnabled
          : DEFAULT_NOTIF_PREFS.desktopEnabled,
    };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS };
  }
}

export function saveNotificationPrefs(next: NotificationPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export function playNotificationChime(): void {
  const ctx = getNotifAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.065, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  } catch {
    // Ignore audio context blocks before gesture
  }
}

export async function showPwaOrDesktopNotification(params: {
  title: string;
  body: string;
  tag?: string;
  icon?: string;
  forceShow?: boolean;
  onClick?: () => void;
}): Promise<boolean> {
  const prefs = loadNotificationPrefs();
  if (!params.forceShow && !prefs.desktopEnabled) {
    return false;
  }

  if (prefs.soundEnabled) {
    playNotificationChime();
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  const title = params.title;
  const options: NotificationOptions = {
    body: params.body,
    icon: params.icon || '/icons/icon-192.png?v=6',
    badge: '/icons/icon-64.png?v=6',
    tag: params.tag,
    silent: true,
  };

  // Prefer active PWA Service Worker registration when available
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 500)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    } catch {
      // Fallback cleanly to standard Notification constructor
    }
  }

  try {
    const notif = new Notification(title, options);
    notif.onclick = () => {
      try {
        window.focus();
        params.onClick?.();
        notif.close();
      } catch {
        // Ignore
      }
    };
    return true;
  } catch {
    return false;
  }
}
