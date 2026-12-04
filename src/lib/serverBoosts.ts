import { dbGet, dbRef, dbRunTransaction } from './rtdb';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserProfile,
  safeMediaUrl,
  syncUserProfileLocalCache,
  type UserProfile,
} from './storage';

export const MAX_SERVER_BOOSTS = 5;

export interface ServerBoosterRecord {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  boosts: number;
  starsSpent: number;
  lastBoostedAt: number;
}

export interface ServerBoostTierConfig {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  costStars: number;
  emojiLimit: number;
  maxAttachmentsPerMessage: number;
  maxImageMb: number;
  maxAudioMb: number;
  maxVideoMb: number;
  maxPollOptions: number;
  soundboardCount: number;
  soundboardCooldownMs: number;
  discoveryBoostScore: number;
  headline: string;
  perks: string[];
}

export interface ServerBoostPerks {
  level: number;
  maxLevel: number;
  isMaxed: boolean;
  emojiLimit: number;
  maxAttachmentsPerMessage: number;
  maxImageBytes: number;
  maxAudioBytes: number;
  maxVideoBytes: number;
  maxImageMb: number;
  maxAudioMb: number;
  maxVideoMb: number;
  maxPollOptions: number;
  soundboardCount: number;
  soundboardCooldownMs: number;
  discoveryBoostScore: number;
  boosterBadgesUnlocked: boolean;
  railAuraUnlocked: boolean;
  apexCrestUnlocked: boolean;
}

export const SERVER_BOOST_TIERS: readonly ServerBoostTierConfig[] = [
  {
    level: 1,
    name: 'Spark',
    costStars: 100,
    emojiLimit: 10,
    maxAttachmentsPerMessage: 10,
    maxImageMb: 15,
    maxAudioMb: 25,
    maxVideoMb: 50,
    maxPollOptions: 8,
    soundboardCount: 8,
    soundboardCooldownMs: 1500,
    discoveryBoostScore: 1,
    headline: '10 Custom Emojis & Booster Badges',
    perks: [
      '10 custom server emoji slots (2x base)',
      'Server Booster badge for contributors in chat & member list',
      'Level 1 Boost Crest in server header & discovery',
    ],
  },
  {
    level: 2,
    name: 'Surge',
    costStars: 150,
    emojiLimit: 18,
    maxAttachmentsPerMessage: 14,
    maxImageMb: 20,
    maxAudioMb: 35,
    maxVideoMb: 75,
    maxPollOptions: 8,
    soundboardCount: 10,
    soundboardCooldownMs: 1500,
    discoveryBoostScore: 2,
    headline: '18 Emojis, 14 Attachments & Soundboard+',
    perks: [
      '18 custom server emoji slots',
      '14 attachments per message (20 MB image · 35 MB audio · 75 MB video)',
      'Unlocks 2 extra Voice Soundboard effects (10 total)',
    ],
  },
  {
    level: 3,
    name: 'Prism',
    costStars: 200,
    emojiLimit: 28,
    maxAttachmentsPerMessage: 14,
    maxImageMb: 20,
    maxAudioMb: 35,
    maxVideoMb: 75,
    maxPollOptions: 12,
    soundboardCount: 12,
    soundboardCooldownMs: 1200,
    discoveryBoostScore: 4,
    headline: '28 Emojis, 12-Option Polls & Discovery Spotlight',
    perks: [
      '28 custom server emoji slots',
      '12 answer choices in channel polls (up from 8)',
      'Unlocks 2 more Voice Soundboard effects (12 total)',
      'Priority ranking in Explore Public Servers',
    ],
  },
  {
    level: 4,
    name: 'Overdrive',
    costStars: 250,
    emojiLimit: 40,
    maxAttachmentsPerMessage: 18,
    maxImageMb: 25,
    maxAudioMb: 45,
    maxVideoMb: 90,
    maxPollOptions: 12,
    soundboardCount: 14,
    soundboardCooldownMs: 1000,
    discoveryBoostScore: 6,
    headline: '40 Emojis, 18 Attachments & Server Aura',
    perks: [
      '40 custom server emoji slots',
      '18 attachments per message (25 MB image · 45 MB audio · 90 MB video)',
      'Unlocks 2 more Voice Soundboard effects (14 total)',
      'Luminous Boost Aura on server icon & header',
    ],
  },
  {
    level: 5,
    name: 'Apex',
    costStars: 300,
    emojiLimit: 50,
    maxAttachmentsPerMessage: 20,
    maxImageMb: 30,
    maxAudioMb: 50,
    maxVideoMb: 100,
    maxPollOptions: 16,
    soundboardCount: 16,
    soundboardCooldownMs: 700,
    discoveryBoostScore: 10,
    headline: '50 Emojis, 20 Attachments, 16-Option Polls & Max Aura',
    perks: [
      '50 custom server emoji slots (10x base capacity)',
      '20 attachments per message (30 MB image · 50 MB audio · 100 MB video)',
      '16 answer choices in channel polls',
      'Full 16-pad Voice Soundboard with rapid 0.7s cooldown',
      'Apex Crown crest & top Discovery spotlight',
    ],
  },
] as const;

export function clampServerBoostCount(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(MAX_SERVER_BOOSTS, Math.floor(num)));
}

export function getServerBoostCount(
  server: { boostCount?: number | null } | null | undefined,
): number {
  return clampServerBoostCount(server?.boostCount);
}

export function getNextBoostTier(
  currentBoosts: number,
): ServerBoostTierConfig | null {
  const clamped = clampServerBoostCount(currentBoosts);
  if (clamped >= MAX_SERVER_BOOSTS) return null;
  return SERVER_BOOST_TIERS[clamped] ?? null;
}

export function getNextBoostCost(currentBoosts: number): number | null {
  return getNextBoostTier(currentBoosts)?.costStars ?? null;
}

export function getServerBoostPerks(
  serverOrCount: { boostCount?: number | null } | number | null | undefined,
): ServerBoostPerks {
  const level =
    typeof serverOrCount === 'number'
      ? clampServerBoostCount(serverOrCount)
      : clampServerBoostCount(serverOrCount?.boostCount);

  if (level <= 0) {
    return {
      level: 0,
      maxLevel: MAX_SERVER_BOOSTS,
      isMaxed: false,
      emojiLimit: 5,
      maxAttachmentsPerMessage: 10,
      maxImageMb: 15,
      maxAudioMb: 25,
      maxVideoMb: 50,
      maxImageBytes: 15 * 1024 * 1024,
      maxAudioBytes: 25 * 1024 * 1024,
      maxVideoBytes: 50 * 1024 * 1024,
      maxPollOptions: 8,
      soundboardCount: 8,
      soundboardCooldownMs: 1500,
      discoveryBoostScore: 0,
      boosterBadgesUnlocked: false,
      railAuraUnlocked: false,
      apexCrestUnlocked: false,
    };
  }

  const tier = SERVER_BOOST_TIERS[level - 1] ?? SERVER_BOOST_TIERS[0];
  return {
    level,
    maxLevel: MAX_SERVER_BOOSTS,
    isMaxed: level >= MAX_SERVER_BOOSTS,
    emojiLimit: tier.emojiLimit,
    maxAttachmentsPerMessage: tier.maxAttachmentsPerMessage,
    maxImageMb: tier.maxImageMb,
    maxAudioMb: tier.maxAudioMb,
    maxVideoMb: tier.maxVideoMb,
    maxImageBytes: tier.maxImageMb * 1024 * 1024,
    maxAudioBytes: tier.maxAudioMb * 1024 * 1024,
    maxVideoBytes: tier.maxVideoMb * 1024 * 1024,
    maxPollOptions: tier.maxPollOptions,
    soundboardCount: tier.soundboardCount,
    soundboardCooldownMs: tier.soundboardCooldownMs,
    discoveryBoostScore: tier.discoveryBoostScore,
    boosterBadgesUnlocked: level >= 1,
    railAuraUnlocked: level >= 4,
    apexCrestUnlocked: level >= 5,
  };
}

export function normalizeServerBoosters(
  raw: unknown,
): Record<string, ServerBoosterRecord> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Array.isArray(raw)
    ? raw.map((item, idx) => [String(idx), item] as const)
    : Object.entries(raw as Record<string, unknown>);

  const out: Record<string, ServerBoosterRecord> = {};
  for (const [key, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    const obj = val as Partial<ServerBoosterRecord>;
    const userId =
      typeof obj.userId === 'string' && obj.userId.trim()
        ? obj.userId.trim()
        : key.trim();
    if (!userId) continue;
    const boosts =
      typeof obj.boosts === 'number' && Number.isFinite(obj.boosts)
        ? Math.max(1, Math.min(MAX_SERVER_BOOSTS, Math.floor(obj.boosts)))
        : 1;
    const starsSpent =
      typeof obj.starsSpent === 'number' && Number.isFinite(obj.starsSpent)
        ? Math.max(0, Math.floor(obj.starsSpent))
        : 0;
    out[userId] = {
      userId,
      username: typeof obj.username === 'string' ? obj.username.trim() : 'member',
      displayName:
        typeof obj.displayName === 'string' && obj.displayName.trim()
          ? obj.displayName.trim()
          : typeof obj.username === 'string' && obj.username.trim()
            ? obj.username.trim()
            : 'Member',
      avatarUrl: safeMediaUrl(obj.avatarUrl),
      boosts,
      starsSpent,
      lastBoostedAt:
        typeof obj.lastBoostedAt === 'number' && Number.isFinite(obj.lastBoostedAt)
          ? obj.lastBoostedAt
          : 0,
    };
  }
  return out;
}

export function getSortedServerBoosters(
  boosters: Record<string, ServerBoosterRecord> | null | undefined,
): ServerBoosterRecord[] {
  if (!boosters) return [];
  return Object.values(boosters).sort((a, b) => {
    if (b.boosts !== a.boosts) return b.boosts - a.boosts;
    return b.lastBoostedAt - a.lastBoostedAt;
  });
}

export function getUserServerBoostCount(
  server: { boosters?: Record<string, ServerBoosterRecord> | null } | null | undefined,
  userId: string | null | undefined,
): number {
  if (!server?.boosters || !userId) return 0;
  return server.boosters[userId]?.boosts ?? 0;
}

export function userHasBoostedServer(
  server: {
    boostCount?: number | null;
    boosters?: Record<string, ServerBoosterRecord> | null;
  } | null | undefined,
  userId: string | null | undefined,
): boolean {
  if (!server || !userId) return false;
  if (getServerBoostCount(server) < 1) return false;
  return getUserServerBoostCount(server, userId) > 0;
}

export interface ServerBoostRawNode {
  boostCount?: number;
  boosters?: Record<string, ServerBoosterRecord>;
  updatedAt?: number;
  name?: string;
}

export async function boostServerWithStars(params: {
  user: UserProfile;
  serverId: string;
}): Promise<{
  ok: boolean;
  updatedUser?: UserProfile;
  newBoostCount?: number;
  boosters?: Record<string, ServerBoosterRecord>;
  costStars?: number;
  error?: string;
}> {
  const { user, serverId } = params;
  if (!user?.id || !serverId) {
    return { ok: false, error: 'Missing user or server.' };
  }

  let starsDeducted = 0;
  let updatedUser: UserProfile | undefined;

  const refundStars = async (amount: number) => {
    if (amount <= 0) return;
    await dbRunTransaction(dbRef(`users/${user.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : user;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      return {
        ...baseObj,
        stars: currStars + amount,
        updatedAt: Date.now(),
      };
    })
      .then((tx) => {
        if (tx.committed && tx.value && typeof tx.value === 'object') {
          const restored = normalizeUserProfile({
            ...user,
            ...(tx.value as Partial<UserProfile>),
            id: user.id,
          });
          syncUserProfileLocalCache(restored);
        }
      })
      .catch(() => {});
  };

  try {
    const serverSnap = await dbGet(dbRef(`servers/${serverId}`));
    if (!serverSnap.exists()) {
      return { ok: false, error: 'Server not found.' };
    }
    const initialRaw = serverSnap.val() as ServerBoostRawNode;
    const initialBoostCount = clampServerBoostCount(initialRaw?.boostCount);
    const nextTier = getNextBoostTier(initialBoostCount);
    if (!nextTier) {
      return {
        ok: false,
        error: `This server is already at the maximum ${MAX_SERVER_BOOSTS} boosts.`,
      };
    }
    const costStars = nextTier.costStars;

    await dbGet(dbRef(`users/${user.id}`)).catch(() => null);
    let insufficient = false;

    const userTx = await dbRunTransaction(dbRef(`users/${user.id}`), (raw) => {
      const baseObj =
        raw && typeof raw === 'object' ? (raw as Partial<UserProfile>) : user;
      const currStars =
        typeof baseObj.stars === 'number' && Number.isFinite(baseObj.stars)
          ? Math.max(0, Math.floor(baseObj.stars))
          : DEFAULT_STARTING_STARS;
      if (currStars < costStars) {
        insufficient = true;
        return undefined;
      }
      return {
        ...baseObj,
        stars: currStars - costStars,
        updatedAt: Date.now(),
      };
    });

    if (insufficient || !userTx.committed) {
      return {
        ok: false,
        error: insufficient
          ? `You need ${costStars.toLocaleString()} Stars for Boost Level ${nextTier.level}.`
          : 'Could not deduct Stars right now. Please try again.',
      };
    }

    starsDeducted = costStars;
    const rawUserVal =
      userTx.value && typeof userTx.value === 'object'
        ? (userTx.value as Partial<UserProfile>)
        : {};
    updatedUser = normalizeUserProfile({
      ...user,
      ...rawUserVal,
      id: user.id,
      stars:
        typeof rawUserVal.stars === 'number'
          ? rawUserVal.stars
          : Math.max(0, (user.stars ?? DEFAULT_STARTING_STARS) - costStars),
    });
    syncUserProfileLocalCache(updatedUser);

    let maxReachedInRace = false;
    let tierChangedInRace = false;
    const now = Date.now();

    const serverTx = await dbRunTransaction(dbRef(`servers/${serverId}`), (raw) => {
      if (!raw || typeof raw !== 'object') return undefined;
      const srv = raw as Record<string, unknown>;
      const currBoosts = clampServerBoostCount(srv.boostCount);
      if (currBoosts >= MAX_SERVER_BOOSTS) {
        maxReachedInRace = true;
        return undefined;
      }
      const liveNextTier = getNextBoostTier(currBoosts);
      if (!liveNextTier || liveNextTier.costStars !== costStars) {
        tierChangedInRace = true;
        return undefined;
      }

      const prevBoosters = normalizeServerBoosters(srv.boosters);
      const prevEntry = prevBoosters[user.id];
      const nextBoosters: Record<string, ServerBoosterRecord> = {
        ...prevBoosters,
        [user.id]: {
          userId: user.id,
          username: user.username,
          displayName: user.displayName || user.username,
          avatarUrl: safeMediaUrl(user.avatarUrl),
          boosts: Math.min(MAX_SERVER_BOOSTS, (prevEntry?.boosts ?? 0) + 1),
          starsSpent: (prevEntry?.starsSpent ?? 0) + costStars,
          lastBoostedAt: now,
        },
      };

      return {
        ...srv,
        boostCount: currBoosts + 1,
        boosters: nextBoosters,
        updatedAt: now,
      };
    });

    if (!serverTx.committed || !serverTx.value || typeof serverTx.value !== 'object') {
      await refundStars(starsDeducted);
      return {
        ok: false,
        error: maxReachedInRace
          ? `This server already reached the maximum ${MAX_SERVER_BOOSTS} boosts. Your Stars were refunded.`
          : tierChangedInRace
            ? 'Boost tier changed while processing. Your Stars were refunded — please try again.'
            : 'Could not apply boost to this server. Your Stars were refunded.',
      };
    }

    const updatedSrvVal = serverTx.value as ServerBoostRawNode;
    return {
      ok: true,
      updatedUser,
      newBoostCount: clampServerBoostCount(updatedSrvVal.boostCount),
      boosters: normalizeServerBoosters(updatedSrvVal.boosters),
      costStars,
    };
  } catch (err) {
    if (starsDeducted > 0) {
      await refundStars(starsDeducted);
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to boost server.',
    };
  }
}
