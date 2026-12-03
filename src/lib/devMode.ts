import { useCallback, useEffect, useState } from 'react';

export const DEV_MODE_STORAGE_KEY = 'talky_v3_developer_mode';
export const DEV_MODE_CHANGED_EVENT = 'talky-developer-mode-changed';

export function getDeveloperModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEV_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDeveloperModeEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEV_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage limits
  }
  window.dispatchEvent(
    new CustomEvent(DEV_MODE_CHANGED_EVENT, { detail: { enabled } }),
  );
}

export function useDeveloperMode(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => getDeveloperModeEnabled());

  useEffect(() => {
    const sync = () => setEnabled(getDeveloperModeEnabled());
    const onCustom = (e: Event) => {
      const custom = e as CustomEvent<{ enabled?: boolean }>;
      if (typeof custom.detail?.enabled === 'boolean') {
        setEnabled(custom.detail.enabled);
      } else {
        sync();
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === DEV_MODE_STORAGE_KEY) sync();
    };
    window.addEventListener(DEV_MODE_CHANGED_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(DEV_MODE_CHANGED_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const update = useCallback((next: boolean) => {
    setDeveloperModeEnabled(next);
    setEnabled(next);
  }, []);

  return [enabled, update];
}
