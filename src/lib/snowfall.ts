import { useEffect, useState } from 'react';

export type SnowMode = 'gentle' | 'blizzard' | 'off';

const STORAGE_KEY = 'talky_snow_mode';
const SNOW_MODE_EVENT = 'talky:snow-mode';
const SNOW_BURST_EVENT = 'talky:snow-burst';

export function getSnowMode(): SnowMode {
  if (typeof window === 'undefined') return 'gentle';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'gentle' || raw === 'blizzard' || raw === 'off') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'gentle';
}

export function setSnowMode(mode: SnowMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
  window.dispatchEvent(new CustomEvent<SnowMode>(SNOW_MODE_EVENT, { detail: mode }));
}

export function cycleSnowMode(current: SnowMode): SnowMode {
  if (current === 'gentle') return 'blizzard';
  if (current === 'blizzard') return 'off';
  return 'gentle';
}

export function triggerSnowBurst(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SNOW_BURST_EVENT));
}

export function useSnowMode(): [SnowMode, (next: SnowMode) => void, () => void] {
  const [mode, setModeState] = useState<SnowMode>(() => getSnowMode());

  useEffect(() => {
    function onModeChange(e: Event) {
      const custom = e as CustomEvent<SnowMode>;
      if (custom.detail) {
        setModeState(custom.detail);
      } else {
        setModeState(getSnowMode());
      }
    }
    window.addEventListener(SNOW_MODE_EVENT, onModeChange);
    return () => window.removeEventListener(SNOW_MODE_EVENT, onModeChange);
  }, []);

  const update = (next: SnowMode) => {
    setSnowMode(next);
  };

  const cycle = () => {
    setSnowMode(cycleSnowMode(mode));
  };

  return [mode, update, cycle];
}

export interface ChristmasCountdown {
  isChristmasDay: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  label: string;
  compactLabel: string;
}

export function getChristmasCountdown(nowMs = Date.now()): ChristmasCountdown {
  const now = new Date(nowMs);
  const month = now.getMonth();
  const date = now.getDate();

  if (month === 11 && date === 25) {
    return {
      isChristmasDay: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      label: 'Merry Christmas!',
      compactLabel: 'Christmas Day',
    };
  }

  let targetYear = now.getFullYear();
  if (month === 11 && date > 25) {
    targetYear += 1;
  }
  const target = new Date(targetYear, 11, 25, 0, 0, 0, 0).getTime();
  const diff = Math.max(0, target - nowMs);

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    isChristmasDay: false,
    days,
    hours,
    minutes,
    seconds,
    label: `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s until Christmas`,
    compactLabel: `${days}d to Dec 25`,
  };
}

export const FESTIVE_EMOJI_REGEX = /[🎄❄️🎅🤶⛄☃️🎁🦌🛷🔔]/u;

export const SNOW_EVENT_NAMES = {
  mode: SNOW_MODE_EVENT,
  burst: SNOW_BURST_EVENT,
};
