export type TargetNotificationMode = 'all' | 'mentions' | 'muted';

export interface NotificationPrefs {
  soundEnabled: boolean;
  desktopEnabled: boolean;
  mentionsOnlyDefault: boolean;
  serverModes: Record<string, TargetNotificationMode>;
  dmModes: Record<string, TargetNotificationMode>;
}

const NOTIF_PREFS_STORAGE_KEY = 'talky_notif_prefs_v1';
const NOTIF_PREFS_EVENT = 'talky-notif-prefs-change';

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  soundEnabled: true,
  desktopEnabled: true,
  mentionsOnlyDefault: false,
  serverModes: {},
  dmModes: {},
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

function sanitizeModeMap(raw: unknown): Record<string, TargetNotificationMode> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, TargetNotificationMode> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === 'all' || v === 'mentions' || v === 'muted') {
      out[k] = v;
    }
  }
  return out;
}

export function loadNotificationPrefs(): NotificationPrefs {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_NOTIF_PREFS, serverModes: {}, dmModes: {} };
  }
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIF_PREFS, serverModes: {}, dmModes: {} };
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
      mentionsOnlyDefault:
        typeof parsed.mentionsOnlyDefault === 'boolean'
          ? parsed.mentionsOnlyDefault
          : DEFAULT_NOTIF_PREFS.mentionsOnlyDefault,
      serverModes: sanitizeModeMap(parsed.serverModes),
      dmModes: sanitizeModeMap(parsed.dmModes),
    };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS, serverModes: {}, dmModes: {} };
  }
}

export function saveNotificationPrefs(next: NotificationPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(NOTIF_PREFS_EVENT, { detail: next }));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeToNotificationPrefs(
  callback: (prefs: NotificationPrefs) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<NotificationPrefs>;
    callback(custom.detail ?? loadNotificationPrefs());
  };
  const storageHandler = (event: StorageEvent) => {
    if (event.key === NOTIF_PREFS_STORAGE_KEY) {
      callback(loadNotificationPrefs());
    }
  };
  window.addEventListener(NOTIF_PREFS_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(NOTIF_PREFS_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

export function getTargetNotificationMode(
  kind: 'server' | 'dm',
  id: string,
  prefs?: NotificationPrefs,
): TargetNotificationMode {
  const active = prefs ?? loadNotificationPrefs();
  const map = kind === 'server' ? active.serverModes : active.dmModes;
  const saved = map[id];
  if (saved) return saved;
  return active.mentionsOnlyDefault && kind === 'server' ? 'mentions' : 'all';
}

export function setTargetNotificationMode(
  kind: 'server' | 'dm',
  id: string,
  mode: TargetNotificationMode,
): NotificationPrefs {
  const current = loadNotificationPrefs();
  const key = kind === 'server' ? 'serverModes' : 'dmModes';
  const next: NotificationPrefs = {
    ...current,
    [key]: {
      ...current[key],
      [id]: mode,
    },
  };
  saveNotificationPrefs(next);
  return next;
}

export function shouldNotifyForTarget(
  kind: 'server' | 'dm',
  id: string,
  isMention: boolean,
): boolean {
  const prefs = loadNotificationPrefs();
  const mode = getTargetNotificationMode(kind, id, prefs);
  if (mode === 'muted') return false;
  if (mode === 'mentions') return isMention;
  return true;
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
  targetKind?: 'server' | 'dm';
  targetId?: string;
  isMention?: boolean;
  forceShow?: boolean;
  onClick?: () => void;
}): Promise<boolean> {
  const prefs = loadNotificationPrefs();
  if (!params.forceShow) {
    if (params.targetKind && params.targetId) {
      if (!shouldNotifyForTarget(params.targetKind, params.targetId, Boolean(params.isMention))) {
        return false;
      }
    }
    if (!prefs.desktopEnabled) {
      if (prefs.soundEnabled) {
        playNotificationChime();
      }
      return false;
    }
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
