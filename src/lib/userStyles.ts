import type { CSSProperties } from 'react';
import { SERVER_FONTS, type FontOption } from './serverStyles';

export interface UserProfileTheme {
  primaryColor: string;
  accentColor: string;
  presetId?: string | null;
}

export interface ProfileThemePreset {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
}

export const USER_PROFILE_THEME_PRESETS: ProfileThemePreset[] = [
  {
    id: 'nitro-classic',
    name: 'Nitro Classic',
    primaryColor: '#363969',
    accentColor: '#7a4b9e',
  },
  {
    id: 'sakura-bloom',
    name: 'Sakura Bloom',
    primaryColor: '#4c1d3d',
    accentColor: '#c04886',
  },
  {
    id: 'midnight-aurora',
    name: 'Midnight Aurora',
    primaryColor: '#0f2942',
    accentColor: '#1d7874',
  },
  {
    id: 'crimson-sunset',
    name: 'Crimson Sunset',
    primaryColor: '#451425',
    accentColor: '#c2410c',
  },
  {
    id: 'cyber-glacier',
    name: 'Cyber Glacier',
    primaryColor: '#102a43',
    accentColor: '#0284c7',
  },
  {
    id: 'royal-obsidian',
    name: 'Royal Obsidian',
    primaryColor: '#1c1829',
    accentColor: '#854d0e',
  },
  {
    id: 'emerald-pine',
    name: 'Emerald Pine',
    primaryColor: '#0d2b22',
    accentColor: '#15803d',
  },
  {
    id: 'candy-pop',
    name: 'Candy Pop',
    primaryColor: '#3b1c63',
    accentColor: '#db2777',
  },
  {
    id: 'monochrome-slate',
    name: 'Monochrome Slate',
    primaryColor: '#181a20',
    accentColor: '#475569',
  },
];

export type UserNameEffect = 'solid' | 'gradient' | 'neon' | 'toon' | 'pop';

export interface UserNameStyle {
  font: string;
  effect: UserNameEffect;
  colorStart: string;
  colorEnd: string;
  animated?: boolean;
}

export interface UserNameFontOption {
  id: string;
  label: string;
  fontFamily: string;
}

const FONT_LOOKUP = new Map<string, FontOption>(SERVER_FONTS.map((f) => [f.id, f]));

export const USER_NAME_FONTS: UserNameFontOption[] = [
  { id: 'sans', label: 'Default', fontFamily: FONT_LOOKUP.get('sans')!.fontFamily },
  { id: 'outfit', label: 'Tempo', fontFamily: FONT_LOOKUP.get('outfit')!.fontFamily },
  { id: 'bricolage', label: 'Jellybean', fontFamily: FONT_LOOKUP.get('bricolage')!.fontFamily },
  { id: 'cormorant', label: 'Sakura', fontFamily: FONT_LOOKUP.get('cormorant')!.fontFamily },
  { id: 'cinzel', label: 'Medieval', fontFamily: FONT_LOOKUP.get('cinzel')!.fontFamily },
  { id: 'silkscreen', label: '8-Bit', fontFamily: FONT_LOOKUP.get('silkscreen')!.fontFamily },
  { id: 'playfair', label: 'Editorial', fontFamily: FONT_LOOKUP.get('playfair')!.fontFamily },
  { id: 'orbitron', label: 'Cyber', fontFamily: FONT_LOOKUP.get('orbitron')!.fontFamily },
  { id: 'jetbrains', label: 'Terminal', fontFamily: FONT_LOOKUP.get('jetbrains')!.fontFamily },
  { id: 'syne', label: 'Modern', fontFamily: FONT_LOOKUP.get('syne')!.fontFamily },
];

export const USER_NAME_EFFECTS: {
  id: UserNameEffect;
  label: string;
  description: string;
}[] = [
  { id: 'solid', label: 'Solid', description: 'Crisp single-color lettering' },
  { id: 'gradient', label: 'Gradient', description: 'Two-tone Discord Nitro blend' },
  { id: 'neon', label: 'Neon', description: 'Luminous glowing signage' },
  { id: 'toon', label: 'Toon', description: 'Bold dark outline with comic shadow' },
  { id: 'pop', label: 'Pop', description: 'Layered 3D drop-shadow pop' },
];

export const DEFAULT_USER_NAME_STYLE: UserNameStyle = {
  font: 'sans',
  effect: 'solid',
  colorStart: '#ffffff',
  colorEnd: '#a855f7',
  animated: false,
};

export interface UserNameStylePreset {
  id: string;
  name: string;
  style: UserNameStyle;
}

export const USER_NAME_STYLE_PRESETS: UserNameStylePreset[] = [
  {
    id: 'nitro-blurple',
    name: 'Nitro Flow',
    style: {
      font: 'outfit',
      effect: 'gradient',
      colorStart: '#93c5fd',
      colorEnd: '#c084fc',
      animated: true,
    },
  },
  {
    id: 'sakura-petal',
    name: 'Sakura Petal',
    style: {
      font: 'cormorant',
      effect: 'gradient',
      colorStart: '#fbcfe8',
      colorEnd: '#f472b6',
      animated: false,
    },
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    style: {
      font: 'orbitron',
      effect: 'neon',
      colorStart: '#67e8f9',
      colorEnd: '#2563eb',
      animated: false,
    },
  },
  {
    id: 'arcade-toon',
    name: 'Arcade Toon',
    style: {
      font: 'bricolage',
      effect: 'toon',
      colorStart: '#fde047',
      colorEnd: '#f97316',
      animated: false,
    },
  },
  {
    id: 'pixel-pop',
    name: '8-Bit Pop',
    style: {
      font: 'silkscreen',
      effect: 'pop',
      colorStart: '#f0abfc',
      colorEnd: '#7e22ce',
      animated: false,
    },
  },
  {
    id: 'gilded-ink',
    name: 'Gilded Ink',
    style: {
      font: 'cinzel',
      effect: 'gradient',
      colorStart: '#fef3c7',
      colorEnd: '#f59e0b',
      animated: true,
    },
  },
];

function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed) || /^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  let r = 54;
  let g = 57;
  let b = 105;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(54, 57, 105, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function normalizeUserProfileTheme(raw: unknown): UserProfileTheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<UserProfileTheme>;
  if (!obj.primaryColor && !obj.accentColor && !obj.presetId) return null;
  return {
    primaryColor: sanitizeHexColor(obj.primaryColor, '#363969'),
    accentColor: sanitizeHexColor(obj.accentColor, '#7a4b9e'),
    presetId:
      typeof obj.presetId === 'string' && obj.presetId.trim()
        ? obj.presetId.trim().slice(0, 40)
        : null,
  };
}

export function normalizeUserNameStyle(raw: unknown): UserNameStyle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<UserNameStyle>;
  const validEffect: UserNameEffect =
    obj.effect === 'gradient' ||
    obj.effect === 'neon' ||
    obj.effect === 'toon' ||
    obj.effect === 'pop' ||
    obj.effect === 'solid'
      ? obj.effect
      : 'solid';
  const validFont = USER_NAME_FONTS.some((f) => f.id === obj.font)
    ? (obj.font as string)
    : 'sans';

  return {
    font: validFont,
    effect: validEffect,
    colorStart: sanitizeHexColor(obj.colorStart, DEFAULT_USER_NAME_STYLE.colorStart),
    colorEnd: sanitizeHexColor(obj.colorEnd, DEFAULT_USER_NAME_STYLE.colorEnd),
    animated: Boolean(obj.animated) && validEffect === 'gradient',
  };
}

const EMPTY_USER_NAME_PRESENTATION: { className: string; style: CSSProperties } = {
  className: '',
  style: {},
};

const USER_NAME_PRESENTATION_CACHE = new Map<
  string,
  { className: string; style: CSSProperties }
>();
const MAX_NAME_PRESENTATION_CACHE = 400;

export function buildUserNamePresentation(
  rawStyle: UserNameStyle | null | undefined,
  options?: { compact?: boolean },
): {
  className: string;
  style: CSSProperties;
} {
  if (!rawStyle) {
    return EMPTY_USER_NAME_PRESENTATION;
  }
  const cfg = normalizeUserNameStyle(rawStyle);
  if (!cfg) {
    return EMPTY_USER_NAME_PRESENTATION;
  }

  const compact = Boolean(options?.compact);
  const cacheKey = `${cfg.font}|${cfg.effect}|${cfg.colorStart}|${cfg.colorEnd}|${cfg.animated ? 1 : 0}|${compact ? 1 : 0}`;
  const cached = USER_NAME_PRESENTATION_CACHE.get(cacheKey);
  if (cached) return cached;

  const fontDef =
    USER_NAME_FONTS.find((f) => f.id === cfg.font) ??
    FONT_LOOKUP.get(cfg.font) ??
    USER_NAME_FONTS[0];

  const vars: Record<string, string> = {
    '--name-c1': cfg.colorStart,
    '--name-c2': cfg.colorEnd,
  };

  const baseStyle: CSSProperties = {
    fontFamily: fontDef.fontFamily,
    ...(vars as unknown as CSSProperties),
  };

  let result: { className: string; style: CSSProperties };
  if (cfg.effect === 'gradient') {
    result = {
      className: `user-name-gradient ${cfg.animated ? 'user-name-gradient-animated animate-text-shimmer' : ''}`,
      style: baseStyle,
    };
  } else if (cfg.effect === 'neon') {
    result = {
      className: compact ? 'user-name-neon-compact' : 'user-name-neon',
      style: baseStyle,
    };
  } else if (cfg.effect === 'toon') {
    result = {
      className: 'user-name-toon',
      style: baseStyle,
    };
  } else if (cfg.effect === 'pop') {
    result = {
      className: 'user-name-pop',
      style: baseStyle,
    };
  } else {
    result = {
      className: 'user-name-solid',
      style: {
        ...baseStyle,
        color: cfg.colorStart,
      },
    };
  }

  if (USER_NAME_PRESENTATION_CACHE.size >= MAX_NAME_PRESENTATION_CACHE) {
    const oldest = USER_NAME_PRESENTATION_CACHE.keys().next().value;
    if (oldest !== undefined) USER_NAME_PRESENTATION_CACHE.delete(oldest);
  }
  USER_NAME_PRESENTATION_CACHE.set(cacheKey, result);
  return result;
}
