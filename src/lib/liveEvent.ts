import { useEffect, useState } from 'react';
import { onValue as fbOnValue, ref as fbRef } from 'firebase/database';
import {
  dbGet,
  dbOnValue,
  dbRef,
  dbRunTransaction,
  dbServerTimestamp,
  dbSet,
} from './rtdb';
import { isFirebaseConfigured, rtdb } from './firebase';
import { SUPER_ADMIN_EMAIL } from './badges';
import { recordAdminLog } from './adminLogs';
import type { UserProfile } from './storage';

export const LIVE_EVENT_SHATTER_IMAGE_URL =
  'https://static.vecteezy.com/system/resources/thumbnails/059/309/711/small/glass-shattered-on-a-black-background-cracked-pieces-of-shiny-material-cut-out-transparent-png.png';

export const LIVE_EVENT_DEFAULT_COUNTDOWN_MS = 10 * 60 * 1000; // 10 minutes
export const LIVE_EVENT_PRESHOW_LEAD_SEC = 45; // Cinema rating + pre-show starts 45s before 0
export const LIVE_EVENT_DURATION_SEC = 255; // 4m 15s full multi-character storyline & finale

const LIVE_EVENT_CONFIG_PATH = 'liveEvent/config';
const LIVE_EVENT_COMPLETED_NONCE_KEY = 'talky_v3_live_event_completed_nonce';

export interface LiveEventConfig {
  targetAtMs: number;
  serverAnchorMs?: number;
  durationMs?: number;
  preShowLeadSec: number;
  eventDurationSec: number;
  nonce: string;
  updatedAt: number;
  updatedBy: string;
}

export type LiveEventPhase = 'countdown' | 'preshow' | 'live' | 'completed';

export interface LiveEventSnapshot {
  config: LiveEventConfig | null;
  syncedNowMs: number;
  remainingMs: number;
  elapsedSinceZeroSec: number;
  phase: LiveEventPhase;
  hasSeenCompletedNonce: boolean;
}

export function isLiveEventDeveloper(
  user: Partial<Pick<UserProfile, 'email'>> | null | undefined,
): boolean {
  if (!user?.email) return false;
  return user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

let cachedClockOffsetMs = 0;
let hasAuthoritativeClock = false;
let clockSyncStarted = false;
const clockListeners = new Set<() => void>();
const configListeners = new Set<(cfg: LiveEventConfig) => void>();

function notifyClockListeners() {
  for (const fn of Array.from(clockListeners)) {
    fn();
  }
}

function notifyConfigListeners(cfg: LiveEventConfig) {
  for (const fn of Array.from(configListeners)) {
    fn(cfg);
  }
}

export function getSyncedNowMs(): number {
  return Date.now() + cachedClockOffsetMs;
}

function updateClockOffset(serverNowMs: number, rttMs = 0) {
  if (!Number.isFinite(serverNowMs) || serverNowMs <= 0) return;
  const estimatedOffset = Math.round(serverNowMs + rttMs / 2 - Date.now());
  cachedClockOffsetMs = estimatedOffset;
  hasAuthoritativeClock = true;
  notifyClockListeners();
}

export async function syncServerClockOffset(): Promise<number> {
  if (typeof window === 'undefined') return 0;
  try {
    const reqStart = Date.now();
    const res = await fetch('/api/live-event', {
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
    const reqEnd = Date.now();
    if (res.ok) {
      const json = (await res.json()) as {
        config?: unknown;
        serverNowMs?: number;
      };
      if (typeof json.serverNowMs === 'number' && Number.isFinite(json.serverNowMs)) {
        updateClockOffset(json.serverNowMs, Math.max(0, reqEnd - reqStart));
      }
      const parsedCfg = normalizeLiveEventConfig(json.config);
      if (parsedCfg) {
        notifyConfigListeners(parsedCfg);
      }
      return cachedClockOffsetMs;
    }
  } catch {
    // Fallback to /api/time below
  }

  try {
    const reqStart = Date.now();
    const res = await fetch('/api/time', {
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    const reqEnd = Date.now();
    if (res.ok) {
      const json = (await res.json()) as { nowMs?: number };
      if (typeof json.nowMs === 'number' && Number.isFinite(json.nowMs)) {
        updateClockOffset(json.nowMs, Math.max(0, reqEnd - reqStart));
      }
    }
  } catch {
    // Keep last known offset
  }
  return cachedClockOffsetMs;
}

function makeNonce(prefix = 'evt'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeLiveEventConfig(raw: unknown): LiveEventConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<LiveEventConfig>;
  const serverAnchorMs = Number(obj.serverAnchorMs);
  const durationMs = Number(obj.durationMs);
  const rawTargetAtMs = Number(obj.targetAtMs);

  // Prefer serverAnchorMs + durationMs (both anchored in Firebase RTDB server time!)
  // so client/dev local clock differences can NEVER cause 90d skew.
  let targetAtMs = rawTargetAtMs;
  if (
    Number.isFinite(serverAnchorMs) &&
    serverAnchorMs > 0 &&
    Number.isFinite(durationMs) &&
    durationMs >= 0
  ) {
    targetAtMs = Math.floor(serverAnchorMs + durationMs);
  }
  if (!Number.isFinite(targetAtMs) || targetAtMs <= 0) return null;

  const preShowLeadSec = Number.isFinite(Number(obj.preShowLeadSec))
    ? Math.max(15, Math.min(120, Math.floor(Number(obj.preShowLeadSec))))
    : LIVE_EVENT_PRESHOW_LEAD_SEC;
  const eventDurationSec = Number.isFinite(Number(obj.eventDurationSec))
    ? Math.max(LIVE_EVENT_DURATION_SEC, Math.min(360, Math.floor(Number(obj.eventDurationSec))))
    : LIVE_EVENT_DURATION_SEC;

  return {
    targetAtMs: Math.floor(targetAtMs),
    ...(Number.isFinite(serverAnchorMs) && serverAnchorMs > 0
      ? { serverAnchorMs: Math.floor(serverAnchorMs) }
      : {}),
    ...(Number.isFinite(durationMs) && durationMs >= 0
      ? { durationMs: Math.floor(durationMs) }
      : {}),
    preShowLeadSec,
    eventDurationSec,
    nonce:
      typeof obj.nonce === 'string' && obj.nonce.trim()
        ? obj.nonce.trim()
        : `evt_${Math.floor(targetAtMs)}`,
    updatedAt: Number(obj.updatedAt) || Date.now(),
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : 'system',
  };
}

let bootInitPromise: Promise<void> | null = null;

export async function ensureGlobalLiveEventInitialized(): Promise<void> {
  if (bootInitPromise) return bootInitPromise;
  bootInitPromise = (async () => {
    try {
      await syncServerClockOffset();
      const existingSnap = await dbGet(dbRef(LIVE_EVENT_CONFIG_PATH)).catch(() => null);
      if (existingSnap?.exists() && normalizeLiveEventConfig(existingSnap.val())) {
        return;
      }
      const now = getSyncedNowMs();
      const defaultPayload = {
        serverAnchorMs: dbServerTimestamp(),
        durationMs: LIVE_EVENT_DEFAULT_COUNTDOWN_MS,
        targetAtMs: now + LIVE_EVENT_DEFAULT_COUNTDOWN_MS,
        preShowLeadSec: LIVE_EVENT_PRESHOW_LEAD_SEC,
        eventDurationSec: LIVE_EVENT_DURATION_SEC,
        nonce: makeNonce('default'),
        updatedAt: dbServerTimestamp(),
        updatedBy: 'system',
      };
      await dbRunTransaction(dbRef(LIVE_EVENT_CONFIG_PATH), (current) => {
        if (normalizeLiveEventConfig(current)) {
          return undefined;
        }
        return defaultPayload;
      }).catch(async () => {
        await dbSet(dbRef(LIVE_EVENT_CONFIG_PATH), defaultPayload).catch(() => {});
      });
    } finally {
      bootInitPromise = null;
    }
  })();
  return bootInitPromise;
}

export function getCompletedLiveEventNonce(): string | null {
  try {
    return localStorage.getItem(LIVE_EVENT_COMPLETED_NONCE_KEY);
  } catch {
    return null;
  }
}

export function markLiveEventNonceCompleted(nonce: string): void {
  if (!nonce) return;
  try {
    localStorage.setItem(LIVE_EVENT_COMPLETED_NONCE_KEY, nonce);
    window.dispatchEvent(new CustomEvent('talky:live-event-completed', { detail: nonce }));
  } catch {
    // Ignore storage errors
  }
}

export function clearCompletedLiveEventNonce(): void {
  try {
    localStorage.removeItem(LIVE_EVENT_COMPLETED_NONCE_KEY);
    window.dispatchEvent(new CustomEvent('talky:live-event-completed', { detail: '' }));
  } catch {
    // Ignore
  }
}

export function formatCountdownClock(msRemaining: number): string {
  const clamped = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatCountdownWords(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (mins > 0) parts.push(`${mins} ${mins === 1 ? 'minute' : 'minutes'}`);
  if (hours === 0 && (secs > 0 || parts.length === 0)) {
    parts.push(`${secs} ${secs === 1 ? 'second' : 'seconds'}`);
  }
  return parts.join(' ');
}

export function computeLiveEventPhase(
  config: LiveEventConfig | null,
  syncedNowMs: number,
  completedNonce: string | null,
): Omit<LiveEventSnapshot, 'config' | 'syncedNowMs'> {
  if (!config) {
    return {
      remainingMs: LIVE_EVENT_DEFAULT_COUNTDOWN_MS,
      elapsedSinceZeroSec: 0,
      phase: 'countdown',
      hasSeenCompletedNonce: false,
    };
  }
  const hasSeenCompletedNonce = completedNonce === config.nonce;
  const remainingMs = config.targetAtMs - syncedNowMs;
  if (remainingMs > config.preShowLeadSec * 1000) {
    return {
      remainingMs,
      elapsedSinceZeroSec: 0,
      phase: 'countdown',
      hasSeenCompletedNonce,
    };
  }
  if (remainingMs > 0) {
    return {
      remainingMs,
      elapsedSinceZeroSec: 0,
      phase: hasSeenCompletedNonce ? 'completed' : 'preshow',
      hasSeenCompletedNonce,
    };
  }

  const elapsedSinceZeroSec = Math.max(0, (syncedNowMs - config.targetAtMs) / 1000);
  if (elapsedSinceZeroSec < config.eventDurationSec && !hasSeenCompletedNonce) {
    return {
      remainingMs: 0,
      elapsedSinceZeroSec,
      phase: 'live',
      hasSeenCompletedNonce,
    };
  }

  return {
    remainingMs: 0,
    elapsedSinceZeroSec,
    phase: 'completed',
    hasSeenCompletedNonce: true,
  };
}

export function useLiveEventState(): LiveEventSnapshot {
  const [config, setConfig] = useState<LiveEventConfig | null>(null);
  const [clockReady, setClockReady] = useState<boolean>(() => hasAuthoritativeClock);
  const [tickNow, setTickNow] = useState<number>(() => getSyncedNowMs());
  const [completedNonce, setCompletedNonce] = useState<string | null>(() =>
    getCompletedLiveEventNonce(),
  );

  useEffect(() => {
    const onClockUpdate = () => {
      setClockReady(true);
      setTickNow(getSyncedNowMs());
    };
    clockListeners.add(onClockUpdate);

    const onConfigPush = (cfg: LiveEventConfig) => {
      setConfig(cfg);
      setTickNow(getSyncedNowMs());
    };
    configListeners.add(onConfigPush);

    if (!clockSyncStarted) {
      clockSyncStarted = true;
      void syncServerClockOffset();
    } else {
      void syncServerClockOffset();
    }
    void ensureGlobalLiveEventInitialized();

    // Safety guard: never wait >2s to render if offline
    const readyTimeout = window.setTimeout(() => {
      setClockReady(true);
    }, 2000);

    // Subscribe directly to Firebase RTDB's built-in .info/serverTimeOffset
    // so every browser uses Firebase's exact server clock regardless of local PC clock
    let unsubFbOffset: (() => void) | null = null;
    if (isFirebaseConfigured && rtdb) {
      try {
        unsubFbOffset = fbOnValue(fbRef(rtdb, '.info/serverTimeOffset'), (snap) => {
          const offsetVal = Number(snap.val());
          if (Number.isFinite(offsetVal)) {
            cachedClockOffsetMs = offsetVal;
            hasAuthoritativeClock = true;
            setClockReady(true);
            setTickNow(getSyncedNowMs());
          }
        });
      } catch {
        // Rely on /api/live-event HTTP sync
      }
    }

    const unsubConfig = dbOnValue(dbRef(LIVE_EVENT_CONFIG_PATH), (snap) => {
      if (!snap.exists()) return;
      const parsed = normalizeLiveEventConfig(snap.val());
      if (parsed) {
        setConfig(parsed);
        setTickNow(getSyncedNowMs());
      }
    });

    const onCompletedEvent = () => {
      setCompletedNonce(getCompletedLiveEventNonce());
    };
    const onVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void syncServerClockOffset();
    };
    window.addEventListener('talky:live-event-completed', onCompletedEvent);
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      window.clearTimeout(readyTimeout);
      clockListeners.delete(onClockUpdate);
      configListeners.delete(onConfigPush);
      unsubFbOffset?.();
      unsubConfig();
      window.removeEventListener('talky:live-event-completed', onCompletedEvent);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, []);

  const effectiveConfig = clockReady ? config : null;
  const phasePreview = computeLiveEventPhase(effectiveConfig, tickNow, completedNonce);
  const fastTick =
    phasePreview.phase === 'preshow' ||
    phasePreview.phase === 'live' ||
    (phasePreview.remainingMs > 0 && phasePreview.remainingMs <= 120_000);

  // Periodic REST sync fallback so even restricted networks with blocked WebSockets stay synced
  useEffect(() => {
    const syncPeriodMs = fastTick ? 3000 : 10000;
    const id = window.setInterval(() => {
      void syncServerClockOffset();
    }, syncPeriodMs);
    return () => window.clearInterval(id);
  }, [fastTick]);

  useEffect(() => {
    const interval = window.setInterval(
      () => {
        setTickNow(getSyncedNowMs());
      },
      fastTick ? 200 : 1000,
    );
    return () => window.clearInterval(interval);
  }, [fastTick]);

  const computed = computeLiveEventPhase(effectiveConfig, tickNow, completedNonce);
  return {
    config: effectiveConfig,
    syncedNowMs: tickNow,
    ...computed,
  };
}

async function writeDeveloperLiveEventConfig(
  actingUser: UserProfile,
  payload: Record<string, unknown>,
  fallbackConfig: LiveEventConfig,
  logSummary: string,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  if (!isLiveEventDeveloper(actingUser)) {
    return {
      ok: false,
      error: `Only ${SUPER_ADMIN_EMAIL} can modify the Live Event timer.`,
    };
  }
  try {
    clearCompletedLiveEventNonce();
    await dbSet(dbRef(LIVE_EVENT_CONFIG_PATH), payload);
    await syncServerClockOffset();
    await recordAdminLog({
      category: 'admin',
      action: logSummary,
      actor: actingUser,
      targetId: fallbackConfig.nonce,
      targetName: 'Global Live Event',
    });
    return { ok: true, config: fallbackConfig };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update Live Event.',
    };
  }
}

export async function devSetLiveEventDurationSeconds(
  actingUser: UserProfile,
  totalSeconds: number,
  preShowLeadSec = LIVE_EVENT_PRESHOW_LEAD_SEC,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  const cleanSec = Math.max(0, Math.min(30 * 24 * 3600, Math.floor(Number(totalSeconds))));
  if (!Number.isFinite(cleanSec)) {
    return { ok: false, error: 'Enter a valid duration.' };
  }
  await syncServerClockOffset();
  const now = getSyncedNowMs();
  const durationMs = cleanSec * 1000;
  const cleanLead = Math.max(15, Math.min(120, Math.floor(preShowLeadSec)));
  const nonce = makeNonce('evt');

  const payload = {
    serverAnchorMs: dbServerTimestamp(),
    durationMs,
    targetAtMs: now + durationMs,
    preShowLeadSec: cleanLead,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: dbServerTimestamp(),
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  const fallback: LiveEventConfig = {
    targetAtMs: now + durationMs,
    serverAnchorMs: now,
    durationMs,
    preShowLeadSec: cleanLead,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: now,
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  return writeDeveloperLiveEventConfig(
    actingUser,
    payload,
    fallback,
    `Set Live Event countdown to ${formatCountdownWords(durationMs)}`,
  );
}

export async function devSetLiveEventTargetAtMs(
  actingUser: UserProfile,
  targetAtMs: number,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  if (!Number.isFinite(targetAtMs) || targetAtMs <= 0) {
    return { ok: false, error: 'Choose a valid target date and time.' };
  }
  await syncServerClockOffset();
  const now = getSyncedNowMs();
  const localDiff = targetAtMs - Date.now();
  const serverTargetAtMs = Math.floor(now + localDiff);
  const nonce = makeNonce('evt');

  const payload = {
    targetAtMs: serverTargetAtMs,
    preShowLeadSec: LIVE_EVENT_PRESHOW_LEAD_SEC,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: dbServerTimestamp(),
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  const fallback: LiveEventConfig = {
    targetAtMs: serverTargetAtMs,
    preShowLeadSec: LIVE_EVENT_PRESHOW_LEAD_SEC,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: now,
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  return writeDeveloperLiveEventConfig(
    actingUser,
    payload,
    fallback,
    `Scheduled Live Event for ${new Date(serverTargetAtMs).toLocaleString()}`,
  );
}

export async function devTriggerLiveEventPreShow(
  actingUser: UserProfile,
  leadSeconds = 35,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  const cleanLead = Math.max(10, Math.min(60, Math.floor(leadSeconds)));
  return devSetLiveEventDurationSeconds(actingUser, cleanLead, LIVE_EVENT_PRESHOW_LEAD_SEC);
}

export async function devTriggerLiveEventNow(
  actingUser: UserProfile,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  await syncServerClockOffset();
  const now = getSyncedNowMs();
  const nonce = makeNonce('now');

  const payload = {
    serverAnchorMs: dbServerTimestamp(),
    durationMs: 0,
    targetAtMs: now,
    preShowLeadSec: LIVE_EVENT_PRESHOW_LEAD_SEC,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: dbServerTimestamp(),
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  const fallback: LiveEventConfig = {
    targetAtMs: now,
    serverAnchorMs: now,
    durationMs: 0,
    preShowLeadSec: LIVE_EVENT_PRESHOW_LEAD_SEC,
    eventDurationSec: LIVE_EVENT_DURATION_SEC,
    nonce,
    updatedAt: now,
    updatedBy: actingUser.email || SUPER_ADMIN_EMAIL,
  };
  return writeDeveloperLiveEventConfig(
    actingUser,
    payload,
    fallback,
    'Triggered Global Live Event immediately',
  );
}

export async function devResetLiveEventDefault(
  actingUser: UserProfile,
): Promise<{ ok: boolean; config?: LiveEventConfig; error?: string }> {
  return devSetLiveEventDurationSeconds(
    actingUser,
    Math.floor(LIVE_EVENT_DEFAULT_COUNTDOWN_MS / 1000),
    LIVE_EVENT_PRESHOW_LEAD_SEC,
  );
}
