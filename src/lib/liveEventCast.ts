import { useEffect, useMemo, useState } from 'react';
import { SUPER_ADMIN_EMAIL } from './badges';
import { getUserGlobalRank, subscribeToGlobalRanks, type GlobalRank } from './ranks';
import { resolveMemberPresence, subscribeToPresence, type PresenceRecord } from './servers';
import { subscribeToAllUsers } from './social';
import { DEFAULT_CROP, type MediaCrop, type UserProfile } from './storage';
import { getAvatarDecorationById } from './vitroCatalog';

export type BattleCharacterSlot = 'dev' | 'ally1' | 'ally2' | 'ally3' | 'hacker';

export interface ResolvedStoryMember {
  slot: BattleCharacterSlot;
  userId: string | null;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  equippedAvatarDecoration: string | null;
  rankLabel: string;
  rankColor: string;
  accentHex: string;
  isOnline: boolean;
  voiceFreq: number;
  voiceWave: OscillatorType;
}

export interface ResolvedEventCast {
  dev: ResolvedStoryMember;
  ally1: ResolvedStoryMember;
  ally2: ResolvedStoryMember;
  ally3: ResolvedStoryMember;
  hacker: ResolvedStoryMember;
  bySlot: Record<BattleCharacterSlot, ResolvedStoryMember>;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let state = hashSeed(seedStr || 'talky3_event') || 1337;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function toMemberFromProfile(
  slot: BattleCharacterSlot,
  user: UserProfile,
  globalRanks: GlobalRank[],
  isOnline: boolean,
  fallbackRank: string,
  accentHex: string,
  voiceFreq: number,
  voiceWave: OscillatorType,
): ResolvedStoryMember {
  const rank = getUserGlobalRank(user, globalRanks);
  return {
    slot,
    userId: user.id,
    displayName: (user.displayName || user.username || 'Player').trim(),
    username: (user.username || 'player').replace(/^@+/, ''),
    avatarUrl: user.avatarUrl ?? null,
    avatarColor: user.avatarColor || '#262626',
    avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
    equippedAvatarDecoration:
      getAvatarDecorationById(user.avatarDecorationId)?.items?.[0]?.asset ?? null,
    rankLabel: rank?.name ? rank.name : fallbackRank,
    rankColor: rank?.color || accentHex,
    accentHex,
    isOnline,
    voiceFreq,
    voiceWave,
  };
}

function makeFallbackMember(
  slot: BattleCharacterSlot,
  displayName: string,
  username: string,
  rankLabel: string,
  accentHex: string,
  avatarColor: string,
  voiceFreq: number,
  voiceWave: OscillatorType,
): ResolvedStoryMember {
  return {
    slot,
    userId: null,
    displayName,
    username,
    avatarUrl: null,
    avatarColor,
    avatarCrop: { ...DEFAULT_CROP },
    equippedAvatarDecoration: null,
    rankLabel,
    rankColor: accentHex,
    accentHex,
    isOnline: slot !== 'hacker',
    voiceFreq,
    voiceWave,
  };
}

export function buildResolvedEventCast(
  allUsers: UserProfile[],
  presenceMap: Record<string, PresenceRecord | undefined>,
  globalRanks: GlobalRank[],
  currentUser: UserProfile | null,
  nonce: string,
): ResolvedEventCast {
  // Merge currentUser if not already in allUsers snapshot
  const mergedMap = new Map<string, UserProfile>();
  for (const u of allUsers) {
    if (u?.id) mergedMap.set(u.id, u);
  }
  if (currentUser?.id) {
    mergedMap.set(currentUser.id, currentUser);
  }
  const pool = Array.from(mergedMap.values());

  // 1. Developer slot: strictly match developer@gmail.com displayName & pfp
  const devUser =
    pool.find(
      (u) => u.email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL,
    ) ?? null;

  const devMember = devUser
    ? toMemberFromProfile(
        'dev',
        devUser,
        globalRanks,
        true,
        'DEV',
        '#34d399',
        215,
        'triangle',
      )
    : makeFallbackMember(
        'dev',
        'Developer',
        'developer',
        'DEV',
        '#34d399',
        '#064e3b',
        215,
        'triangle',
      );

  // 2. 3 Random Online Users (apart from dev) with their real displayName, pfp, & rank (or "OG")
  const nonDevUsers = pool.filter(
    (u) =>
      !u.isBot &&
      u.email?.trim().toLowerCase() !== SUPER_ADMIN_EMAIL &&
      u.id !== devUser?.id,
  );

  const onlineNonDev: UserProfile[] = [];
  const offlineNonDev: UserProfile[] = [];

  for (const u of nonDevUsers) {
    const resolved = resolveMemberPresence(u, presenceMap, currentUser?.id);
    if (resolved.isActive) {
      onlineNonDev.push(u);
    } else {
      offlineNonDev.push(u);
    }
  }

  const shuffledOnline = seededShuffle(onlineNonDev, `${nonce}_online`);
  const shuffledOffline = seededShuffle(offlineNonDev, `${nonce}_offline`);
  const selectedThree = [...shuffledOnline, ...shuffledOffline].slice(0, 3);

  const ally1 = selectedThree[0]
    ? toMemberFromProfile(
        'ally1',
        selectedThree[0],
        globalRanks,
        onlineNonDev.some((u) => u.id === selectedThree[0].id),
        'OG',
        '#38bdf8',
        285,
        'sine',
      )
    : makeFallbackMember(
        'ally1',
        'OG Member #1',
        'member_01',
        'OG',
        '#38bdf8',
        '#0c4a6e',
        285,
        'sine',
      );

  const ally2 = selectedThree[1]
    ? toMemberFromProfile(
        'ally2',
        selectedThree[1],
        globalRanks,
        onlineNonDev.some((u) => u.id === selectedThree[1].id),
        'OG',
        '#f472b6',
        350,
        'sine',
      )
    : makeFallbackMember(
        'ally2',
        'OG Member #2',
        'member_02',
        'OG',
        '#f472b6',
        '#701a75',
        350,
        'sine',
      );

  const ally3 = selectedThree[2]
    ? toMemberFromProfile(
        'ally3',
        selectedThree[2],
        globalRanks,
        onlineNonDev.some((u) => u.id === selectedThree[2].id),
        'OG',
        '#fbbf24',
        315,
        'triangle',
      )
    : makeFallbackMember(
        'ally3',
        'OG Member #3',
        'member_03',
        'OG',
        '#fbbf24',
        '#78350f',
        315,
        'triangle',
      );

  const hacker = makeFallbackMember(
    'hacker',
    'NULL_ROOT',
    '0xDEAD_BOTNET',
    'HACKER',
    '#ef4444',
    '#450a0a',
    125,
    'sawtooth',
  );

  return {
    dev: devMember,
    ally1,
    ally2,
    ally3,
    hacker,
    bySlot: {
      dev: devMember,
      ally1,
      ally2,
      ally3,
      hacker,
    },
  };
}

export function useLiveEventCast(
  active: boolean,
  currentUser: UserProfile | null,
  nonce: string,
): ResolvedEventCast {
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceRecord>>({});
  const [globalRanks, setGlobalRanks] = useState<GlobalRank[]>([]);

  useEffect(() => {
    if (!active) return;
    const unsubUsers = subscribeToAllUsers(setAllUsers);
    const unsubPresence = subscribeToPresence(setPresenceMap);
    const unsubRanks = subscribeToGlobalRanks(setGlobalRanks);
    return () => {
      unsubUsers();
      unsubPresence();
      unsubRanks();
    };
  }, [active]);

  return useMemo(
    () => buildResolvedEventCast(allUsers, presenceMap, globalRanks, currentUser, nonce),
    [allUsers, presenceMap, globalRanks, currentUser, nonce],
  );
}
