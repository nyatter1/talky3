import { get, onValue, ref, update } from 'firebase/database';
import { rtdb } from './firebase';
import { removeMediaFromRegistryAndCloudinary } from './cloudinary';

export interface MediaCrop {
  scale: number;
  x: number; // normalized percentage offset (-50 to 50)
  y: number; // normalized percentage offset (-50 to 50)
}

export type UserStatusMode = 'online' | 'idle' | 'dnd' | 'invisible';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  username: string;
  pronouns: string;
  aboutMe: string;
  status?: UserStatusMode;
  customStatus?: string;
  avatarColor: string;
  avatarUrl: string | null;
  avatarCrop: MediaCrop;
  bannerColor: string;
  bannerUrl: string | null;
  bannerCrop: MediaCrop;
  profileEffectId: string | null;
  avatarDecorationId: string | null;
  profileFrameId: string | null;
  createdAt?: number;
  updatedAt?: number;
}

interface AuthRecord {
  userId: string;
  email: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
}

export const AVATAR_COLORS = [
  '#5865F2', // Classic Blurple
  '#3BA55C', // Discord Green
  '#FAA61A', // Amber Gold
  '#ED4245', // Crimson Red
  '#EB459E', // Fuchsia
  '#1ABC9C', // Teal
  '#747F8D', // Cool Slate
];

export const DEFAULT_CROP: MediaCrop = { scale: 1, x: 0, y: 0 };

const SESSION_USER_ID_KEY = 'talky_v3_current_user_id_v1';
const SESSION_USER_CACHE_KEY = 'talky_v3_current_user_cache_v1';

function toSafeRtdbKey(value: string): string {
  return value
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

export function normalizeStatusMode(raw: unknown): UserStatusMode {
  if (raw === 'idle' || raw === 'dnd' || raw === 'invisible') return raw;
  return 'online';
}

export function normalizeUserProfile(raw: Partial<UserProfile> & { id: string }): UserProfile {
  return {
    id: raw.id,
    email: raw.email ?? '',
    displayName: raw.displayName ?? raw.username ?? 'user',
    username: raw.username ?? 'user',
    pronouns: raw.pronouns ?? '',
    aboutMe: raw.aboutMe ?? '',
    status: normalizeStatusMode(raw.status),
    customStatus: typeof raw.customStatus === 'string' ? raw.customStatus.slice(0, 60) : '',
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
    profileEffectId: raw.profileEffectId ?? null,
    avatarDecorationId: raw.avatarDecorationId ?? null,
    profileFrameId: raw.profileFrameId ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function saveSessionCache(user: UserProfile): void {
  try {
    localStorage.setItem(SESSION_USER_ID_KEY, user.id);
    localStorage.setItem(SESSION_USER_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Ignore local cache quota issues since live RTDB is source of truth
  }
}

export function clearSessionCache(): void {
  try {
    localStorage.removeItem(SESSION_USER_ID_KEY);
    localStorage.removeItem(SESSION_USER_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_USER_ID_KEY);
  } catch {
    return null;
  }
}

export function getCurrentUser(): UserProfile | null {
  try {
    const userId = localStorage.getItem(SESSION_USER_ID_KEY);
    if (!userId) return null;
    const raw = localStorage.getItem(SESSION_USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (!parsed || parsed.id !== userId) return null;
    return normalizeUserProfile({ ...parsed, id: userId });
  } catch {
    return null;
  }
}

export async function fetchUserById(userId: string): Promise<UserProfile | null> {
  const snap = await get(ref(rtdb, `users/${userId}`));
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
  const userRef = ref(rtdb, `users/${userId}`);
  return onValue(userRef, (snap) => {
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

export async function createAccount(params: {
  email: string;
  displayName: string;
  username: string;
  password: string;
}): Promise<{ user: UserProfile | null; error?: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanUsername = params.username.trim().replace(/^@+/, '');
  const cleanDisplay = params.displayName.trim() || cleanUsername;

  if (!cleanEmail) {
    return { user: null, error: 'Email is required.' };
  }
  if (!cleanUsername) {
    return { user: null, error: 'Username is required.' };
  }
  if (!params.password || params.password.length < 4) {
    return { user: null, error: 'Password must be at least 4 characters.' };
  }

  const emailKey = toSafeRtdbKey(cleanEmail);
  const usernameKey = toSafeRtdbKey(cleanUsername);

  try {
    const [emailSnap, usernameSnap] = await Promise.all([
      get(ref(rtdb, `index/byEmail/${emailKey}`)),
      get(ref(rtdb, `index/byUsername/${usernameKey}`)),
    ]);

    if (emailSnap.exists()) {
      return { user: null, error: 'An account with this email already exists.' };
    }
    if (usernameSnap.exists()) {
      return { user: null, error: 'That username is already taken.' };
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
      customStatus: '',
      avatarColor: randomColor,
      avatarUrl: null,
      avatarCrop: { ...DEFAULT_CROP },
      bannerColor: randomColor,
      bannerUrl: null,
      bannerCrop: { ...DEFAULT_CROP },
      profileEffectId: null,
      avatarDecorationId: null,
      profileFrameId: null,
      createdAt: now,
      updatedAt: now,
    };

    const authRecord: AuthRecord = {
      userId,
      email: cleanEmail,
      username: cleanUsername,
      passwordSalt: saltHex,
      passwordHash: hashHex,
      createdAt: now,
    };

    const updates: Record<string, unknown> = {
      [`users/${userId}`]: newUser,
      [`auth/${userId}`]: authRecord,
      [`index/byEmail/${emailKey}`]: userId,
      [`index/byUsername/${usernameKey}`]: userId,
      [`servers/talky_hq/members/${userId}`]: {
        userId,
        joinedAt: now,
      },
    };

    await update(ref(rtdb), updates);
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
      const emailSnap = await get(ref(rtdb, `index/byEmail/${key}`));
      if (emailSnap.exists()) {
        userId = String(emailSnap.val());
      }
    } else {
      const usernameSnap = await get(ref(rtdb, `index/byUsername/${key}`));
      if (usernameSnap.exists()) {
        userId = String(usernameSnap.val());
      } else {
        const emailSnap = await get(ref(rtdb, `index/byEmail/${key}`));
        if (emailSnap.exists()) {
          userId = String(emailSnap.val());
        }
      }
    }

    if (!userId) {
      const anyUsersSnap = await get(ref(rtdb, 'index/byUsername'));
      if (!anyUsersSnap.exists()) {
        return {
          user: null,
          noAccountsExist: true,
          error: 'No account found. Create one first.',
        };
      }
      return { user: null, error: 'Login or password is invalid.' };
    }

    const authSnap = await get(ref(rtdb, `auth/${userId}`));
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
    const cleanUsername = updated.username.trim().replace(/^@+/, '') || previousUser.username;
    const cleanDisplayName = updated.displayName.trim() || cleanUsername;
    const oldKey = toSafeRtdbKey(previousUser.username);
    const newKey = toSafeRtdbKey(cleanUsername);

    const updates: Record<string, unknown> = {};

    if (newKey !== oldKey) {
      const existingSnap = await get(ref(rtdb, `index/byUsername/${newKey}`));
      if (existingSnap.exists() && String(existingSnap.val()) !== updated.id) {
        return { ok: false, error: 'That username is already taken.' };
      }
      updates[`index/byUsername/${oldKey}`] = null;
      updates[`index/byUsername/${newKey}`] = updated.id;
      updates[`auth/${updated.id}/username`] = cleanUsername;
    }

    const now = Date.now();
    const finalUser: UserProfile = {
      ...updated,
      username: cleanUsername,
      displayName: cleanDisplayName,
      updatedAt: now,
    };

    updates[`users/${updated.id}`] = finalUser;

    await update(ref(rtdb), updates);
    saveSessionCache(finalUser);

    if (previousUser.avatarUrl && previousUser.avatarUrl !== finalUser.avatarUrl) {
      removeMediaFromRegistryAndCloudinary(previousUser.avatarUrl).catch(() => {});
    }
    if (previousUser.bannerUrl && previousUser.bannerUrl !== finalUser.bannerUrl) {
      removeMediaFromRegistryAndCloudinary(previousUser.bannerUrl).catch(() => {});
    }

    return { ok: true, user: finalUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not save changes.';
    return { ok: false, error: msg };
  }
}

export async function removeUserMedia(
  user: UserProfile,
  field: 'avatar' | 'banner',
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const urlField = field === 'avatar' ? 'avatarUrl' : 'bannerUrl';
  const cropField = field === 'avatar' ? 'avatarCrop' : 'bannerCrop';
  const previousUrl = user[urlField];
  const now = Date.now();

  const finalUser: UserProfile = {
    ...user,
    [urlField]: null,
    [cropField]: { ...DEFAULT_CROP },
    updatedAt: now,
  };

  try {
    await update(ref(rtdb, `users/${user.id}`), {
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

export async function updateUserStatus(
  user: UserProfile,
  status: UserStatusMode,
  customStatus: string,
): Promise<{ ok: boolean; user?: UserProfile; error?: string }> {
  const cleanStatus = normalizeStatusMode(status);
  const cleanCustom = customStatus.trim().slice(0, 60);
  const now = Date.now();
  const nextUser: UserProfile = {
    ...user,
    status: cleanStatus,
    customStatus: cleanCustom,
    updatedAt: now,
  };

  try {
    await update(ref(rtdb, `users/${user.id}`), {
      status: cleanStatus,
      customStatus: cleanCustom,
      updatedAt: now,
    });
    saveSessionCache(nextUser);
    return { ok: true, user: nextUser };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not update status.';
    return { ok: false, error: msg };
  }
}
