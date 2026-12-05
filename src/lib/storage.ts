import { dbGet, dbOnValue, dbRef, dbServerTimestamp, dbUpdate } from './rtdb';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';
import { isAdminUser, isSuperAdmin } from './badges';
import { recordAdminLog } from './adminLogs';
import {
  normalizeUserNameStyle,
  normalizeUserProfileTheme,
  type UserNameStyle,
  type UserProfileTheme,
} from './userStyles';
import {
  normalizeProfileGallery,
  normalizeProfileLinks,
  normalizeProfileWidgets,
  type ProfileGalleryItem,
  type ProfileLinkItem,
  type ProfileWidgetItem,
} from './profileExtras';
import {
  normalizeCustomProfileLayout,
  normalizeProfileLayoutMode,
  type CustomProfileLayout,
  type ProfileLayoutMode,
} from './profileLayout';
import {
  normalizeFavoriteGifs,
  type FavoriteGifItem,
} from './favoriteGifs';

export type UserStatus = 'online' | 'idle' | 'dnd' | 'invisible';

export const USER_STATUS_OPTIONS: Array<{
  id: UserStatus;
  label: string;
  description: string;
}> = [
  { id: 'online', label: 'Online', description: 'Active and visible to everyone' },
  { id: 'idle', label: 'Idle', description: 'Away from keyboard' },
  { id: 'dnd', label: 'Do Not Disturb', description: 'Busy right now' },
  { id: 'invisible', label: 'Invisible', description: 'Appear offline while signed in' },
];

export type DmPrivacyLevel = 'everyone' | 'mutual_servers' | 'friends' | 'nobody';
export type FriendRequestPrivacyLevel = 'everyone' | 'mutual_servers' | 'nobody';
export type StatusPrivacyLevel = 'everyone' | 'friends' | 'nobody';

export interface UserPrivacySettings {
  whoCanDm: DmPrivacyLevel;
  whoCanAddFriend: FriendRequestPrivacyLevel;
  whoCanSeeStatus: StatusPrivacyLevel;
}

export const DEFAULT_PRIVACY_SETTINGS: UserPrivacySettings = {
  whoCanDm: 'everyone',
  whoCanAddFriend: 'everyone',
  whoCanSeeStatus: 'everyone',
};

export function normalizePrivacySettings(
  raw: Partial<UserPrivacySettings> | null | undefined,
): UserPrivacySettings {
  const whoCanDm: DmPrivacyLevel =
    raw?.whoCanDm === 'mutual_servers' ||
    raw?.whoCanDm === 'friends' ||
    raw?.whoCanDm === 'nobody' ||
    raw?.whoCanDm === 'everyone'
      ? raw.whoCanDm
      : 'everyone';
  const whoCanAddFriend: FriendRequestPrivacyLevel =
    raw?.whoCanAddFriend === 'mutual_servers' ||
    raw?.whoCanAddFriend === 'nobody' ||
    raw?.whoCanAddFriend === 'everyone'
      ? raw.whoCanAddFriend
      : 'everyone';
  const whoCanSeeStatus: StatusPrivacyLevel =
    raw?.whoCanSeeStatus === 'friends' ||
    raw?.whoCanSeeStatus === 'nobody' ||
    raw?.whoCanSeeStatus === 'everyone'
      ? raw.whoCanSeeStatus
      : 'everyone';
  return {
    whoCanDm,
    whoCanAddFriend,
    whoCanSeeStatus,
  };
}

export function normalizeUserStatus(val: unknown): UserStatus {
  if (val === 'idle' || val === 'dnd' || val === 'invisible' || val === 'online') {
    return val;
  }
  return 'online';
}

export interface MediaCrop {
  scale: number;
  x: number; // normalized percentage offset (-50 to 50)
  y: number; // normalized percentage offset (-50 to 50)
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  username: string;
  pronouns: string;
  aboutMe: string;
  status?: UserStatus;
  customStatusText?: string;
  customStatusEmoji?: string | null;
  avatarColor: string;
  avatarUrl: string | null;
  avatarCrop: MediaCrop;
  bannerColor: string;
  bannerUrl: string | null;
  bannerCrop: MediaCrop;
  profileBgUrl: string | null;
  profileBgCrop: MediaCrop;
  profileBgOpacity?: number;
  profileMusicUrl?: string | null;
  profileMusicTitle?: string;
  profileMusicArtist?: string;
  profileMusicAutoplay?: boolean;
  profileMusicVolume?: number;
  profileTheme?: UserProfileTheme | null;
  nameStyle?: UserNameStyle | null;
  profileEffectId: string | null;
  avatarDecorationId: string | null;
  profileFrameId: string | null;
  nameplateId?: string | null;
  petId?: string | null;
  profileAnimationId: string | null;
  profileCloseAnimationId?: string | null;
  equippedBadgeIds?: string[];
  ownedAccessoryIds?: string[];
  stars?: number;
  xp?: number;
  level?: number;
  lastMessageXpAt?: number;
  dailyRewards?: DailyRewardsState;
  advent2026Claims?: Record<string, AdventDayClaim>;
  equippedGuildTagServerId?: string | null;
  profileLinks?: ProfileLinkItem[];
  profileWidgets?: ProfileWidgetItem[];
  profileGallery?: ProfileGalleryItem[];
  profileLayoutMode?: ProfileLayoutMode;
  customProfileLayout?: CustomProfileLayout | null;
  favoriteGifs?: FavoriteGifItem[];
  privacy?: UserPrivacySettings;
  isPlatformAdmin?: boolean;
  verified?: boolean;
  verifiedAt?: number | null;
  staffRankId?: string | null;
  isBot?: boolean;
  botOwnerId?: string | null;
  cheatTokens?: number;
  cheatTokenUnlockedAt?: number | null;
  cheatTokenExpiresAt?: number | null;
  cheatTokenCheatedShards?: number;
  cheatTokenDailyDate?: string | null;
  cheatTokenDailyUsed?: number;
  cheatTokenLastClawbackAmount?: number;
  cheatTokenLastClawbackAt?: number | null;
  createdAt?: number;
  updatedAt?: number;
}

export interface DailyRewardsState {
  streak: number;
  lastClaimDayKey: string;
  lastClaimAt: number;
  totalClaims: number;
}

export interface AdventDayClaim {
  day: number;
  stars: number;
  claimedAt: number;
}

interface AuthRecord {
  userId: string;
  email: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  ipHash?: string;
  createdAt: number;
}

export const AVATAR_COLORS = [
  '#ffffff', // Crisp White
  '#d4d4d8', // Silver
  '#a3a3a3', // Ash Gray
  '#737373', // Graphite
  '#525252', // Charcoal
  '#404040', // Slate Dark
  '#262626', // Obsidian
];

export const DEFAULT_CROP: MediaCrop = { scale: 1, x: 0, y: 0 };
export const DEFAULT_STARTING_STARS = 1000;

const SESSION_USER_ID_KEY = 'talky_v3_current_user_id_v1';
const SESSION_USER_CACHE_KEY = 'talky_v3_current_user_cache_v1';
const SAVED_ACCOUNTS_KEY = 'talky_v3_saved_accounts_v1';

let memorySavedAccounts: UserProfile[] | null = null;
let memoryCurrentUser: UserProfile | null | undefined = undefined;

export function toSafeRtdbKey(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/%/g, '_25')
    .replace(/\./g, ',')
    .replace(/#/g, '_23')
    .replace(/\$/g, '_24')
    .replace(/\[/g, '_5B')
    .replace(/\]/g, '_5D')
    .replace(/\//g, '_2F');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const saltBytes = hexToBytes(saltHex);
  const saltBuffer = new Uint8Array(saltBytes.byteLength);
  saltBuffer.set(saltBytes);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function safeMediaUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  if (
    url.startsWith('https://') ||
    url.startsWith('http://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:image/')
  ) {
    return url;
  }
  return null;
}

export function safeAudioUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:audio/')
  ) {
    return trimmed;
  }
  return null;
}

function normalizeIdList(raw: unknown, maxCount?: number): string[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  const unique = Array.from(
    new Set(
      list.filter((id): id is string => typeof id === 'string' && id.trim().length > 0),
    ),
  );
  return typeof maxCount === 'number' ? unique.slice(0, maxCount) : unique;
}

export function normalizeAdventClaims(
  raw: unknown,
): Record<string, AdventDayClaim> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, AdventDayClaim> = {};
  for (const [key, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<AdventDayClaim>;
    const dayNum = Number(obj.day ?? key);
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 25) continue;
    const stars =
      typeof obj.stars === 'number' && Number.isFinite(obj.stars)
        ? Math.max(0, Math.floor(obj.stars))
        : 0;
    const claimedAt =
      typeof obj.claimedAt === 'number' && Number.isFinite(obj.claimedAt)
        ? obj.claimedAt
        : 0;
    out[String(dayNum)] = { day: dayNum, stars, claimedAt };
  }
  return out;
}

export function normalizeDailyRewards(raw: unknown): DailyRewardsState {
  if (!raw || typeof raw !== 'object') {
    return { streak: 0, lastClaimDayKey: '', lastClaimAt: 0, totalClaims: 0 };
  }
  const obj = raw as Partial<DailyRewardsState>;
  return {
    streak:
      typeof obj.streak === 'number' && Number.isFinite(obj.streak)
        ? Math.max(0, Math.floor(obj.streak))
        : 0,
    lastClaimDayKey:
      typeof obj.lastClaimDayKey === 'string' ? obj.lastClaimDayKey.trim().slice(0, 16) : '',
    lastClaimAt:
      typeof obj.lastClaimAt === 'number' && Number.isFinite(obj.lastClaimAt)
        ? Math.max(0, Math.floor(obj.lastClaimAt))
        : 0,
    totalClaims:
      typeof obj.totalClaims === 'number' && Number.isFinite(obj.totalClaims)
        ? Math.max(0, Math.floor(obj.totalClaims))
        : 0,
  };
}

function computeNormalizedLevelFromXp(xp: number): number {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let stepNeed = 100;
  while (remaining >= stepNeed && level < 500) {
    remaining -= stepNeed;
    level += 1;
    stepNeed = 100 + (level - 1) * 60 + Math.floor((level - 1) ** 1.45 * 20);
  }
  return level;
}

export function normalizeUserProfile(raw: Partial<UserProfile> & { id: string }): UserProfile {
  return {
    id: String(raw.id),
    email: raw.email !== undefined && raw.email !== null ? String(raw.email) : '',
    displayName:
      raw.displayName !== undefined && raw.displayName !== null
        ? String(raw.displayName)
        : raw.username !== undefined && raw.username !== null
          ? String(raw.username)
          : 'user',
    username:
      raw.username !== undefined && raw.username !== null ? String(raw.username) : 'user',
    pronouns: raw.pronouns !== undefined && raw.pronouns !== null ? String(raw.pronouns) : '',
    aboutMe: typeof raw.aboutMe === 'string' ? raw.aboutMe.slice(0, 280) : '',
    status: normalizeUserStatus(raw.status),
    customStatusText:
      typeof raw.customStatusText === 'string'
        ? raw.customStatusText.slice(0, 80)
        : '',
    customStatusEmoji:
      typeof raw.customStatusEmoji === 'string' && raw.customStatusEmoji.trim()
        ? raw.customStatusEmoji.trim().slice(0, 12)
        : null,
    avatarColor: raw.avatarColor || AVATAR_COLORS[0],
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarCrop: raw.avatarCrop
      ? {
          scale: Number(raw.avatarCrop.scale) || 1,
          x: Number(raw.avatarCrop.x) || 0,
          y: Number(raw.avatarCrop.y) || 0,
        }
      : { ...DEFAULT_CROP },
    bannerColor: raw.bannerColor || raw.avatarColor || AVATAR_COLORS[0],
    bannerUrl: safeMediaUrl(raw.bannerUrl),
    bannerCrop: raw.bannerCrop
      ? {
          scale: Number(raw.bannerCrop.scale) || 1,
          x: Number(raw.bannerCrop.x) || 0,
          y: Number(raw.bannerCrop.y) || 0,
        }
      : { ...DEFAULT_CROP },
    profileBgUrl: safeMediaUrl(raw.profileBgUrl),
    profileBgCrop: raw.profileBgCrop
      ? {
          scale: Number(raw.profileBgCrop.scale) || 1,
          x: Number(raw.profileBgCrop.x) || 0,
          y: Number(raw.profileBgCrop.y) || 0,
        }
      : { ...DEFAULT_CROP },
    profileBgOpacity:
      typeof raw.profileBgOpacity === 'number' && Number.isFinite(raw.profileBgOpacity)
        ? Math.max(0.15, Math.min(1, Number(raw.profileBgOpacity.toFixed(2))))
        : 1,
    profileMusicUrl: safeAudioUrl(raw.profileMusicUrl),
    profileMusicTitle:
      typeof raw.profileMusicTitle === 'string'
        ? raw.profileMusicTitle.slice(0, 80)
        : '',
    profileMusicArtist:
      typeof raw.profileMusicArtist === 'string'
        ? raw.profileMusicArtist.slice(0, 80)
        : '',
    profileMusicAutoplay: Boolean(raw.profileMusicAutoplay),
    profileMusicVolume:
      typeof raw.profileMusicVolume === 'number' && Number.isFinite(raw.profileMusicVolume)
        ? Math.max(0.05, Math.min(1, Number(raw.profileMusicVolume.toFixed(2))))
        : 0.6,
    profileTheme: normalizeUserProfileTheme(raw.profileTheme),
    nameStyle: normalizeUserNameStyle(raw.nameStyle),
    profileEffectId: raw.profileEffectId ?? null,
    avatarDecorationId: raw.avatarDecorationId ?? null,
    profileFrameId: raw.profileFrameId ?? null,
    nameplateId:
      typeof raw.nameplateId === 'string' && raw.nameplateId.trim()
        ? raw.nameplateId.trim()
        : null,
    petId:
      typeof raw.petId === 'string' && raw.petId.trim()
        ? raw.petId.trim()
        : null,
    profileAnimationId:
      typeof raw.profileAnimationId === 'string' && raw.profileAnimationId.trim()
        ? raw.profileAnimationId.trim()
        : null,
    profileCloseAnimationId:
      typeof raw.profileCloseAnimationId === 'string' &&
      raw.profileCloseAnimationId.trim()
        ? raw.profileCloseAnimationId.trim()
        : null,
    equippedBadgeIds: normalizeIdList(raw.equippedBadgeIds, 7),
    ownedAccessoryIds: normalizeIdList(raw.ownedAccessoryIds),
    stars:
      typeof raw.stars === 'number' && Number.isFinite(raw.stars)
        ? Math.max(0, Math.floor(raw.stars))
        : DEFAULT_STARTING_STARS,
    xp:
      typeof raw.xp === 'number' && Number.isFinite(raw.xp)
        ? Math.max(0, Math.floor(raw.xp))
        : 0,
    level: computeNormalizedLevelFromXp(
      typeof raw.xp === 'number' && Number.isFinite(raw.xp)
        ? Math.max(0, Math.floor(raw.xp))
        : 0,
    ),
    lastMessageXpAt:
      typeof raw.lastMessageXpAt === 'number' && Number.isFinite(raw.lastMessageXpAt)
        ? Math.max(0, Math.floor(raw.lastMessageXpAt))
        : 0,
    dailyRewards: normalizeDailyRewards(raw.dailyRewards),
    advent2026Claims: normalizeAdventClaims(raw.advent2026Claims),
    equippedGuildTagServerId:
      typeof raw.equippedGuildTagServerId === 'string' &&
      raw.equippedGuildTagServerId.trim()
        ? raw.equippedGuildTagServerId.trim()
        : null,
    profileLinks: normalizeProfileLinks(raw.profileLinks),
    profileWidgets: normalizeProfileWidgets(raw.profileWidgets),
    profileGallery: normalizeProfileGallery(raw.profileGallery),
    profileLayoutMode: normalizeProfileLayoutMode(raw.profileLayoutMode),
    customProfileLayout: normalizeCustomProfileLayout(raw.customProfileLayout),
    favoriteGifs: normalizeFavoriteGifs(raw.favoriteGifs),
    privacy: normalizePrivacySettings(raw.privacy),
    isPlatformAdmin: Boolean(raw.isPlatformAdmin),
    verified: Boolean(raw.verified),
    verifiedAt:
      typeof raw.verifiedAt === 'number' && Number.isFinite(raw.verifiedAt)
        ? raw.verifiedAt
        : null,
    staffRankId:
      typeof raw.staffRankId === 'string' && raw.staffRankId.trim()
        ? raw.staffRankId.trim()
        : null,
    isBot: Boolean(raw.isBot),
    botOwnerId:
      typeof raw.botOwnerId === 'string' && raw.botOwnerId.trim()
        ? raw.botOwnerId.trim()
        : null,
    cheatTokens:
      typeof raw.cheatTokens === 'number' && Number.isFinite(raw.cheatTokens)
        ? Math.max(0, Math.floor(raw.cheatTokens))
        : 0,
    cheatTokenUnlockedAt:
      typeof raw.cheatTokenUnlockedAt === 'number' &&
      Number.isFinite(raw.cheatTokenUnlockedAt)
        ? raw.cheatTokenUnlockedAt
        : null,
    cheatTokenExpiresAt:
      typeof raw.cheatTokenExpiresAt === 'number' &&
      Number.isFinite(raw.cheatTokenExpiresAt)
        ? raw.cheatTokenExpiresAt
        : null,
    cheatTokenCheatedShards:
      typeof raw.cheatTokenCheatedShards === 'number' &&
      Number.isFinite(raw.cheatTokenCheatedShards)
        ? Math.max(0, Math.floor(raw.cheatTokenCheatedShards))
        : 0,
    cheatTokenDailyDate:
      typeof raw.cheatTokenDailyDate === 'string' && raw.cheatTokenDailyDate.trim()
        ? raw.cheatTokenDailyDate.trim()
        : null,
    cheatTokenDailyUsed:
      typeof raw.cheatTokenDailyUsed === 'number' &&
      Number.isFinite(raw.cheatTokenDailyUsed)
        ? Math.max(0, Math.floor(raw.cheatTokenDailyUsed))
        : 0,
    cheatTokenLastClawbackAmount:
      typeof raw.cheatTokenLastClawbackAmount === 'number' &&
      Number.isFinite(raw.cheatTokenLastClawbackAmount)
        ? Math.max(0, Math.floor(raw.cheatTokenLastClawbackAmount))
        : 0,
    cheatTokenLastClawbackAt:
      typeof raw.cheatTokenLastClawbackAt === 'number' &&
      Number.isFinite(raw.cheatTokenLastClawbackAt)
        ? raw.cheatTokenLastClawbackAt
        : null,
    ...(typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
      ? { createdAt: raw.createdAt }
      : {}),
    ...(typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt)
      ? { updatedAt: raw.updatedAt }
      : {}),
  };
}

function readSavedAccountsFromStorage(): UserProfile[] {
  if (memorySavedAccounts !== null) {
    return memorySavedAccounts;
  }
  const list: UserProfile[] = [];
  const seen = new Set<string>();
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || typeof item !== 'object') continue;
          const obj = item as Partial<UserProfile>;
          if (!obj.id || seen.has(obj.id)) continue;
          seen.add(obj.id);
          list.push(normalizeUserProfile({ ...obj, id: obj.id }));
        }
      }
    }
  } catch {
    // Ignore storage read issues
  }
  memorySavedAccounts = list;
  return memorySavedAccounts;
}

function writeSavedAccountsToStorage(accounts: UserProfile[]): void {
  memorySavedAccounts = accounts;
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore local cache quota issues
  }
}

function upsertSavedAccount(user: UserProfile): void {
  const existing = readSavedAccountsFromStorage();
  const idx = existing.findIndex((acc) => acc.id === user.id);
  const next =
    idx >= 0
      ? existing.map((acc, i) => (i === idx ? user : acc))
      : [...existing, user];
  writeSavedAccountsToStorage(next);
}

function saveSessionCache(user: UserProfile): void {
  memoryCurrentUser = user;
  upsertSavedAccount(user);
  try {
    localStorage.setItem(SESSION_USER_ID_KEY, user.id);
    localStorage.setItem(SESSION_USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Ignore local cache quota issues since live RTDB is source of truth
  }
}

export function syncUserProfileLocalCache(user: UserProfile): void {
  saveSessionCache(user);
}

export function clearSessionCache(): void {
  memoryCurrentUser = null;
  try {
    localStorage.removeItem(SESSION_USER_ID_KEY);
    localStorage.removeItem(SESSION_USER_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSessionUserId(): string | null {
  if (memoryCurrentUser) return memoryCurrentUser.id;
  try {
    return localStorage.getItem(SESSION_USER_ID_KEY);
  } catch {
    return null;
  }
}

export function getCurrentUser(): UserProfile | null {
  if (memoryCurrentUser !== undefined) {
    return memoryCurrentUser;
  }
  try {
    const userId = localStorage.getItem(SESSION_USER_ID_KEY);
    if (!userId) {
      memoryCurrentUser = null;
      return null;
    }
    const raw = localStorage.getItem(SESSION_USER_CACHE_KEY);
    if (!raw) {
      memoryCurrentUser = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || parsed.id !== userId) {
      memoryCurrentUser = null;
      return null;
    }
    const normalized = normalizeUserProfile({ ...parsed, id: userId });
    memoryCurrentUser = normalized;
    upsertSavedAccount(normalized);
    return normalized;
  } catch {
    memoryCurrentUser = null;
    return null;
  }
}

export function getSavedAccounts(): UserProfile[] {
  const current = getCurrentUser();
  const list = readSavedAccountsFromStorage();
  if (current && !list.some((acc) => acc.id === current.id)) {
    const next = [...list, current];
    writeSavedAccountsToStorage(next);
    return next;
  }
  return list;
}

export function switchToSavedAccount(userId: string): UserProfile | null {
  const accounts = getSavedAccounts();
  const target = accounts.find((acc) => acc.id === userId) ?? null;
  if (!target) return null;
  memoryCurrentUser = target;
  try {
    localStorage.setItem(SESSION_USER_ID_KEY, target.id);
    localStorage.setItem(SESSION_USER_CACHE_KEY, JSON.stringify(target));
  } catch {
    // Ignore local cache quota issues
  }
  return target;
}

export function removeSavedAccount(userId: string): {
  nextActiveUser: UserProfile | null;
  accounts: UserProfile[];
} {
  const current = getCurrentUser();
  const accounts = getSavedAccounts().filter((acc) => acc.id !== userId);
  writeSavedAccountsToStorage(accounts);

  if (current?.id === userId) {
    const fallback = accounts[0] ?? null;
    if (fallback) {
      saveSessionCache(fallback);
      return { nextActiveUser: fallback, accounts };
    }
    clearSessionCache();
    return { nextActiveUser: null, accounts };
  }

  return { nextActiveUser: current, accounts };
}

export async function fetchUserById(userId: string): Promise<UserProfile | null> {
  const snap = await dbGet(dbRef(`users/${userId}`));
  if (!snap.exists()) {
    return null;
  }
  const normalized = normalizeUserProfile({
    ...(snap.val() as Partial<UserProfile>),
    id: userId,
  });
  saveSessionCache(normalized);
  return normalized;
}

export function subscribeToUser(
  userId: string,
  onChange: (user: UserProfile | null) => void,
): () => void {
  const userRef = dbRef(`users/${userId}`);
  return dbOnValue(userRef, (snap) => {
    if (!snap.exists()) {
      onChange(null);
      return;
    }
    const normalized = normalizeUserProfile({
      ...(snap.val() as Partial<UserProfile>),
      id: userId,
    });
    saveSessionCache(normalized);
    onChange(normalized);
  });
}

export const BETA_MAX_ACCOUNTS = 50;
export const MAX_ACCOUNTS_PER_IP = 2;

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

function normalizeHandle(raw: unknown): string {
  return String(raw ?? '').trim().replace(/^@+/, '').toLowerCase();
}

async function sha256HexPrefix(input: string, len = 32): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle?.digest) return null;
  try {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest)).slice(0, len);
  } catch {
    return null;
  }
}

export async function fetchClientIpHash(): Promise<string | null> {
  try {
    const res = await fetch('/api/client-ip', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { ipHash?: unknown };
      if (typeof data.ipHash === 'string' && data.ipHash.trim()) {
        return data.ipHash.trim();
      }
    }
  } catch {
    // Fall through to public IP lookup fallback
  }

  try {
    const res = await fetch('https://api64.ipify.org?format=json', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { ip?: unknown };
      if (typeof data.ip === 'string' && data.ip.trim()) {
        return await sha256HexPrefix(`talky-v3-ip-limit-salt-v1:${data.ip.trim()}`, 32);
      }
    }
  } catch {
    // Ignore IP lookup errors
  }

  return null;
}

function countAccountsForIpHash(
  ipHash: string,
  usersMap: Record<string, Partial<UserProfile> | undefined>,
  authMap: Record<string, Partial<AuthRecord> | undefined>,
  ipVal: unknown,
): number {
  const linkedIds = new Set<string>();
  if (ipVal && typeof ipVal === 'object') {
    for (const [uid, flag] of Object.entries(ipVal as Record<string, unknown>)) {
      if (flag && usersMap[uid] && !usersMap[uid]?.isBot) {
        linkedIds.add(uid);
      }
    }
  }
  for (const [uid, userEntry] of Object.entries(usersMap)) {
    if (!userEntry || userEntry.isBot) continue;
    if (authMap[uid]?.ipHash === ipHash) {
      linkedIds.add(uid);
    }
  }
  return linkedIds.size;
}

export async function getIpAccountStatus(): Promise<{
  ipHash: string | null;
  count: number;
  limit: number;
  limited: boolean;
}> {
  const ipHash = await fetchClientIpHash();
  if (!ipHash) {
    return { ipHash: null, count: 0, limit: MAX_ACCOUNTS_PER_IP, limited: false };
  }

  try {
    const ipSnap = await dbGet(dbRef(`index/byIp/${ipHash}`));
    if (!ipSnap.exists()) {
      return { ipHash, count: 0, limit: MAX_ACCOUNTS_PER_IP, limited: false };
    }
    const ipVal = ipSnap.val() as Record<string, unknown>;
    const candidateIds = Object.entries(ipVal || {})
      .filter(([, flag]) => Boolean(flag))
      .map(([uid]) => uid);

    let count = 0;
    if (candidateIds.length > 0) {
      const checks = await Promise.all(
        candidateIds.slice(0, 10).map((uid) =>
          dbGet(dbRef(`users/${uid}/isBot`))
            .then((s) => (s.exists() && s.val() === true ? 0 : 1))
            .catch(() => 1),
        ),
      );
      for (const n of checks) count += n;
    }

    return {
      ipHash,
      count,
      limit: MAX_ACCOUNTS_PER_IP,
      limited: count >= MAX_ACCOUNTS_PER_IP,
    };
  } catch {
    return { ipHash, count: 0, limit: MAX_ACCOUNTS_PER_IP, limited: false };
  }
}

export function countHumanAccountsFromVal(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  return Object.values(val as Record<string, Partial<UserProfile> | undefined>).filter(
    (entry) => entry && !entry.isBot,
  ).length;
}

function countHumanAccountsFromUsernameIndex(val: unknown): number {
  if (!val || typeof val !== 'object') return 0;
  let total = 0;
  for (const entry of Object.values(val as Record<string, unknown>)) {
    if (!entry) continue;
    if (typeof entry === 'string') {
      if (!entry.startsWith('bot_')) total += 1;
    } else if (typeof entry === 'object') {
      const rec = entry as { isBot?: boolean; userId?: string };
      if (!rec.isBot && !(typeof rec.userId === 'string' && rec.userId.startsWith('bot_'))) {
        total += 1;
      }
    }
  }
  return total;
}

export async function getBetaAccountCount(): Promise<number> {
  const snap = await dbGet(dbRef('index/byUsername'));
  if (!snap.exists()) return 0;
  return countHumanAccountsFromUsernameIndex(snap.val());
}

export function subscribeToBetaAccountCount(
  onChange: (count: number) => void,
): () => void {
  return dbOnValue(dbRef('index/byUsername'), (snap) => {
    if (!snap.exists()) {
      onChange(0);
      return;
    }
    onChange(countHumanAccountsFromUsernameIndex(snap.val()));
  });
}

export async function createAccount(params: {
  email: string;
  displayName: string;
  username: string;
  password: string;
}): Promise<{ user: UserProfile | null; betaFull?: boolean; ipLimited?: boolean; error?: string }> {
  const cleanEmail = normalizeEmail(params.email);
  const cleanUsername = params.username.trim().replace(/^@+/, '');
  const cleanHandleLower = normalizeHandle(cleanUsername);
  const cleanDisplay = params.displayName.trim() || cleanUsername;

  if (!cleanEmail) {
    return { user: null, error: 'Email is required.' };
  }
  if (!BASIC_EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 160) {
    return { user: null, error: 'Please enter a valid email address.' };
  }
  if (!cleanUsername) {
    return { user: null, error: 'Handle / username is required.' };
  }
  if (/\s/.test(cleanUsername)) {
    return { user: null, error: 'Handle / username cannot contain spaces.' };
  }
  if (!params.password || params.password.length < 4) {
    return { user: null, error: 'Password must be at least 4 characters.' };
  }

  const emailKey = toSafeRtdbKey(cleanEmail);
  const usernameKey = toSafeRtdbKey(cleanHandleLower);

  try {
    const ipHash = await fetchClientIpHash();

    const [usersSnap, authSnap, emailSnap, usernameSnap, serversSnap, ipSnap] = await Promise.all([
      dbGet(dbRef('users')),
      dbGet(dbRef('auth')),
      dbGet(dbRef(`index/byEmail/${emailKey}`)),
      dbGet(dbRef(`index/byUsername/${usernameKey}`)),
      dbGet(dbRef('servers')),
      ipHash ? dbGet(dbRef(`index/byIp/${ipHash}`)) : Promise.resolve(null),
    ]);

    const usersMap = usersSnap.exists()
      ? (usersSnap.val() as Record<string, Partial<UserProfile> | undefined>)
      : {};
    const authMap = authSnap.exists()
      ? (authSnap.val() as Record<string, Partial<AuthRecord> | undefined>)
      : {};

    const currentAccounts = countHumanAccountsFromVal(usersMap);

    if (currentAccounts >= BETA_MAX_ACCOUNTS) {
      return {
        user: null,
        betaFull: true,
        error: `Beta registration is full (${BETA_MAX_ACCOUNTS} / ${BETA_MAX_ACCOUNTS} accounts). No new signups are allowed right now.`,
      };
    }

    if (ipHash) {
      const ipCount = countAccountsForIpHash(
        ipHash,
        usersMap,
        authMap,
        ipSnap && ipSnap.exists() ? ipSnap.val() : null,
      );
      if (ipCount >= MAX_ACCOUNTS_PER_IP) {
        return {
          user: null,
          ipLimited: true,
          error: `Account limit reached: you cannot create more than ${MAX_ACCOUNTS_PER_IP} accounts from the same IP address.`,
        };
      }
    }

    const emailTakenInUsers = Object.values(usersMap).some(
      (u) => u && normalizeEmail(u.email) === cleanEmail,
    );
    const emailTakenInAuth = Object.values(authMap).some(
      (a) => a && normalizeEmail(a.email) === cleanEmail,
    );
    if (emailSnap.exists() || emailTakenInUsers || emailTakenInAuth) {
      return { user: null, error: 'An account with this email already exists.' };
    }

    const handleTakenInUsers = Object.values(usersMap).some(
      (u) => u && normalizeHandle(u.username) === cleanHandleLower,
    );
    const handleTakenInAuth = Object.values(authMap).some(
      (a) => a && normalizeHandle(a.username) === cleanHandleLower,
    );
    if (usernameSnap.exists() || handleTakenInUsers || handleTakenInAuth) {
      return { user: null, error: 'That handle / username is already taken.' };
    }

    const now = Date.now();
    const userId = `usr_${now}_${Math.random().toString(36).slice(2, 8)}`;
    const randomColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const saltHex = generateSaltHex();
    const hashHex = await hashPassword(params.password, saltHex);

    const newUser: UserProfile = {
      id: userId,
      email: cleanEmail,
      displayName: cleanDisplay,
      username: cleanUsername,
      pronouns: '',
      aboutMe: '',
      status: 'online',
      customStatusText: '',
      customStatusEmoji: null,
      avatarColor: randomColor,
      avatarUrl: null,
      avatarCrop: { ...DEFAULT_CROP },
      bannerColor: randomColor,
      bannerUrl: null,
      bannerCrop: { ...DEFAULT_CROP },
      profileBgUrl: null,
      profileBgCrop: { ...DEFAULT_CROP },
      profileBgOpacity: 1,
      profileMusicUrl: null,
      profileMusicTitle: '',
      profileMusicArtist: '',
      profileMusicAutoplay: false,
      profileMusicVolume: 0.6,
      profileTheme: null,
      nameStyle: null,
      profileEffectId: null,
      avatarDecorationId: null,
      profileFrameId: null,
      nameplateId: null,
      petId: null,
      profileAnimationId: null,
      profileCloseAnimationId: null,
      ownedAccessoryIds: [],
      stars: DEFAULT_STARTING_STARS,
      xp: 0,
      level: 1,
      lastMessageXpAt: 0,
      dailyRewards: { streak: 0, lastClaimDayKey: '', lastClaimAt: 0, totalClaims: 0 },
      profileLayoutMode: 'new',
      customProfileLayout: null,
      privacy: { ...DEFAULT_PRIVACY_SETTINGS },
      cheatTokens: 0,
      cheatTokenUnlockedAt: null,
      cheatTokenExpiresAt: null,
      cheatTokenCheatedShards: 0,
      cheatTokenDailyDate: null,
      cheatTokenDailyUsed: 0,
      cheatTokenLastClawbackAmount: 0,
      cheatTokenLastClawbackAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const authRecord: AuthRecord = {
      userId,
      email: cleanEmail,
      username: cleanUsername,
      passwordSalt: saltHex,
      passwordHash: hashHex,
      ...(ipHash ? { ipHash } : {}),
      createdAt: now,
    };

    const updates: Record<string, unknown> = {
      [`users/${userId}`]: newUser,
      [`auth/${userId}`]: authRecord,
      [`index/byEmail/${emailKey}`]: userId,
      [`index/byUsername/${usernameKey}`]: userId,
      ...(ipHash ? { [`index/byIp/${ipHash}/${userId}`]: now } : {}),
    };

    if (serversSnap.exists()) {
      const rawServers = serversSnap.val() as Record<
        string,
        { id?: string; name?: string; ownerId?: string | null; roles?: unknown } | undefined
      >;
      for (const [srvId, srv] of Object.entries(rawServers)) {
        if (!srv || typeof srv.name !== 'string') continue;
        if (srvId === 'talky_hq' && !srv.ownerId) continue;
        const isHq = srv.name.trim().toLowerCase() === 'talky hq';
        if (!isHq) continue;

        updates[`servers/${srvId}/members/${userId}`] = {
          userId,
          joinedAt: now,
        };

        const rawRoles = srv.roles;
        const roleEntries = Array.isArray(rawRoles)
          ? rawRoles
          : rawRoles && typeof rawRoles === 'object'
            ? Object.values(rawRoles as Record<string, unknown>)
            : [];
        const autoIds: string[] = [];
        for (const entry of roleEntries) {
          if (!entry || typeof entry !== 'object') continue;
          const r = entry as { id?: string; autoAssignOnJoin?: boolean };
          if (r.id && r.autoAssignOnJoin) autoIds.push(r.id);
        }
        if (autoIds.length > 0) {
          updates[`servers/${srvId}/memberRoles/${userId}`] = Array.from(new Set(autoIds));
          updates[`servers/${srvId}/autoAssignedUsers/${userId}`] = true;
        }
      }
    }

    await dbUpdate(dbRef(), updates);
    saveSessionCache(newUser);
    return { user: newUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not create account.';
    return { user: null, error: msg };
  }
}

export async function loginAccount(
  identity: string,
  password: string,
): Promise<{
  user: UserProfile | null;
  noAccountsExist?: boolean;
  error?: string;
}> {
  const clean = identity.trim().toLowerCase().replace(/^@+/, '');
  if (!clean || !password) {
    return { user: null, error: 'Email/username and password are required.' };
  }

  try {
    const key = toSafeRtdbKey(clean);
    let userId: string | null = null;

    if (clean.includes('@')) {
      const emailSnap = await dbGet(dbRef(`index/byEmail/${key}`));
      if (emailSnap.exists()) {
        userId = String(emailSnap.val());
      }
    } else {
      const usernameSnap = await dbGet(dbRef(`index/byUsername/${key}`));
      if (usernameSnap.exists()) {
        userId = String(usernameSnap.val());
      } else {
        const emailSnap = await dbGet(dbRef(`index/byEmail/${key}`));
        if (emailSnap.exists()) {
          userId = String(emailSnap.val());
        }
      }
    }

    if (!userId) {
      const anyUsersSnap = await dbGet(dbRef('index/byUsername'));
      if (!anyUsersSnap.exists()) {
        return {
          user: null,
          noAccountsExist: true,
          error: 'No account found. Create one first.',
        };
      }
      return { user: null, error: 'Login or password is invalid.' };
    }

    const authSnap = await dbGet(dbRef(`auth/${userId}`));
    if (!authSnap.exists()) {
      return { user: null, error: 'Login or password is invalid.' };
    }

    const authData = authSnap.val() as AuthRecord;
    const candidateHash = await hashPassword(password, authData.passwordSalt);
    if (!constantTimeEqualHex(candidateHash, authData.passwordHash)) {
      return { user: null, error: 'Login or password is invalid.' };
    }

    const user = await fetchUserById(userId);
    if (!user) {
      return { user: null, error: 'Account profile could not be loaded.' };
    }

    saveSessionCache(user);
    return { user };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
    return { user: null, error: msg };
  }
}

export async function updateUserProfile(
  previousUser: UserProfile,
  updated: UserProfile,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  try {
    const prevUsername = String(previousUser.username ?? '').trim() || 'user';
    const cleanUsername =
      String(updated.username ?? '').trim().replace(/^@+/, '') || prevUsername;
    const cleanDisplayName =
      String(updated.displayName ?? '').trim() || cleanUsername;
    const oldKey = toSafeRtdbKey(prevUsername);
    const newKey = toSafeRtdbKey(cleanUsername);

    const updates: Record<string, unknown> = {};

    if (newKey !== oldKey) {
      if (/\s/.test(cleanUsername)) {
        return { ok: false, error: 'Handle / username cannot contain spaces.' };
      }
      const existingSnap = await dbGet(dbRef(`index/byUsername/${newKey}`));
      const indexedVal = existingSnap.exists() ? existingSnap.val() : null;
      const indexedOwnerId =
        indexedVal && typeof indexedVal === 'object'
          ? String((indexedVal as { userId?: string }).userId ?? '')
          : indexedVal !== null
            ? String(indexedVal)
            : '';
      if (existingSnap.exists() && indexedOwnerId !== updated.id) {
        return { ok: false, error: 'That handle / username is already taken.' };
      }
      updates[`index/byUsername/${oldKey}`] = null;
      updates[`index/byUsername/${newKey}`] = updated.id;
      updates[`auth/${updated.id}/username`] = cleanUsername;
    }

    const cleanBadges = Array.from(
      new Set(
        (updated.equippedBadgeIds ?? []).filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0,
        ),
      ),
    ).slice(0, 7);

    const cleanStatus = normalizeUserStatus(updated.status ?? previousUser.status);
    const cleanCustomStatusText = (updated.customStatusText ?? '').trim().slice(0, 80);
    const cleanCustomStatusEmoji =
      typeof updated.customStatusEmoji === 'string' && updated.customStatusEmoji.trim()
        ? updated.customStatusEmoji.trim().slice(0, 12)
        : null;

    const now = Date.now();
    const finalUser: UserProfile = {
      ...updated,
      username: cleanUsername,
      displayName: cleanDisplayName,
      aboutMe: (updated.aboutMe ?? '').slice(0, 280),
      status: cleanStatus,
      customStatusText: cleanCustomStatusText,
      customStatusEmoji: cleanCustomStatusEmoji,
      profileBgOpacity:
        typeof updated.profileBgOpacity === 'number' && Number.isFinite(updated.profileBgOpacity)
          ? Math.max(0.15, Math.min(1, Number(updated.profileBgOpacity.toFixed(2))))
          : 1,
      profileMusicUrl: safeAudioUrl(updated.profileMusicUrl),
      profileMusicTitle: (updated.profileMusicTitle ?? '').trim().slice(0, 80),
      profileMusicArtist: (updated.profileMusicArtist ?? '').trim().slice(0, 80),
      profileMusicAutoplay: Boolean(updated.profileMusicAutoplay),
      profileMusicVolume:
        typeof updated.profileMusicVolume === 'number' &&
        Number.isFinite(updated.profileMusicVolume)
          ? Math.max(0.05, Math.min(1, Number(updated.profileMusicVolume.toFixed(2))))
          : 0.6,
      profileTheme: updated.profileTheme ?? null,
      nameStyle: updated.nameStyle ?? null,
      profileCloseAnimationId: updated.profileCloseAnimationId ?? null,
      equippedBadgeIds: cleanBadges,
      ownedAccessoryIds: normalizeIdList(
        updated.ownedAccessoryIds ?? previousUser.ownedAccessoryIds,
      ),
      stars:
        typeof updated.stars === 'number' && Number.isFinite(updated.stars)
          ? Math.max(0, Math.floor(updated.stars))
          : typeof previousUser.stars === 'number' && Number.isFinite(previousUser.stars)
            ? Math.max(0, Math.floor(previousUser.stars))
            : DEFAULT_STARTING_STARS,
      xp:
        typeof previousUser.xp === 'number' && Number.isFinite(previousUser.xp)
          ? Math.max(0, Math.floor(previousUser.xp))
          : typeof updated.xp === 'number' && Number.isFinite(updated.xp)
            ? Math.max(0, Math.floor(updated.xp))
            : 0,
      level: computeNormalizedLevelFromXp(
        typeof previousUser.xp === 'number' && Number.isFinite(previousUser.xp)
          ? Math.max(0, Math.floor(previousUser.xp))
          : typeof updated.xp === 'number' && Number.isFinite(updated.xp)
            ? Math.max(0, Math.floor(updated.xp))
            : 0,
      ),
      lastMessageXpAt:
        typeof previousUser.lastMessageXpAt === 'number' &&
        Number.isFinite(previousUser.lastMessageXpAt)
          ? Math.max(0, Math.floor(previousUser.lastMessageXpAt))
          : 0,
      dailyRewards: normalizeDailyRewards(previousUser.dailyRewards ?? updated.dailyRewards),
      advent2026Claims: normalizeAdventClaims(
        updated.advent2026Claims ?? previousUser.advent2026Claims,
      ),
      equippedGuildTagServerId:
        typeof updated.equippedGuildTagServerId === 'string' &&
        updated.equippedGuildTagServerId.trim()
          ? updated.equippedGuildTagServerId.trim()
          : null,
      profileLinks: normalizeProfileLinks(updated.profileLinks),
      profileWidgets: normalizeProfileWidgets(updated.profileWidgets),
      profileGallery: normalizeProfileGallery(
        updated.profileGallery ?? previousUser.profileGallery,
      ),
      profileLayoutMode: normalizeProfileLayoutMode(
        updated.profileLayoutMode ?? previousUser.profileLayoutMode,
      ),
      customProfileLayout: normalizeCustomProfileLayout(
        updated.customProfileLayout !== undefined
          ? updated.customProfileLayout
          : previousUser.customProfileLayout,
      ),
      favoriteGifs: normalizeFavoriteGifs(
        updated.favoriteGifs !== undefined
          ? updated.favoriteGifs
          : previousUser.favoriteGifs,
      ),
      privacy: normalizePrivacySettings(updated.privacy ?? previousUser.privacy),
      isPlatformAdmin: Boolean(previousUser.isPlatformAdmin),
      verified: Boolean(previousUser.verified),
      verifiedAt: previousUser.verifiedAt ?? null,
      staffRankId: previousUser.staffRankId ?? null,
      cheatTokens:
        typeof previousUser.cheatTokens === 'number' &&
        Number.isFinite(previousUser.cheatTokens)
          ? Math.max(0, Math.floor(previousUser.cheatTokens))
          : 0,
      cheatTokenUnlockedAt: previousUser.cheatTokenUnlockedAt ?? null,
      cheatTokenExpiresAt: previousUser.cheatTokenExpiresAt ?? null,
      cheatTokenCheatedShards:
        typeof previousUser.cheatTokenCheatedShards === 'number' &&
        Number.isFinite(previousUser.cheatTokenCheatedShards)
          ? Math.max(0, Math.floor(previousUser.cheatTokenCheatedShards))
          : 0,
      cheatTokenDailyDate: previousUser.cheatTokenDailyDate ?? null,
      cheatTokenDailyUsed:
        typeof previousUser.cheatTokenDailyUsed === 'number' &&
        Number.isFinite(previousUser.cheatTokenDailyUsed)
          ? Math.max(0, Math.floor(previousUser.cheatTokenDailyUsed))
          : 0,
      cheatTokenLastClawbackAmount:
        typeof previousUser.cheatTokenLastClawbackAmount === 'number' &&
        Number.isFinite(previousUser.cheatTokenLastClawbackAmount)
          ? Math.max(0, Math.floor(previousUser.cheatTokenLastClawbackAmount))
          : 0,
      cheatTokenLastClawbackAt: previousUser.cheatTokenLastClawbackAt ?? null,
      updatedAt: now,
    };
    if (typeof finalUser.createdAt !== 'number' || !Number.isFinite(finalUser.createdAt)) {
      delete finalUser.createdAt;
    }

    updates[`users/${updated.id}`] = finalUser;
    updates[`presence/${updated.id}/online`] = cleanStatus !== 'invisible';
    updates[`presence/${updated.id}/status`] = cleanStatus;
    updates[`presence/${updated.id}/customStatusText`] = cleanCustomStatusText || null;
    updates[`presence/${updated.id}/customStatusEmoji`] = cleanCustomStatusEmoji;
    updates[`presence/${updated.id}/lastSeen`] = dbServerTimestamp();

    await dbUpdate(dbRef(), updates);
    saveSessionCache(finalUser);

    if (previousUser.avatarUrl && previousUser.avatarUrl !== finalUser.avatarUrl) {
      removeMediaFromRegistryAndCloudinary(previousUser.avatarUrl).catch(() => {});
    }
    if (previousUser.bannerUrl && previousUser.bannerUrl !== finalUser.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(previousUser.bannerUrl).catch(() => {});
    }
    if (
      previousUser.profileBgUrl &&
      previousUser.profileBgUrl !== finalUser.profileBgUrl
    ) {
      removeMediaFromRegistryAndCloudinary(previousUser.profileBgUrl).catch(() => {});
    }
    if (
      previousUser.profileMusicUrl &&
      previousUser.profileMusicUrl !== finalUser.profileMusicUrl &&
      previousUser.profileMusicUrl.includes('res.cloudinary.com')
    ) {
      removeMediaFromRegistryAndCloudinary(previousUser.profileMusicUrl).catch(() => {});
    }

    const nextGalleryUrls = new Set(
      (finalUser.profileGallery ?? []).map((item) => item.url),
    );
    for (const prevItem of previousUser.profileGallery ?? []) {
      if (
        prevItem?.url &&
        !nextGalleryUrls.has(prevItem.url) &&
        prevItem.url.includes('res.cloudinary.com')
      ) {
        removeMediaFromRegistryAndCloudinary(prevItem.url).catch(() => {});
      }
    }

    return { ok: true, user: finalUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save changes.';
    return { ok: false, error: msg };
  }
}

export async function removeUserMedia(
  user: UserProfile,
  field: 'avatar' | 'banner' | 'profile-bg',
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const urlField =
    field === 'avatar'
      ? 'avatarUrl'
      : field === 'banner'
        ? 'bannerUrl'
        : 'profileBgUrl';
  const cropField =
    field === 'avatar'
      ? 'avatarCrop'
      : field === 'banner'
        ? 'bannerCrop'
        : 'profileBgCrop';
  const previousUrl = user[urlField];
  const now = Date.now();

  const finalUser: UserProfile = {
    ...user,
    [urlField]: null,
    [cropField]: { ...DEFAULT_CROP },
    updatedAt: now,
  };

  try {
    await dbUpdate(dbRef(`users/${user.id}`), {
      [urlField]: null,
      [cropField]: { ...DEFAULT_CROP },
      updatedAt: now,
    });
    saveSessionCache(finalUser);

    if (previousUrl) {
      await removeMediaFromRegistryAndCloudinary(previousUrl);
    }

    return { ok: true, user: finalUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not remove media.';
    return { ok: false, error: msg };
  }
}

export interface AdminUserFullRecord {
  user: UserProfile;
  auth: {
    userId: string;
    email: string;
    username: string;
    passwordHash: string;
    passwordSalt: string;
    createdAt?: number;
  } | null;
}

export async function fetchAllAdminUserRecords(
  actingUser: UserProfile | null | undefined,
): Promise<{ ok: boolean; records?: AdminUserFullRecord[]; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Unauthorized: admin access required.' };
  }

  try {
    const [usersSnap, authSnap] = await Promise.all([
      dbGet(dbRef('users')),
      dbGet(dbRef('auth')),
    ]);

    const usersMap = usersSnap.exists()
      ? (usersSnap.val() as Record<string, Partial<UserProfile>>)
      : {};
    const authMap = authSnap.exists()
      ? (authSnap.val() as Record<string, Partial<AuthRecord>>)
      : {};

    const allIds = Array.from(
      new Set([...Object.keys(usersMap), ...Object.keys(authMap)]),
    );

    const records: AdminUserFullRecord[] = allIds.map((uid) => {
      const rawUser = usersMap[uid] || {};
      const rawAuth = authMap[uid] || null;
      const profile = normalizeUserProfile({
        ...rawUser,
        id: uid,
        email:
          rawUser.email != null
            ? String(rawUser.email)
            : rawAuth?.email != null
              ? String(rawAuth.email)
              : '',
        username:
          rawUser.username != null
            ? String(rawUser.username)
            : rawAuth?.username != null
              ? String(rawAuth.username)
              : 'user',
      });

      return {
        user: profile,
        auth: rawAuth
          ? {
              userId: rawAuth.userId || uid,
              email: rawAuth.email != null ? String(rawAuth.email) : profile.email,
              username: rawAuth.username != null ? String(rawAuth.username) : profile.username,
              passwordHash: rawAuth.passwordHash || '',
              passwordSalt: rawAuth.passwordSalt || '',
              createdAt: rawAuth.createdAt,
            }
          : null,
      };
    });

    records.sort((a, b) => (b.user.createdAt || 0) - (a.user.createdAt || 0));
    return { ok: true, records };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not load user records.';
    return { ok: false, error: msg };
  }
}

export async function adminUpdateUserPassword(
  actingUser: UserProfile | null | undefined,
  targetUser: Pick<UserProfile, 'id' | 'email' | 'username' | 'displayName' | 'createdAt'>,
  newPassword: string,
): Promise<{
  ok: boolean;
  passwordHash?: string;
  passwordSalt?: string;
  error?: string;
}> {
  if (!isSuperAdmin(actingUser)) {
    return {
      ok: false,
      error: 'Unauthorized: only developer@gmail.com can update account passwords.',
    };
  }
  if (!targetUser?.id) {
    return { ok: false, error: 'Invalid target user.' };
  }
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters.' };
  }

  try {
    const existingAuthSnap = await dbGet(dbRef(`auth/${targetUser.id}`));
    const existingAuth = existingAuthSnap.exists()
      ? (existingAuthSnap.val() as Partial<AuthRecord>)
      : null;

    const cleanEmail = String(targetUser.email ?? existingAuth?.email ?? '').trim().toLowerCase();
    const cleanUsername = String(targetUser.username ?? existingAuth?.username ?? 'user')
      .trim()
      .replace(/^@+/, '');

    const passwordSalt = generateSaltHex();
    const passwordHash = await hashPassword(newPassword, passwordSalt);
    const createdAt =
      Number(existingAuth?.createdAt) || Number(targetUser.createdAt) || Date.now();

    const authRecord: AuthRecord = {
      userId: targetUser.id,
      email: cleanEmail,
      username: cleanUsername,
      passwordSalt,
      passwordHash,
      createdAt,
    };

    const updates: Record<string, unknown> = {
      [`auth/${targetUser.id}`]: authRecord,
    };
    if (cleanEmail) {
      updates[`index/byEmail/${toSafeRtdbKey(cleanEmail)}`] = targetUser.id;
    }
    if (cleanUsername) {
      updates[`index/byUsername/${toSafeRtdbKey(cleanUsername)}`] = targetUser.id;
    }

    await dbUpdate(dbRef(), updates);

    if (actingUser) {
      await recordAdminLog({
        category: 'admin',
        action: `Updated password for @${cleanUsername}`,
        actor: actingUser,
        targetId: targetUser.id,
        targetName: `${targetUser.displayName || cleanUsername} (@${cleanUsername})`,
        details: cleanEmail || null,
      });
    }

    return { ok: true, passwordHash, passwordSalt };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update user password.';
    return { ok: false, error: msg };
  }
}

export async function updateEquippedBadges(
  user: UserProfile,
  nextBadgeIds: string[],
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const cleanIds = Array.from(
    new Set(nextBadgeIds.filter((id) => typeof id === 'string' && id.trim().length > 0)),
  ).slice(0, 7);
  const now = Date.now();
  const nextUser: UserProfile = {
    ...user,
    equippedBadgeIds: cleanIds,
    updatedAt: now,
  };

  try {
    await dbUpdate(dbRef(`users/${user.id}`), {
      equippedBadgeIds: cleanIds.length > 0 ? cleanIds : null,
      updatedAt: now,
    });
    saveSessionCache(nextUser);
    return { ok: true, user: nextUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update equipped badges.';
    return { ok: false, error: msg };
  }
}

export async function updateUserStatus(
  user: UserProfile,
  status: UserStatus,
  customStatusText?: string,
  customStatusEmoji?: string | null,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const cleanStatus = normalizeUserStatus(status);
  const cleanText =
    customStatusText !== undefined
      ? customStatusText.trim().slice(0, 80)
      : (user.customStatusText ?? '').trim().slice(0, 80);
  const cleanEmoji =
    customStatusEmoji !== undefined
      ? typeof customStatusEmoji === 'string' && customStatusEmoji.trim()
        ? customStatusEmoji.trim().slice(0, 12)
        : null
      : user.customStatusEmoji ?? null;
  const now = Date.now();

  const nextUser: UserProfile = {
    ...user,
    status: cleanStatus,
    customStatusText: cleanText,
    customStatusEmoji: cleanEmoji,
    updatedAt: now,
  };

  try {
    await dbUpdate(dbRef(), {
      [`users/${user.id}/status`]: cleanStatus,
      [`users/${user.id}/customStatusText`]: cleanText,
      [`users/${user.id}/customStatusEmoji`]: cleanEmoji,
      [`users/${user.id}/updatedAt`]: now,
      [`presence/${user.id}/online`]: cleanStatus !== 'invisible',
      [`presence/${user.id}/status`]: cleanStatus,
      [`presence/${user.id}/customStatusText`]: cleanText || null,
      [`presence/${user.id}/customStatusEmoji`]: cleanEmoji,
      [`presence/${user.id}/lastSeen`]: dbServerTimestamp(),
    });
    saveSessionCache(nextUser);
    return { ok: true, user: nextUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update status.';
    return { ok: false, error: msg };
  }
}

export async function changeUserEmail(
  user: UserProfile,
  params: { newEmail: string; currentPassword: string },
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const cleanNewEmail = normalizeEmail(params.newEmail);
  const cleanOldEmail = normalizeEmail(user.email);
  const currentPassword = params.currentPassword;

  if (!cleanNewEmail || !BASIC_EMAIL_REGEX.test(cleanNewEmail) || cleanNewEmail.length > 160) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (cleanNewEmail === cleanOldEmail) {
    return { ok: false, error: 'That is already your current email address.' };
  }
  if (!currentPassword) {
    return { ok: false, error: 'Current password is required to change your email.' };
  }

  try {
    const newEmailKey = toSafeRtdbKey(cleanNewEmail);
    const oldEmailKey = cleanOldEmail ? toSafeRtdbKey(cleanOldEmail) : '';

    const [authSnap, existingEmailSnap] = await Promise.all([
      dbGet(dbRef(`auth/${user.id}`)),
      dbGet(dbRef(`index/byEmail/${newEmailKey}`)),
    ]);

    if (!authSnap.exists()) {
      return { ok: false, error: 'Account credentials record not found.' };
    }

    const authData = authSnap.val() as AuthRecord;
    const candidateHash = await hashPassword(currentPassword, authData.passwordSalt);
    if (!constantTimeEqualHex(candidateHash, authData.passwordHash)) {
      return { ok: false, error: 'Current password is incorrect.' };
    }

    if (existingEmailSnap.exists() && String(existingEmailSnap.val()) !== user.id) {
      return { ok: false, error: 'An account with this email already exists.' };
    }

    const now = Date.now();
    const updates: Record<string, unknown> = {
      [`users/${user.id}/email`]: cleanNewEmail,
      [`users/${user.id}/updatedAt`]: now,
      [`auth/${user.id}/email`]: cleanNewEmail,
      [`index/byEmail/${newEmailKey}`]: user.id,
    };
    if (oldEmailKey && oldEmailKey !== newEmailKey) {
      updates[`index/byEmail/${oldEmailKey}`] = null;
    }

    await dbUpdate(dbRef(), updates);

    const nextUser = normalizeUserProfile({
      ...user,
      email: cleanNewEmail,
      updatedAt: now,
    });
    saveSessionCache(nextUser);
    return { ok: true, user: nextUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update email.';
    return { ok: false, error: msg };
  }
}

export async function changeUserPassword(
  user: UserProfile,
  params: { currentPassword: string; newPassword: string; confirmPassword?: string },
): Promise<{ ok: boolean; error?: string }> {
  const { currentPassword, newPassword, confirmPassword } = params;

  if (!currentPassword) {
    return { ok: false, error: 'Current password is required.' };
  }
  if (!newPassword || newPassword.length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters.' };
  }
  if (confirmPassword !== undefined && newPassword !== confirmPassword) {
    return { ok: false, error: 'New passwords do not match.' };
  }

  try {
    const authSnap = await dbGet(dbRef(`auth/${user.id}`));
    if (!authSnap.exists()) {
      return { ok: false, error: 'Account credentials record not found.' };
    }

    const authData = authSnap.val() as AuthRecord;
    const candidateHash = await hashPassword(currentPassword, authData.passwordSalt);
    if (!constantTimeEqualHex(candidateHash, authData.passwordHash)) {
      return { ok: false, error: 'Current password is incorrect.' };
    }

    const newSalt = generateSaltHex();
    const newHash = await hashPassword(newPassword, newSalt);
    const now = Date.now();

    const updates: Record<string, unknown> = {
      [`auth/${user.id}/passwordSalt`]: newSalt,
      [`auth/${user.id}/passwordHash`]: newHash,
      [`users/${user.id}/updatedAt`]: now,
    };

    await dbUpdate(dbRef(), updates);
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update password.';
    return { ok: false, error: msg };
  }
}

