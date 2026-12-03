import { dbGet, dbOnValue, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeAdventClaims,
  normalizeUserProfile,
  syncUserProfileLocalCache,
  type AdventDayClaim,
  type UserProfile,
} from './storage';

export type AdventDoorTheme =
  | 'present-crimson'
  | 'present-emerald'
  | 'present-pearl'
  | 'present-gold'
  | 'logo-obsidian'
  | 'logo-gold'
  | 'logo-frost'
  | 'logo-finale';

export interface AdventDoorSpec {
  day: number;
  title: string;
  note: string;
  stars: number;
  theme: AdventDoorTheme;
  isLogoDoor: boolean;
  isPresentDoor: boolean;
}

export const ADVENT_DOORS: AdventDoorSpec[] = [
  {
    day: 1,
    title: 'First Snowfall Parcel',
    note: 'A crimson velvet parcel sealed with gold ribbon to kick off December.',
    stars: 150,
    theme: 'present-crimson',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 2,
    title: 'Talky Frost Crest',
    note: 'Embossed obsidian crest forged with the winter Talky emblem.',
    stars: 200,
    theme: 'logo-obsidian',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 3,
    title: 'Gilded Talky Seal',
    note: 'A brushed champagne-gold vault stamped with the Santa-hat logo.',
    stars: 300,
    theme: 'logo-gold',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 4,
    title: 'Pine & Ivory Ribbon',
    note: 'Deep evergreen wrapping tied cleanly with cream silk.',
    stars: 150,
    theme: 'present-emerald',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 5,
    title: 'Bronze Foil Gift',
    note: 'Warm metallic foil paired with a crisp crimson ribbon.',
    stars: 250,
    theme: 'present-gold',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 6,
    title: 'Arctic Glass Medallion',
    note: 'Frosted crystal pane framing the signature Talky mark.',
    stars: 200,
    theme: 'logo-frost',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 7,
    title: 'Silver Frost Box',
    note: 'A week-one milestone parcel finished in midnight sapphire & silver.',
    stars: 350,
    theme: 'present-pearl',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 8,
    title: 'Velvet Ribbon Surprise',
    note: 'Rich burgundy paper trimmed with delicate gold piping.',
    stars: 175,
    theme: 'present-crimson',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 9,
    title: 'Midnight Talky Stamp',
    note: 'Precision-milled dark steel door bearing the Talky crest.',
    stars: 200,
    theme: 'logo-obsidian',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 10,
    title: 'Winter Garland Parcel',
    note: 'Double-digit countdown box wrapped in pine velvet and gold.',
    stars: 300,
    theme: 'present-emerald',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 11,
    title: 'Warm Amber Keepsake',
    note: 'Candleglow gold foil box tied in deep satin crimson.',
    stars: 200,
    theme: 'present-gold',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 12,
    title: 'Midwinter Talky Vault',
    note: 'Halfway to Christmas — gilded Talky seal with bonus Stars.',
    stars: 450,
    theme: 'logo-gold',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 13,
    title: 'Moonlit Silver Gift',
    note: 'Slate sapphire parcel crossed with crisp platinum ribbon.',
    stars: 225,
    theme: 'present-pearl',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 14,
    title: 'Fireside Parcel',
    note: 'Cozy crimson gift box tucked beside the hearth.',
    stars: 250,
    theme: 'present-crimson',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 15,
    title: 'Crystal Talky Emblem',
    note: 'Frosted window pane glowing softly behind the Talky logo.',
    stars: 400,
    theme: 'logo-frost',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 16,
    title: 'Evergreen Box',
    note: 'Hand-tied forest ribbon hiding a generous Star stash.',
    stars: 225,
    theme: 'present-emerald',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 17,
    title: 'Spiced Gold Ribbon',
    note: 'Gilded parcel wrapped tight for the final week countdown.',
    stars: 250,
    theme: 'present-gold',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 18,
    title: 'Obsidian Talky Seal',
    note: 'One week left — brushed obsidian door with the Talky badge.',
    stars: 450,
    theme: 'logo-obsidian',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 19,
    title: 'Snowglobe Parcel',
    note: 'Frost-dusted midnight gift with silver satin ribbon.',
    stars: 275,
    theme: 'present-pearl',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 20,
    title: 'Solstice Velvet Gift',
    note: 'Rich festive crimson parcel marking five days to go.',
    stars: 400,
    theme: 'present-crimson',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 21,
    title: 'Longest Night Crest',
    note: 'Winter Solstice gilded Talky emblem shining in the dark.',
    stars: 350,
    theme: 'logo-gold',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 22,
    title: 'Mistletoe Ribbon Box',
    note: 'Deep pine gift box tied with bright cream-gold ribbon.',
    stars: 300,
    theme: 'present-emerald',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 23,
    title: "Caroler's Foil Gift",
    note: 'Warm bronze-gold present waiting on Christmas Eve Eve.',
    stars: 350,
    theme: 'present-gold',
    isLogoDoor: false,
    isPresentDoor: true,
  },
  {
    day: 24,
    title: 'Christmas Eve Vault',
    note: 'Frosted crystal Talky door on the eve of Christmas.',
    stars: 600,
    theme: 'logo-frost',
    isLogoDoor: true,
    isPresentDoor: false,
  },
  {
    day: 25,
    title: 'Christmas Day Grand Finale',
    note: 'The 25th Grand Vault — crimson ribbon, gold seal & 1,000 Stars!',
    stars: 1000,
    theme: 'logo-finale',
    isLogoDoor: true,
    isPresentDoor: true,
  },
];

export const ADVENT_TOTAL_DAYS = 25;

export function getUnlockedAdventMaxDay(serverNowMs: number): number {
  const d = new Date(serverNowMs);
  const year = d.getFullYear();
  const month = d.getMonth(); // 11 = December
  const date = d.getDate();

  if (year > 2026) return ADVENT_TOTAL_DAYS;
  if (year < 2026 || month < 11) return 0;
  return Math.min(ADVENT_TOTAL_DAYS, Math.max(0, date));
}

export function getNextAdventUnlockMs(
  serverNowMs: number,
  unlockedMaxDay: number,
): number | null {
  if (unlockedMaxDay >= ADVENT_TOTAL_DAYS) return null;
  const nextDay = Math.max(1, unlockedMaxDay + 1);
  const target = new Date(2026, 11, nextDay, 0, 0, 0, 0).getTime();
  return Math.max(0, target - serverNowMs);
}

export function getDoorUnlockMs(day: number): number {
  return new Date(2026, 11, Math.min(25, Math.max(1, day)), 0, 0, 0, 0).getTime();
}

export function formatAdventCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export function subscribeToServerTimeOffset(
  onOffset: (offsetMs: number) => void,
): () => void {
  let active = true;

  // 1. Fetch authoritative HTTP server clock (/api/time)
  const clientBefore = Date.now();
  fetch('/api/time', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { nowMs?: number } | null) => {
      if (!active || !data || typeof data.nowMs !== 'number') return;
      const clientAfter = Date.now();
      const midpoint = Math.round((clientBefore + clientAfter) / 2);
      onOffset(data.nowMs - midpoint);
    })
    .catch(() => {
      // Fall back to Firebase RTDB offset or local clock
    });

  // 2. Also listen to Firebase RTDB .info/serverTimeOffset if configured
  const unsubRtdb = dbOnValue(dbRef('.info/serverTimeOffset'), (snap) => {
    if (!active || !snap.exists()) return;
    const val = snap.val();
    if (typeof val === 'number' && Number.isFinite(val)) {
      onOffset(val);
    }
  });

  return () => {
    active = false;
    unsubRtdb();
  };
}

export async function claimAdventDoor(
  actingUser: UserProfile,
  day: number,
  serverNowMs: number,
): Promise<{
  ok: boolean;
  starsAwarded?: number;
  user?: UserProfile;
  alreadyClaimed?: boolean;
  locked?: boolean;
  error?: string;
}> {
  if (!actingUser?.id) {
    return { ok: false, error: 'You must be signed in to open Advent doors.' };
  }
  const spec = ADVENT_DOORS.find((d) => d.day === day);
  if (!spec) {
    return { ok: false, error: 'Invalid Advent door.' };
  }

  // Re-verify server clock before claiming
  let verifiedNowMs = serverNowMs;
  try {
    const res = await fetch('/api/time', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { nowMs?: number };
      if (typeof json.nowMs === 'number' && Number.isFinite(json.nowMs)) {
        verifiedNowMs = json.nowMs;
      }
    }
  } catch {
    // Use passed server-adjusted timestamp
  }

  const unlockedMaxDay = getUnlockedAdventMaxDay(verifiedNowMs);
  if (day > unlockedMaxDay) {
    return {
      ok: false,
      locked: true,
      error: `Day ${day} unlocks on December ${day}, 2026. Please wait until that day arrives.`,
    };
  }

  const existingClaims = normalizeAdventClaims(actingUser.advent2026Claims);
  if (existingClaims[String(day)]) {
    return {
      ok: true,
      alreadyClaimed: true,
      starsAwarded: existingClaims[String(day)].stars,
      user: actingUser,
    };
  }

  try {
    await dbGet(dbRef(`users/${actingUser.id}`)).catch(() => null);

    let alreadyClaimed = false;
    const now = Date.now();
    const claimRecord: AdventDayClaim = {
      day,
      stars: spec.stars,
      claimedAt: now,
    };

    const txRes = await dbRunTransaction(dbRef(`users/${actingUser.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : actingUser;
      const claims = normalizeAdventClaims(baseObj.advent2026Claims);
      if (claims[String(day)]) {
        alreadyClaimed = true;
        return undefined;
      }
      alreadyClaimed = false;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;

      return {
        ...baseObj,
        stars: currStars + spec.stars,
        advent2026Claims: {
          ...claims,
          [String(day)]: claimRecord,
        },
        updatedAt: now,
      };
    });

    if (alreadyClaimed) {
      const existing = normalizeAdventClaims(actingUser.advent2026Claims)[String(day)];
      return {
        ok: true,
        alreadyClaimed: true,
        starsAwarded: existing?.stars ?? spec.stars,
        user: actingUser,
      };
    }

    if (!txRes.committed) {
      return { ok: false, error: 'Could not open this Advent door right now.' };
    }

    const committedRaw =
      txRes.value && typeof txRes.value === 'object'
        ? (txRes.value as Partial<UserProfile>)
        : null;

    const updatedUser = normalizeUserProfile({
      ...actingUser,
      ...(committedRaw ?? {}),
      id: actingUser.id,
      stars:
        typeof committedRaw?.stars === 'number'
          ? committedRaw.stars
          : (actingUser.stars ?? DEFAULT_STARTING_STARS) + spec.stars,
      advent2026Claims: {
        ...existingClaims,
        ...(committedRaw?.advent2026Claims ?? {}),
        [String(day)]: claimRecord,
      },
    });

    syncUserProfileLocalCache(updatedUser);
    return {
      ok: true,
      starsAwarded: spec.stars,
      user: updatedUser,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to open Advent door.';
    return { ok: false, error: msg };
  }
}

export function playAdventChime(isFinale = false): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = isFinale
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [659.25, 880, 1046.5, 1318.51];
    const startAt = ctx.currentTime + 0.02;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt + idx * 0.065);

      gain.gain.setValueAtTime(0.0001, startAt + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.08, startAt + idx * 0.065 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + idx * 0.065 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt + idx * 0.065);
      osc.stop(startAt + idx * 0.065 + 0.6);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1400);
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}
