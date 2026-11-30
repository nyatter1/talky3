import type { CSSProperties } from 'react';

export interface FontOption {
  id: string;
  label: string;
  fontFamily: string;
}

export const SERVER_FONTS: FontOption[] = [
  {
    id: 'sans',
    label: 'Default Sans',
    fontFamily: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'outfit',
    label: 'Outfit Bold',
    fontFamily: "'Outfit', sans-serif",
  },
  {
    id: 'cinzel',
    label: 'Cinzel Royal',
    fontFamily: "'Cinzel', serif",
  },
  {
    id: 'orbitron',
    label: 'Orbitron Cyber',
    fontFamily: "'Orbitron', sans-serif",
  },
  {
    id: 'silkscreen',
    label: 'Silkscreen Pixel',
    fontFamily: "'Silkscreen', monospace",
  },
  {
    id: 'playfair',
    label: 'Playfair Editorial',
    fontFamily: "'Playfair Display', serif",
  },
  {
    id: 'jetbrains',
    label: 'JetBrains Mono',
    fontFamily: "'JetBrains Mono', monospace",
  },
  {
    id: 'syne',
    label: 'Syne Wide',
    fontFamily: "'Syne', sans-serif",
  },
];

export interface ServerTextStyle {
  font: string;
  fillMode: 'solid' | 'gradient';
  colorStart: string;
  colorEnd: string;
  gradientAngle: number;
  animated: boolean;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
}

export const DEFAULT_SERVER_TEXT_STYLE: ServerTextStyle = {
  font: 'sans',
  fillMode: 'solid',
  colorStart: '#ffffff',
  colorEnd: '#a3a3a3',
  gradientAngle: 90,
  animated: false,
  glowEnabled: false,
  glowColor: '#ffffff',
  glowIntensity: 12,
};

export interface TextStylePreset {
  name: string;
  style: Partial<ServerTextStyle>;
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    name: 'Pure Frost',
    style: {
      fillMode: 'solid',
      colorStart: '#ffffff',
      colorEnd: '#d4d4d8',
      animated: false,
      glowEnabled: true,
      glowColor: '#ffffff',
      glowIntensity: 10,
    },
  },
  {
    name: 'Liquid Chrome',
    style: {
      fillMode: 'gradient',
      colorStart: '#ffffff',
      colorEnd: '#737373',
      gradientAngle: 120,
      animated: true,
      glowEnabled: true,
      glowColor: '#e5e5e5',
      glowIntensity: 12,
    },
  },
  {
    name: 'Obsidian Gold',
    style: {
      fillMode: 'gradient',
      colorStart: '#fde68a',
      colorEnd: '#f59e0b',
      gradientAngle: 90,
      animated: true,
      glowEnabled: true,
      glowColor: '#f59e0b',
      glowIntensity: 14,
    },
  },
  {
    name: 'Cyber Mint',
    style: {
      fillMode: 'gradient',
      colorStart: '#5eead4',
      colorEnd: '#38bdf8',
      gradientAngle: 90,
      animated: true,
      glowEnabled: true,
      glowColor: '#2dd4bf',
      glowIntensity: 16,
    },
  },
  {
    name: 'Violet Nova',
    style: {
      fillMode: 'gradient',
      colorStart: '#f0abfc',
      colorEnd: '#818cf8',
      gradientAngle: 105,
      animated: true,
      glowEnabled: true,
      glowColor: '#c084fc',
      glowIntensity: 16,
    },
  },
  {
    name: 'Crimson Ember',
    style: {
      fillMode: 'gradient',
      colorStart: '#fda4af',
      colorEnd: '#ef4444',
      gradientAngle: 90,
      animated: true,
      glowEnabled: true,
      glowColor: '#f43f5e',
      glowIntensity: 16,
    },
  },
  {
    name: 'Aurora Pulse',
    style: {
      fillMode: 'gradient',
      colorStart: '#6ee7b7',
      colorEnd: '#a855f7',
      gradientAngle: 115,
      animated: true,
      glowEnabled: true,
      glowColor: '#34d399',
      glowIntensity: 14,
    },
  },
];

export type DividerStyleType =
  | 'classic'
  | 'line'
  | 'gradient-line'
  | 'pill'
  | 'minimal-dots';

export type ChannelKind = 'text' | 'announcement';

export interface ServerChannelItem {
  id: string;
  type: 'channel';
  kind: ChannelKind;
  name: string;
  emojiUrl: string | null;
  topic: string;
  font: string;
  color: string;
  order: number;
}

export interface ServerDividerItem {
  id: string;
  type: 'divider';
  label: string;
  dividerStyle: DividerStyleType;
  align: 'left' | 'center' | 'right';
  font: string;
  fillMode: 'solid' | 'gradient';
  colorStart: string;
  colorEnd: string;
  lineColor: string;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  uppercase: boolean;
  order: number;
}

export type ServerSidebarItem = ServerChannelItem | ServerDividerItem;

export function getFontFamily(fontId: string | undefined): string {
  const found = SERVER_FONTS.find((f) => f.id === fontId);
  return found ? found.fontFamily : SERVER_FONTS[0].fontFamily;
}

export function normalizeServerTextStyle(
  raw?: Partial<ServerTextStyle> | null,
): ServerTextStyle {
  return {
    font: raw?.font || 'sans',
    fillMode: raw?.fillMode === 'gradient' ? 'gradient' : 'solid',
    colorStart: raw?.colorStart || '#ffffff',
    colorEnd: raw?.colorEnd || '#a3a3a3',
    gradientAngle:
      typeof raw?.gradientAngle === 'number' && !Number.isNaN(raw.gradientAngle)
        ? raw.gradientAngle
        : 90,
    animated: Boolean(raw?.animated),
    glowEnabled: Boolean(raw?.glowEnabled),
    glowColor: raw?.glowColor || raw?.colorStart || '#ffffff',
    glowIntensity:
      typeof raw?.glowIntensity === 'number' && !Number.isNaN(raw.glowIntensity)
        ? Math.max(0, Math.min(32, raw.glowIntensity))
        : 12,
  };
}

export function buildServerNameTextPresentation(raw?: Partial<ServerTextStyle> | null): {
  className: string;
  style: CSSProperties;
} {
  const cfg = normalizeServerTextStyle(raw);
  const fontFamily = getFontFamily(cfg.font);

  const glowFilter =
    cfg.glowEnabled && cfg.glowIntensity > 0
      ? `drop-shadow(0 0 ${Math.max(2, Math.round(cfg.glowIntensity * 0.45))}px ${cfg.glowColor}) drop-shadow(0 0 ${cfg.glowIntensity}px ${cfg.glowColor})`
      : undefined;

  if (cfg.fillMode === 'gradient') {
    const gradientCss = cfg.animated
      ? `linear-gradient(${cfg.gradientAngle}deg, ${cfg.colorStart}, ${cfg.colorEnd}, ${cfg.colorStart})`
      : `linear-gradient(${cfg.gradientAngle}deg, ${cfg.colorStart}, ${cfg.colorEnd})`;

    return {
      className: cfg.animated ? 'animate-text-shimmer' : '',
      style: {
        fontFamily,
        backgroundImage: gradientCss,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
        filter: glowFilter,
      },
    };
  }

  return {
    className: '',
    style: {
      fontFamily,
      color: cfg.colorStart,
      filter: glowFilter,
    },
  };
}
