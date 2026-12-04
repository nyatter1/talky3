import { dbGet, dbRef, dbRemove, dbSet } from './rtdb';
import { compressChatImageFile, type MediaKind } from './mediaCompression';
import { type MessageAttachment } from './messages';

function readPublicCloudinaryEnv(key: string, fallback: string): string {
  const viteVal = (import.meta.env as Record<string, string | undefined>)[key];
  const runtimeVal =
    typeof window !== 'undefined'
      ? (window as { __TALKY_RUNTIME_ENV__?: Record<string, string | undefined> })
          .__TALKY_RUNTIME_ENV__?.[key]
      : undefined;
  return (viteVal || runtimeVal || fallback).trim();
}

const CLOUDINARY_CLOUD_NAME = readPublicCloudinaryEnv(
  'VITE_CLOUDINARY_CLOUD_NAME',
  'uga4ytvf',
);
const CLOUDINARY_UPLOAD_PRESET = readPublicCloudinaryEnv(
  'VITE_CLOUDINARY_UPLOAD_PRESET',
  'talkyv3',
);

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode media as data URL.'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to read media blob.'));
    reader.readAsDataURL(blob);
  });
}

interface MediaRegistryRecord {
  url: string;
  publicId: string;
  hash: string;
  fileName: string;
  nameKey: string;
  deleteToken: string | null;
  uploadedAt: number;
}

const sessionDeleteTokens = new Map<string, string>();

export type CloudinaryDisplayPreset =
  | 'avatar-sm'
  | 'avatar-lg'
  | 'banner'
  | 'profile-bg'
  | 'server-bg'
  | 'emoji'
  | 'gallery'
  | 'chat-image'
  | 'video'
  | 'accessory';

const DISPLAY_TRANSFORMS: Record<CloudinaryDisplayPreset, string> = {
  'avatar-sm': 'f_auto,q_auto:eco,w_96,h_96,c_limit',
  'avatar-lg': 'f_auto,q_auto:eco,w_200,h_200,c_limit',
  banner: 'f_auto,q_auto:eco,w_600,h_220,c_limit',
  'profile-bg': 'f_auto,q_auto:eco,w_480,h_540,c_limit',
  'server-bg': 'f_auto,q_auto:eco,w_1280,h_800,c_limit',
  emoji: 'f_auto,q_auto:eco,w_72,h_72,c_limit',
  gallery: 'f_auto,q_auto:eco,w_720,c_limit',
  'chat-image': 'f_auto,q_auto:eco,w_1080,c_limit',
  video: 'q_auto:eco,vc_auto,w_720,c_limit',
  accessory: 'f_auto,q_auto:eco,w_480,c_limit',
};

export function optimizeCloudinaryUrlForDisplay(
  url: string,
  preset: CloudinaryDisplayPreset,
): string {
  if (!url || !url.includes('res.cloudinary.com/')) return url;
  const marker = preset === 'video' ? '/video/upload/' : '/image/upload/';
  const idx = url.indexOf(marker);
  if (idx === -1) return url;
  const prefix = url.slice(0, idx + marker.length);
  const rest = url.slice(idx + marker.length);
  const firstSlash = rest.indexOf('/');
  const firstSeg = firstSlash === -1 ? '' : rest.slice(0, firstSlash);
  const desired = DISPLAY_TRANSFORMS[preset];
  const looksLikeTransform =
    firstSeg.length > 0 &&
    !/^v\d+$/.test(firstSeg) &&
    (firstSeg.includes('_') || firstSeg.includes(','));
  if (looksLikeTransform) {
    const tail = rest.slice(firstSlash + 1);
    return `${prefix}${desired}/${tail}`;
  }
  return `${prefix}${desired}/${rest}`;
}

function optimizeCloudinaryUrl(
  secureUrl: string,
  kind: MediaKind,
  isGif: boolean,
): string {
  const marker = '/image/upload/';
  if (!secureUrl.includes(marker)) return secureUrl;

  const isEmoji = kind === 'channel-emoji' || kind === 'badge';
  const isSquare = kind === 'avatar' || kind === 'server-icon';
  const isProfileBg = kind === 'profile-bg';
  const isServerBg = kind === 'server-bg';
  const transform = isGif
    ? isEmoji
      ? 'f_auto,q_auto:eco,fl_lossy,w_72,h_72,c_limit'
      : isSquare
        ? 'f_auto,q_auto:eco,fl_lossy,w_192,c_limit'
        : isProfileBg
          ? 'f_auto,q_auto:eco,fl_lossy,w_480,c_limit'
          : isServerBg
            ? 'f_auto,q_auto:eco,fl_lossy,w_1080,c_limit'
            : 'f_auto,q_auto:eco,fl_lossy,w_600,c_limit'
    : isEmoji
      ? 'f_auto,q_auto:eco,w_72,h_72,c_limit'
      : isSquare
        ? 'f_auto,q_auto:eco,w_200,h_200,c_limit'
        : isProfileBg
          ? 'f_auto,q_auto:eco,w_480,h_540,c_limit'
          : isServerBg
            ? 'f_auto,q_auto:eco,w_1280,h_800,c_limit'
            : 'f_auto,q_auto:eco,w_600,h_220,c_limit';

  return secureUrl.replace(marker, `${marker}${transform}/`);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fallbackHashHex(bytes: Uint8Array): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return bytesToHex(new Uint8Array(digest));
    } catch {
      // Fallback below if subtle crypto is unavailable
    }
  }
  return fallbackHashHex(new Uint8Array(buffer));
}

async function computeTextSha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  return computeSha256Hex(encoded.buffer);
}

function normalizeNameKey(rawName: string | undefined): string | null {
  if (!rawName) return null;
  const trimmed = rawName.trim().toLowerCase();
  if (!trimmed) return null;
  return trimmed
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/\./g, ',')
    .slice(0, 120);
}

export async function deleteCloudinaryByToken(
  deleteToken: string | null | undefined,
): Promise<boolean> {
  if (!deleteToken || !CLOUDINARY_CLOUD_NAME) return false;
  try {
    const formData = new FormData();
    formData.append('token', deleteToken);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/delete_by_token`,
      {
        method: 'POST',
        body: formData,
      },
    );
    return res.ok;
  } catch {
    return false;
  }
}

async function isUrlReferencedInDatabase(targetUrl: string): Promise<boolean> {
  try {
    const [usersSnap, serversSnap, badgesSnap, accessoriesSnap] = await Promise.all([
      dbGet(dbRef('users')),
      dbGet(dbRef('servers')),
      dbGet(dbRef('badges')),
      dbGet(dbRef('customAccessories')),
    ]);

    if (usersSnap.exists()) {
      const users = usersSnap.val() as Record<
        string,
        {
          avatarUrl?: string | null;
          bannerUrl?: string | null;
          profileBgUrl?: string | null;
          profileMusicUrl?: string | null;
          profileGallery?: Array<{ url?: string | null }> | Record<string, { url?: string | null }>;
        }
      >;
      for (const u of Object.values(users)) {
        if (
          u?.avatarUrl === targetUrl ||
          u?.bannerUrl === targetUrl ||
          u?.profileBgUrl === targetUrl ||
          u?.profileMusicUrl === targetUrl
        ) {
          return true;
        }
        if (u?.profileGallery) {
          const items = Array.isArray(u.profileGallery)
            ? u.profileGallery
            : Object.values(u.profileGallery);
          if (items.some((item) => item?.url === targetUrl)) {
            return true;
          }
        }
      }
    }

    if (serversSnap.exists()) {
      const servers = serversSnap.val() as Record<
        string,
        {
          iconUrl?: string | null;
          bannerUrl?: string | null;
          theme?: { backgroundUrl?: string | null } | null;
          guildTag?: { iconUrl?: string | null } | null;
          items?: Record<string, { type?: string; emojiUrl?: string | null }>;
          customEmojis?: Record<string, { url?: string | null }> | Array<{ url?: string | null }>;
        }
      >;
      for (const srv of Object.values(servers)) {
        if (!srv) continue;
        if (
          srv.iconUrl === targetUrl ||
          srv.bannerUrl === targetUrl ||
          srv.theme?.backgroundUrl === targetUrl ||
          srv.guildTag?.iconUrl === targetUrl
        ) {
          return true;
        }
        if (srv.items) {
          for (const item of Object.values(srv.items)) {
            if (item?.type === 'channel' && item.emojiUrl === targetUrl) {
              return true;
            }
          }
        }
        if (srv.customEmojis) {
          const emojiList = Array.isArray(srv.customEmojis)
            ? srv.customEmojis
            : Object.values(srv.customEmojis);
          for (const ce of emojiList) {
            if (ce?.url === targetUrl) {
              return true;
            }
          }
        }
      }
    }

    if (badgesSnap.exists()) {
      const badges = badgesSnap.val() as Record<string, { imageUrl?: string | null }>;
      for (const b of Object.values(badges)) {
        if (b?.imageUrl === targetUrl) {
          return true;
        }
      }
    }

    if (accessoriesSnap.exists()) {
      const accessories = accessoriesSnap.val() as Record<string, { assetUrl?: string | null }>;
      for (const acc of Object.values(accessories)) {
        if (acc?.assetUrl === targetUrl) {
          return true;
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function removeMediaFromRegistryAndCloudinary(
  url: string | null | undefined,
): Promise<void> {
  if (!url || !url.startsWith('http')) return;

  const memToken = sessionDeleteTokens.get(url) ?? null;

  try {
    const urlKey = await computeTextSha256Hex(url);
    const urlSnap = await dbGet(dbRef(`mediaRegistry/byUrl/${urlKey}`));
    const record = urlSnap.exists() ? (urlSnap.val() as MediaRegistryRecord) : null;

    const referencedElsewhere = await isUrlReferencedInDatabase(url);
    if (referencedElsewhere) {
      return;
    }

    const tokenToDelete = memToken || record?.deleteToken || null;
    if (tokenToDelete) {
      await deleteCloudinaryByToken(tokenToDelete);
      sessionDeleteTokens.delete(url);
    }

    const removals: Array<Promise<void>> = [
      dbRemove(dbRef(`mediaRegistry/byUrl/${urlKey}`)),
    ];

    if (record?.hash) {
      const hashSnap = await dbGet(dbRef(`mediaRegistry/byHash/${record.hash}`));
      if (hashSnap.exists() && (hashSnap.val() as MediaRegistryRecord).url === url) {
        removals.push(dbRemove(dbRef(`mediaRegistry/byHash/${record.hash}`)));
      }
    }

    if (record?.nameKey) {
      const nameSnap = await dbGet(dbRef(`mediaRegistry/byName/${record.nameKey}`));
      if (nameSnap.exists() && (nameSnap.val() as MediaRegistryRecord).url === url) {
        removals.push(dbRemove(dbRef(`mediaRegistry/byName/${record.nameKey}`)));
      }
    }

    await Promise.all(removals);
  } catch {
    if (memToken) {
      await deleteCloudinaryByToken(memToken);
      sessionDeleteTokens.delete(url);
    }
  }
}

export async function uploadMediaToCloudinary(
  blob: Blob,
  kind: MediaKind,
  isGif: boolean,
  sourceFileName?: string,
): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hash = await computeSha256Hex(buffer);
  const nameKey = normalizeNameKey(sourceFileName);

  // 1. Deduplicate exact image content in RTDB so identical files are never uploaded twice
  try {
    const existingByHashSnap = await dbGet(dbRef(`mediaRegistry/byHash/${hash}`));
    if (existingByHashSnap.exists()) {
      const existing = existingByHashSnap.val() as MediaRegistryRecord;
      if (existing?.url && existing.url.startsWith('https://')) {
        // Also if another file with the same name existed with a different hash, clean up the duplicate
        if (nameKey) {
          const existingByNameSnap = await dbGet(
            dbRef(`mediaRegistry/byName/${nameKey}`),
          );
          if (existingByNameSnap.exists()) {
            const prevNameRec = existingByNameSnap.val() as MediaRegistryRecord;
            if (prevNameRec.url && prevNameRec.url !== existing.url) {
              await removeMediaFromRegistryAndCloudinary(prevNameRec.url);
            }
          }
          await dbSet(dbRef(`mediaRegistry/byName/${nameKey}`), {
            ...existing,
            nameKey,
            fileName: sourceFileName || existing.fileName,
          });
        }
        return existing.url;
      }
    }
  } catch {
    // Continue with direct upload if registry check fails
  }

  // Fallback to inline Data URL when Cloudinary env vars are not configured
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    return blobToDataUrl(blob);
  }

  // 2. Upload compressed blob to Cloudinary
  const ext = isGif ? 'gif' : blob.type.includes('webp') ? 'webp' : 'png';
  const cleanUploadName =
    sourceFileName?.replace(/[^a-zA-Z0-9._-]/g, '_') ||
    `${kind}_${Date.now()}.${ext}`;

  const formData = new FormData();
  formData.append('file', blob, cleanUploadName);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  const rawResponseText = await response.text();
  let data: {
    secure_url?: string;
    public_id?: string;
    delete_token?: string;
    original_filename?: string;
    error?: { message?: string };
  } = {};
  try {
    data = JSON.parse(rawResponseText || '{}');
  } catch {
    throw new Error(
      response.ok
        ? 'Invalid JSON response from Cloudinary.'
        : `Media upload failed (${response.status}).`,
    );
  }

  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || `Media upload failed (${response.status}).`);
  }

  const finalUrl = optimizeCloudinaryUrl(data.secure_url, kind, isGif);
  const deleteToken = data.delete_token ?? null;
  if (deleteToken) {
    sessionDeleteTokens.set(finalUrl, deleteToken);
  }

  // 3. Detect duplicate filename in registry & delete the duplicated older upload
  const effectiveNameKey =
    nameKey || normalizeNameKey(data.original_filename) || `${kind}_${hash.slice(0, 12)}`;

  const newRecord: MediaRegistryRecord = {
    url: finalUrl,
    publicId: data.public_id || '',
    hash,
    fileName: sourceFileName || cleanUploadName,
    nameKey: effectiveNameKey,
    deleteToken,
    uploadedAt: Date.now(),
  };

  try {
    if (effectiveNameKey) {
      const prevNameSnap = await dbGet(
        dbRef(`mediaRegistry/byName/${effectiveNameKey}`),
      );
      if (prevNameSnap.exists()) {
        const prevRec = prevNameSnap.val() as MediaRegistryRecord;
        if (prevRec.url && prevRec.url !== finalUrl) {
          // Delete duplicated older upload with the same detected name from Cloudinary + DB
          if (prevRec.deleteToken) {
            await deleteCloudinaryByToken(prevRec.deleteToken);
            sessionDeleteTokens.delete(prevRec.url);
          }
          const prevUrlKey = await computeTextSha256Hex(prevRec.url);
          await Promise.all([
            dbRemove(dbRef(`mediaRegistry/byUrl/${prevUrlKey}`)),
            prevRec.hash && prevRec.hash !== hash
              ? dbRemove(dbRef(`mediaRegistry/byHash/${prevRec.hash}`))
              : Promise.resolve(),
          ]);
        }
      }
    }

    const urlKey = await computeTextSha256Hex(finalUrl);
    await Promise.all([
      dbSet(dbRef(`mediaRegistry/byHash/${hash}`), newRecord),
      dbSet(dbRef(`mediaRegistry/byUrl/${urlKey}`), newRecord),
      dbSet(dbRef(`mediaRegistry/byName/${effectiveNameKey}`), newRecord),
    ]);
  } catch {
    // Non-fatal if registry update fails
  }

  return finalUrl;
}

const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|ogv)$/i;
const AUDIO_EXT_REGEX = /\.(mp3|wav|ogg|m4a|aac|flac|opus|weba)$/i;

export function isSupportedChatAudio(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (file.type.startsWith('audio/')) return true;
  if (lower.startsWith('voice-note-') && lower.endsWith('.webm')) return true;
  if (file.type.startsWith('video/')) return false;
  return AUDIO_EXT_REGEX.test(lower);
}

export function isSupportedChatVideo(file: File): boolean {
  if (isSupportedChatAudio(file)) return false;
  return (
    file.type.startsWith('video/') || VIDEO_EXT_REGEX.test(file.name.toLowerCase())
  );
}

export function isSupportedChatImage(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name.toLowerCase())
  );
}

function optimizeChatDeliveryUrl(
  secureUrl: string,
  kind: 'image' | 'video' | 'audio',
  isGif: boolean,
): string {
  if (kind === 'audio') {
    return secureUrl;
  }
  if (kind === 'video') {
    const marker = '/video/upload/';
    if (!secureUrl.includes(marker)) return secureUrl;
    return secureUrl.replace(marker, `${marker}q_auto:eco,vc_auto,w_720,c_limit/`);
  }
  const marker = '/image/upload/';
  if (!secureUrl.includes(marker)) return secureUrl;
  const transform = isGif
    ? 'f_auto,q_auto:eco,fl_lossy,w_640,c_limit'
    : 'f_auto,q_auto:eco,w_1200,c_limit';
  return secureUrl.replace(marker, `${marker}${transform}/`);
}

function uploadWithProgress(
  endpoint: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<{
  secure_url?: string;
  width?: number;
  height?: number;
  bytes?: number;
  error?: { message?: string };
}> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0 && onProgress) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}') as {
          secure_url?: string;
          width?: number;
          height?: number;
          bytes?: number;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve(json);
        } else {
          reject(new Error(json.error?.message || `Upload failed (${xhr.status}).`));
        }
      } catch {
        reject(new Error('Invalid response from media upload server.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading attachment.'));
    xhr.ontimeout = () => reject(new Error('Attachment upload timed out.'));
    xhr.send(formData);
  });
}

export async function uploadChatAttachmentToCloudinary(
  file: File,
  onProgress?: (percent: number) => void,
  limits?: {
    maxImageBytes?: number;
    maxAudioBytes?: number;
    maxVideoBytes?: number;
  },
): Promise<MessageAttachment> {
  const isAudio = isSupportedChatAudio(file);
  const isVideo = !isAudio && isSupportedChatVideo(file);
  const isImage = !isAudio && !isVideo && isSupportedChatImage(file);

  if (!isAudio && !isVideo && !isImage) {
    throw new Error(
      `Unsupported file "${file.name}". Upload images, GIFs, videos, or audio files.`,
    );
  }

  const maxVideoBytes = limits?.maxVideoBytes ?? 50 * 1024 * 1024;
  const maxAudioBytes = limits?.maxAudioBytes ?? 25 * 1024 * 1024;
  const maxImageBytes = limits?.maxImageBytes ?? 15 * 1024 * 1024;
  const maxBytes = isVideo
    ? maxVideoBytes
    : isAudio
      ? maxAudioBytes
      : maxImageBytes;
  if (file.size > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(
      isVideo
        ? `"${file.name}" exceeds the ${limitMb} MB video limit.`
        : isAudio
          ? `"${file.name}" exceeds the ${limitMb} MB audio limit.`
          : `"${file.name}" exceeds the ${limitMb} MB image limit.`,
    );
  }

  onProgress?.(5);

  let uploadBlob: Blob = file;
  let isGif = false;
  let width: number | undefined;
  let height: number | undefined;

  if (isImage) {
    const compressed = await compressChatImageFile(file);
    uploadBlob = compressed.blob;
    isGif = compressed.isGif;
    width = compressed.width;
    height = compressed.height;
  }

  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    if (!isVideo && !isAudio && uploadBlob.size <= 1.5 * 1024 * 1024) {
      const dataUrl = await blobToDataUrl(uploadBlob);
      onProgress?.(100);
      return {
        id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        kind: 'image',
        url: dataUrl,
        fileName: file.name,
        mimeType: uploadBlob.type || file.type || 'image/png',
        size: uploadBlob.size,
        width,
        height,
      };
    }
    throw new Error('Cloud media storage is not configured for video or audio uploads.');
  }

  const cleanName =
    file.name.replace(/[^a-zA-Z0-9._-]/g, '_') ||
    (isVideo
      ? `chat_video_${Date.now()}.mp4`
      : isAudio
        ? `chat_audio_${Date.now()}.mp3`
        : `chat_image_${Date.now()}.webp`);

  const formData = new FormData();
  formData.append('file', uploadBlob, cleanName);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const resourceType = isVideo || isAudio ? 'video' : 'image';
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const data = await uploadWithProgress(endpoint, formData, onProgress);

  if (!data.secure_url) {
    throw new Error(data.error?.message || 'Attachment upload failed.');
  }

  const kind: 'image' | 'video' | 'audio' = isAudio
    ? 'audio'
    : isVideo
      ? 'video'
      : 'image';

  const finalUrl = optimizeChatDeliveryUrl(data.secure_url, kind, isGif);

  const resolvedWidth =
    typeof data.width === 'number' && Number.isFinite(data.width)
      ? data.width
      : typeof width === 'number' && Number.isFinite(width)
        ? width
        : undefined;
  const resolvedHeight =
    typeof data.height === 'number' && Number.isFinite(data.height)
      ? data.height
      : typeof height === 'number' && Number.isFinite(height)
        ? height
        : undefined;

  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    url: finalUrl,
    fileName: file.name,
    mimeType:
      file.type ||
      (isVideo ? 'video/mp4' : isAudio ? 'audio/mpeg' : 'image/png'),
    size: data.bytes || uploadBlob.size || file.size,
    ...(resolvedWidth !== undefined ? { width: resolvedWidth } : {}),
    ...(resolvedHeight !== undefined ? { height: resolvedHeight } : {}),
  };
}

export async function uploadProfileMusicToCloudinary(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  if (!isSupportedChatAudio(file)) {
    throw new Error(
      `Unsupported audio "${file.name}". Upload an MP3, WAV, OGG, M4A, AAC, FLAC, or WEBA file.`,
    );
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" exceeds the 25 MB audio limit.`);
  }
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    if (file.size <= 2 * 1024 * 1024) {
      return blobToDataUrl(file);
    }
    throw new Error('Cloud media storage is not configured for audio uploads.');
  }

  const cleanName =
    file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || `profile_music_${Date.now()}.mp3`;
  const formData = new FormData();
  formData.append('file', file, cleanName);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
  const data = await uploadWithProgress(endpoint, formData, onProgress);
  if (!data.secure_url) {
    throw new Error(data.error?.message || 'Audio upload failed.');
  }
  return data.secure_url;
}

export async function uploadCustomAccessoryMediaToCloudinary(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; assetType: 'image' | 'video' }> {
  const isVideo = isSupportedChatVideo(file);
  const isImage = !isVideo && isSupportedChatImage(file);
  if (!isImage && !isVideo) {
    throw new Error(
      `Unsupported file "${file.name}". Upload a transparent PNG, WEBP, GIF, or WebM/MP4 accessory asset.`,
    );
  }
  const maxBytes = isVideo ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      `"${file.name}" exceeds the ${isVideo ? '20 MB video' : '10 MB image'} limit.`,
    );
  }

  onProgress?.(10);
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    if (isImage && file.size <= 1.8 * 1024 * 1024) {
      const dataUrl = await blobToDataUrl(file);
      onProgress?.(100);
      return { url: dataUrl, assetType: 'image' };
    }
    throw new Error('Cloud media storage is not configured for accessory uploads.');
  }

  const cleanName =
    file.name.replace(/[^a-zA-Z0-9._-]/g, '_') ||
    (isVideo ? `accessory_${Date.now()}.webm` : `accessory_${Date.now()}.png`);
  const formData = new FormData();
  formData.append('file', file, cleanName);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const resourceType = isVideo ? 'video' : 'image';
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;
  const data = await uploadWithProgress(endpoint, formData, onProgress);
  if (!data.secure_url) {
    throw new Error(data.error?.message || 'Accessory upload failed.');
  }

  if (isVideo) {
    const marker = '/video/upload/';
    const optimized = data.secure_url.includes(marker)
      ? data.secure_url.replace(marker, `${marker}q_auto:eco,vc_auto,w_480,c_limit/`)
      : data.secure_url;
    return { url: optimized, assetType: 'video' };
  }

  // Keep PNG/GIF/WebP alpha transparency intact without destructive flattening
  const marker = '/image/upload/';
  const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
  const optimized = data.secure_url.includes(marker)
    ? data.secure_url.replace(
        marker,
        isGif
          ? `${marker}f_auto,q_auto:eco,fl_lossy,w_480,c_limit/`
          : `${marker}f_auto,q_auto:eco,w_640,c_limit/`,
      )
    : data.secure_url;
  return { url: optimized, assetType: 'image' };
}

export async function uploadProfileGalleryImage(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<{ url: string; width?: number; height?: number }> {
  if (!isSupportedChatImage(file)) {
    throw new Error(
      `Unsupported image "${file.name}". Please upload PNG, JPG, WEBP, or GIF files.`,
    );
  }
  const attachment = await uploadChatAttachmentToCloudinary(file, onProgress);
  if (attachment.kind !== 'image' || !attachment.url) {
    throw new Error(`Could not upload "${file.name}" as a gallery image.`);
  }
  return {
    url: attachment.url,
    width: attachment.width,
    height: attachment.height,
  };
}


