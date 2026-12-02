export type KeybindAction =
  | 'toggleMute'
  | 'toggleDeafen'
  | 'jumpToVoice'
  | 'toggleMemberList'
  | 'openSettings'
  | 'searchMessages';

export interface KeybindConfigItem {
  action: KeybindAction;
  label: string;
  description: string;
  key: string; // lowercase key name e.g. 'm', 'd', 'u', ',', 'f'
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  enabled: boolean;
}

const STORAGE_PREFIX = 'talky_v3_keybinds_v1_';
export const KEYBINDS_UPDATED_EVENT = 'talky-keybinds-updated';

export const DEFAULT_KEYBINDS: KeybindConfigItem[] = [
  {
    action: 'toggleMute',
    label: 'Toggle Mute',
    description: 'Mute or unmute your microphone while in voice chat.',
    key: 'm',
    ctrl: true,
    shift: true,
    alt: false,
    enabled: true,
  },
  {
    action: 'toggleDeafen',
    label: 'Toggle Deafen',
    description: 'Deafen or undeafen voice audio.',
    key: 'd',
    ctrl: true,
    shift: true,
    alt: false,
    enabled: true,
  },
  {
    action: 'jumpToVoice',
    label: 'Jump to Voice Channel',
    description: 'Focus the active voice room you are connected to.',
    key: 'v',
    ctrl: true,
    shift: true,
    alt: false,
    enabled: true,
  },
  {
    action: 'toggleMemberList',
    label: 'Toggle Member List',
    description: 'Show or hide the server member sidebar.',
    key: 'u',
    ctrl: true,
    shift: true,
    alt: false,
    enabled: true,
  },
  {
    action: 'openSettings',
    label: 'Open User Settings',
    description: 'Open or close Talky v3 User Settings.',
    key: ',',
    ctrl: true,
    shift: false,
    alt: false,
    enabled: true,
  },
  {
    action: 'searchMessages',
    label: 'Search Channel / DM',
    description: 'Open the message search bar in the active chat.',
    key: 'f',
    ctrl: true,
    shift: false,
    alt: false,
    enabled: true,
  },
];

export function loadUserKeybinds(userId: string): KeybindConfigItem[] {
  const defaultsMap = new Map(DEFAULT_KEYBINDS.map((d) => [d.action, d]));
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return DEFAULT_KEYBINDS.map((d) => ({ ...d }));
    const parsed = JSON.parse(raw) as Partial<KeybindConfigItem>[];
    if (!Array.isArray(parsed)) return DEFAULT_KEYBINDS.map((d) => ({ ...d }));
    const savedMap = new Map<string, Partial<KeybindConfigItem>>();
    for (const entry of parsed) {
      if (entry && typeof entry.action === 'string') {
        savedMap.set(entry.action, entry);
      }
    }
    return DEFAULT_KEYBINDS.map((def) => {
      const saved = savedMap.get(def.action);
      if (!saved) return { ...def };
      return {
        ...def,
        key: typeof saved.key === 'string' ? saved.key : def.key,
        ctrl: typeof saved.ctrl === 'boolean' ? saved.ctrl : def.ctrl,
        shift: typeof saved.shift === 'boolean' ? saved.shift : def.shift,
        alt: typeof saved.alt === 'boolean' ? saved.alt : def.alt,
        enabled: typeof saved.enabled === 'boolean' ? saved.enabled : def.enabled,
      };
    });
  } catch {
    return Array.from(defaultsMap.values()).map((d) => ({ ...d }));
  }
}

export function saveUserKeybinds(
  userId: string,
  items: KeybindConfigItem[],
): void {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(KEYBINDS_UPDATED_EVENT, { detail: { userId } }));
  } catch {
    // ignore storage limits
  }
}

export function resetUserKeybinds(userId: string): KeybindConfigItem[] {
  const fresh = DEFAULT_KEYBINDS.map((d) => ({ ...d }));
  saveUserKeybinds(userId, fresh);
  return fresh;
}

export function formatKeybindCombo(item: KeybindConfigItem): string {
  if (!item.enabled || !item.key) return 'Unbound';
  const parts: string[] = [];
  if (item.ctrl) parts.push('Ctrl');
  if (item.alt) parts.push('Alt');
  if (item.shift) parts.push('Shift');
  const displayKey =
    item.key === ' '
      ? 'Space'
      : item.key.length === 1
        ? item.key.toUpperCase()
        : item.key.charAt(0).toUpperCase() + item.key.slice(1);
  parts.push(displayKey);
  return parts.join(' + ');
}

export function matchesKeybindEvent(
  e: KeyboardEvent,
  item: KeybindConfigItem,
): boolean {
  if (!item.enabled || !item.key) return false;
  const hasCtrlOrMeta = e.ctrlKey || e.metaKey;
  if (item.ctrl !== hasCtrlOrMeta) return false;
  if (item.shift !== e.shiftKey) return false;
  if (item.alt !== e.altKey) return false;
  return e.key.toLowerCase() === item.key.toLowerCase();
}
