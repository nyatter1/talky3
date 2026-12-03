export type ProfileLinkPlatform =
  | 'website'
  | 'spotify'
  | 'youtube'
  | 'twitch'
  | 'github'
  | 'twitter'
  | 'instagram'
  | 'tiktok'
  | 'discord'
  | 'soundcloud'
  | 'steam'
  | 'custom';

export interface ProfileLinkItem {
  id: string;
  label: string;
  url: string;
  platform: ProfileLinkPlatform;
}

export const MAX_PROFILE_LINKS = 6;

export const PROFILE_LINK_PLATFORMS: Array<{
  id: ProfileLinkPlatform;
  label: string;
}> = [
  { id: 'website', label: 'Website' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'twitch', label: 'Twitch' },
  { id: 'github', label: 'GitHub' },
  { id: 'twitter', label: 'X / Twitter' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'discord', label: 'Discord' },
  { id: 'soundcloud', label: 'SoundCloud' },
  { id: 'steam', label: 'Steam' },
  { id: 'custom', label: 'Custom' },
];

export type ProfileWidgetType = 'favorites' | 'note' | 'stats' | 'progress';

export interface ProfileWidgetStatRow {
  label: string;
  value: string;
}

export interface ProfileWidgetItem {
  id: string;
  type: ProfileWidgetType;
  title: string;
  content?: string;
  tags?: string[];
  rows?: ProfileWidgetStatRow[];
  progressLabel?: string;
  progressCurrent?: number;
  progressMax?: number;
  accentColor?: string | null;
  visible?: boolean;
}

export const MAX_PROFILE_WIDGETS = 4;

export const PROFILE_WIDGET_TYPES: Array<{
  id: ProfileWidgetType;
  label: string;
  description: string;
}> = [
  {
    id: 'favorites',
    label: 'Tags / Favorites',
    description: 'Show a list of games, artists, hobbies, or skills as compact pills.',
  },
  {
    id: 'note',
    label: 'Note / Quote',
    description: 'Display a short bio card, quote, or announcement box.',
  },
  {
    id: 'stats',
    label: 'Key / Value Stats',
    description: 'List up to 4 neat rows like PC specs, timezone, or rank.',
  },
  {
    id: 'progress',
    label: 'Goal / Progress Bar',
    description: 'Track a milestone, level, or countdown progress bar.',
  },
];

export type SpotifyEmbedType =
  | 'track'
  | 'playlist'
  | 'album'
  | 'artist'
  | 'episode'
  | 'show';

export interface SpotifyEmbedItem {
  type: SpotifyEmbedType;
  id: string;
  openUrl: string;
  embedUrl: string;
  height: number;
}

export function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectLinkPlatform(url: string): ProfileLinkPlatform {
  const lower = url.toLowerCase();
  if (lower.includes('open.spotify.com') || lower.includes('spotify.com')) return 'spotify';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('twitch.tv')) return 'twitch';
  if (lower.includes('github.com')) return 'github';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'twitter';
  if (lower.includes('instagram.com')) return 'instagram';
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('discord.gg') || lower.includes('discord.com')) return 'discord';
  if (lower.includes('soundcloud.com')) return 'soundcloud';
  if (lower.includes('steamcommunity.com') || lower.includes('steampowered.com')) {
    return 'steam';
  }
  return 'website';
}

const VALID_PLATFORMS = new Set<ProfileLinkPlatform>(
  PROFILE_LINK_PLATFORMS.map((p) => p.id),
);

export function normalizeProfileLinks(raw: unknown): ProfileLinkItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const out: ProfileLinkItem[] = [];
  for (let i = 0; i < list.length && out.length < MAX_PROFILE_LINKS; i++) {
    const item = list[i] as Partial<ProfileLinkItem> | null;
    if (!item || typeof item !== 'object') continue;
    const url = typeof item.url === 'string' ? normalizeHttpUrl(item.url) : null;
    if (!url) continue;
    const label =
      typeof item.label === 'string' && item.label.trim()
        ? item.label.trim().slice(0, 28)
        : new URL(url).hostname.replace(/^www\./, '').slice(0, 28);
    const platform =
      item.platform && VALID_PLATFORMS.has(item.platform)
        ? item.platform
        : detectLinkPlatform(url);
    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `lnk_${i}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      url: url.slice(0, 240),
      platform,
    });
  }
  return out;
}

const VALID_WIDGET_TYPES = new Set<ProfileWidgetType>([
  'favorites',
  'note',
  'stats',
  'progress',
]);

export function normalizeProfileWidgets(raw: unknown): ProfileWidgetItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const out: ProfileWidgetItem[] = [];
  for (let i = 0; i < list.length && out.length < MAX_PROFILE_WIDGETS; i++) {
    const item = list[i] as Partial<ProfileWidgetItem> | null;
    if (!item || typeof item !== 'object') continue;
    const type: ProfileWidgetType =
      item.type && VALID_WIDGET_TYPES.has(item.type) ? item.type : 'note';
    const title =
      typeof item.title === 'string' && item.title.trim()
        ? item.title.trim().slice(0, 32)
        : 'Widget';

    const tagsRaw = Array.isArray(item.tags)
      ? item.tags
      : item.tags && typeof item.tags === 'object'
        ? Object.values(item.tags as Record<string, unknown>)
        : [];
    const tags = tagsRaw
      .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      .map((t) => t.trim().slice(0, 24))
      .slice(0, 6);

    const rowsRaw = Array.isArray(item.rows)
      ? item.rows
      : item.rows && typeof item.rows === 'object'
        ? Object.values(item.rows as Record<string, unknown>)
        : [];
    const rows: ProfileWidgetStatRow[] = rowsRaw
      .filter(
        (r): r is Partial<ProfileWidgetStatRow> =>
          Boolean(r && typeof r === 'object'),
      )
      .map((r) => ({
        label: typeof r.label === 'string' ? r.label.trim().slice(0, 24) : '',
        value: typeof r.value === 'string' ? r.value.trim().slice(0, 32) : '',
      }))
      .filter((r) => r.label.length > 0 || r.value.length > 0)
      .slice(0, 4);

    const progressMax = Math.max(1, Number(item.progressMax) || 100);
    const progressCurrent = Math.max(
      0,
      Math.min(progressMax, Number(item.progressCurrent) || 0),
    );

    const accentColor =
      typeof item.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.accentColor)
        ? item.accentColor
        : null;

    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `wdg_${i}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      content: typeof item.content === 'string' ? item.content.slice(0, 160) : '',
      tags,
      rows,
      progressLabel:
        typeof item.progressLabel === 'string'
          ? item.progressLabel.trim().slice(0, 32)
          : '',
      progressCurrent,
      progressMax,
      accentColor,
      visible: item.visible !== false,
    });
  }
  return out;
}

const SPOTIFY_BIO_URL_OR_URI_RE =
  /(?:https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album|artist|episode|show)\/([A-Za-z0-9]+)(?:\?[^\s<>"'\])}]*)?|spotify:(track|playlist|album|artist|episode|show):([A-Za-z0-9]+))/gi;

export function extractSpotifyEmbedsFromBio(
  bio: string,
  maxEmbeds = 2,
): { cleanText: string; embeds: SpotifyEmbedItem[] } {
  if (!bio || typeof bio !== 'string') {
    return { cleanText: '', embeds: [] };
  }

  const embeds: SpotifyEmbedItem[] = [];
  const seen = new Set<string>();

  const stripped = bio.replace(
    SPOTIFY_BIO_URL_OR_URI_RE,
    (
      _full,
      urlType?: string,
      urlId?: string,
      uriType?: string,
      uriId?: string,
    ) => {
      const rawType = (urlType || uriType || '').toLowerCase() as SpotifyEmbedType;
      const rawId = (urlId || uriId || '').trim();
      if (!rawType || !rawId) return '';

      const key = `${rawType}:${rawId}`;
      if (!seen.has(key) && embeds.length < maxEmbeds) {
        seen.add(key);
        embeds.push({
          type: rawType,
          id: rawId,
          openUrl: `https://open.spotify.com/${rawType}/${rawId}`,
          embedUrl: `https://open.spotify.com/embed/${rawType}/${rawId}?utm_source=generator&theme=0`,
          height: rawType === 'track' || rawType === 'episode' ? 80 : 152,
        });
      }
      return '';
    },
  );

  const cleanText = stripped
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { cleanText, embeds };
}

export const MAX_PROFILE_GALLERY = 10;

export interface ProfileGalleryItem {
  id: string;
  url: string;
  caption?: string;
  createdAt: number;
}

export function normalizeGalleryImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return null;
}

export function normalizeProfileGallery(raw: unknown): ProfileGalleryItem[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];

  const out: ProfileGalleryItem[] = [];
  const seenUrls = new Set<string>();
  for (let i = 0; i < list.length && out.length < MAX_PROFILE_GALLERY; i++) {
    const item = list[i] as Partial<ProfileGalleryItem> | null;
    if (!item || typeof item !== 'object') continue;
    const url = normalizeGalleryImageUrl(item.url);
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    const caption =
      typeof item.caption === 'string' && item.caption.trim()
        ? item.caption.trim().slice(0, 80)
        : '';
    const createdAt =
      typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
        ? item.createdAt
        : Date.now();
    out.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `gal_${i}_${Math.random().toString(36).slice(2, 6)}`,
      url,
      ...(caption ? { caption } : {}),
      createdAt,
    });
  }
  return out;
}

