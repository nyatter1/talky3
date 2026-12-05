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
    id: 'bricolage',
    label: 'Bricolage Display',
    fontFamily: "'Bricolage Grotesque', sans-serif",
  },
  {
    id: 'cinzel',
    label: 'Cinzel Royal',
    fontFamily: "'Cinzel', serif",
  },
  {
    id: 'cormorant',
    label: 'Cormorant Luxury',
    fontFamily: "'Cormorant Garamond', serif",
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
    id: 'space-mono',
    label: 'Space Mono',
    fontFamily: "'Space Mono', monospace",
  },
  {
    id: 'syne',
    label: 'Syne Wide',
    fontFamily: "'Syne', sans-serif",
  },
  {
    id: 'bebas',
    label: 'Bebas Condensed',
    fontFamily: "'Bebas Neue', sans-serif",
  },
];

export interface ServerTextStyle {
  font: string;
  fillMode: 'solid' | 'gradient';
  colorStart: string;
  colorMid?: string;
  colorEnd: string;
  gradientAngle: number;
  animated: boolean;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  italic?: boolean;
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
  letterSpacing: 0,
  textTransform: 'none',
  italic: false,
};

export interface TextStylePreset {
  name: string;
  style: Partial<ServerTextStyle>;
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  {
    name: 'Candy Cane',
    style: {
      fillMode: 'gradient',
      colorStart: '#fda4af',
      colorMid: '#ffffff',
      colorEnd: '#e11d48',
      gradientAngle: 105,
      animated: true,
      glowEnabled: true,
      glowColor: '#fb7185',
      glowIntensity: 14,
    },
  },
  {
    name: 'Evergreen Frost',
    style: {
      fillMode: 'gradient',
      colorStart: '#a7f3d0',
      colorMid: '#e0f2fe',
      colorEnd: '#34d399',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#38bdf8',
      glowIntensity: 14,
    },
  },
  {
    name: 'Holly Gold',
    style: {
      fillMode: 'gradient',
      colorStart: '#fef3c7',
      colorMid: '#fbbf24',
      colorEnd: '#10b981',
      gradientAngle: 100,
      animated: true,
      glowEnabled: true,
      glowColor: '#fbbf24',
      glowIntensity: 14,
    },
  },
  {
    name: 'Pure Frost',
    style: {
      fillMode: 'solid',
      colorStart: '#ffffff',
      colorMid: '',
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
      colorMid: '#d4d4d8',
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
      colorStart: '#fef3c7',
      colorMid: '#fbbf24',
      colorEnd: '#d97706',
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
      colorMid: '#22d3ee',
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
      colorMid: '#c084fc',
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
      colorMid: '#fb7185',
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
      colorMid: '#38bdf8',
      colorEnd: '#a855f7',
      gradientAngle: 115,
      animated: true,
      glowEnabled: true,
      glowColor: '#34d399',
      glowIntensity: 14,
    },
  },
  {
    name: 'Midnight Sapphire',
    style: {
      fillMode: 'gradient',
      colorStart: '#93c5fd',
      colorMid: '#3b82f6',
      colorEnd: '#1d4ed8',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#60a5fa',
      glowIntensity: 14,
    },
  },
  {
    name: 'Solar Flare',
    style: {
      fillMode: 'gradient',
      colorStart: '#fde047',
      colorMid: '#fb923c',
      colorEnd: '#dc2626',
      gradientAngle: 95,
      animated: true,
      glowEnabled: true,
      glowColor: '#fb923c',
      glowIntensity: 16,
    },
  },
  {
    name: 'Neon Matcha',
    style: {
      fillMode: 'gradient',
      colorStart: '#d9f99d',
      colorMid: '#84cc16',
      colorEnd: '#10b981',
      gradientAngle: 100,
      animated: true,
      glowEnabled: true,
      glowColor: '#84cc16',
      glowIntensity: 14,
    },
  },
  {
    name: 'Rose Quartz',
    style: {
      fillMode: 'gradient',
      colorStart: '#fbcfe8',
      colorMid: '#f472b6',
      colorEnd: '#db2777',
      gradientAngle: 120,
      animated: true,
      glowEnabled: true,
      glowColor: '#f472b6',
      glowIntensity: 13,
    },
  },
  {
    name: 'Hologram Prism',
    style: {
      fillMode: 'gradient',
      colorStart: '#67e8f9',
      colorMid: '#f0abfc',
      colorEnd: '#fde047',
      gradientAngle: 90,
      animated: true,
      glowEnabled: true,
      glowColor: '#a5f3fc',
      glowIntensity: 15,
    },
  },
];

export type ServerBackgroundEffect =
  | 'none'
  | 'snowflakes'
  | 'aurora'
  | 'spotlight'
  | 'grid'
  | 'stars'
  | 'scanlines';

export type ChannelRowStyle = 'classic' | 'pill' | 'glass' | 'left-accent' | 'minimal';

export type ServerRailStyle = 'default' | 'ring' | 'glow' | 'square';

export type BannerHeightPreset = 'compact' | 'standard' | 'tall';

export interface ServerThemeConfig {
  accentColor: string;
  sidebarColor: string;
  chatColor: string;
  memberListColor: string;
  surfaceOpacity: number;
  backgroundUrl?: string | null;
  backgroundOpacity?: number;
  backgroundBlur?: number;
  backgroundEffect: ServerBackgroundEffect;
  backgroundEffectColor: string;
  backgroundPatternOpacity: number;
  bannerHeight: BannerHeightPreset;
  bannerBlur: number;
  channelRowStyle: ChannelRowStyle;
  railStyle: ServerRailStyle;
  compactMode: boolean;
  showDescriptionBanner: boolean;
}

export const DEFAULT_SERVER_THEME: ServerThemeConfig = {
  accentColor: '#ffffff',
  sidebarColor: '#090909',
  chatColor: '#060606',
  memberListColor: '#090909',
  surfaceOpacity: 0.9,
  backgroundUrl: null,
  backgroundOpacity: 0.34,
  backgroundBlur: 0,
  backgroundEffect: 'none',
  backgroundEffectColor: '#ffffff',
  backgroundPatternOpacity: 0.16,
  bannerHeight: 'standard',
  bannerBlur: 0,
  channelRowStyle: 'classic',
  railStyle: 'default',
  compactMode: false,
  showDescriptionBanner: false,
};

export interface ServerThemePreset {
  name: string;
  description: string;
  theme: Partial<ServerThemeConfig>;
  nameStyle?: Partial<ServerTextStyle>;
}

export const SERVER_THEME_PRESETS: ServerThemePreset[] = [
  {
    name: 'Monochrome Glass',
    description: 'Pure black & white dark frosted glass with crisp silver highlights.',
    theme: {
      ...DEFAULT_SERVER_THEME,
      backgroundEffect: 'snowflakes',
      backgroundEffectColor: '#e5e5e5',
      backgroundPatternOpacity: 0.24,
      railStyle: 'ring',
    },
    nameStyle: {
      font: 'outfit',
      fillMode: 'gradient',
      colorStart: '#ffffff',
      colorMid: '#d4d4d8',
      colorEnd: '#737373',
      gradientAngle: 110,
      animated: true,
      glowEnabled: true,
      glowColor: '#ffffff',
      glowIntensity: 10,
    },
  },
  {
    name: 'Obsidian Pure',
    description: 'Zero-distraction black & white glass without ambient particles.',
    theme: {
      ...DEFAULT_SERVER_THEME,
    },
  },
  {
    name: 'North Pole Frosted',
    description: 'Glacier blue & frosty night glass with gentle falling snow sparkles.',
    theme: {
      accentColor: '#38bdf8',
      sidebarColor: '#091217',
      chatColor: '#0d171d',
      memberListColor: '#091217',
      surfaceOpacity: 0.86,
      backgroundEffect: 'snowflakes',
      backgroundEffectColor: '#bae6fd',
      backgroundPatternOpacity: 0.34,
      channelRowStyle: 'glass',
      railStyle: 'glow',
      bannerHeight: 'standard',
    },
    nameStyle: {
      font: 'outfit',
      fillMode: 'gradient',
      colorStart: '#e0f2fe',
      colorMid: '#6ee7b7',
      colorEnd: '#fda4af',
      gradientAngle: 105,
      animated: true,
      glowEnabled: true,
      glowColor: '#7dd3fc',
      glowIntensity: 13,
    },
  },
  {
    name: 'Evergreen Hearth',
    description: 'Deep pine forest glass warmed with holly berries & golden glow.',
    theme: {
      accentColor: '#34d399',
      sidebarColor: '#08130f',
      chatColor: '#0b1813',
      memberListColor: '#08130f',
      surfaceOpacity: 0.88,
      backgroundEffect: 'aurora',
      backgroundEffectColor: '#10b981',
      backgroundPatternOpacity: 0.24,
      channelRowStyle: 'left-accent',
      railStyle: 'ring',
      bannerHeight: 'standard',
    },
    nameStyle: {
      font: 'playfair',
      fillMode: 'gradient',
      colorStart: '#fef3c7',
      colorMid: '#fbbf24',
      colorEnd: '#34d399',
      animated: true,
      glowEnabled: true,
      glowColor: '#fbbf24',
      glowIntensity: 14,
    },
  },
  {
    name: 'Candy Cane Winter',
    description: 'Festive cranberry velvet glass with peppermint & snow shimmer.',
    theme: {
      accentColor: '#fb7185',
      sidebarColor: '#150b10',
      chatColor: '#1b0e14',
      memberListColor: '#150b10',
      surfaceOpacity: 0.88,
      backgroundEffect: 'snowflakes',
      backgroundEffectColor: '#fda4af',
      backgroundPatternOpacity: 0.3,
      channelRowStyle: 'pill',
      railStyle: 'glow',
      bannerHeight: 'tall',
    },
    nameStyle: {
      font: 'outfit',
      fillMode: 'gradient',
      colorStart: '#fda4af',
      colorMid: '#ffffff',
      colorEnd: '#e11d48',
      animated: true,
      glowEnabled: true,
      glowColor: '#fb7185',
      glowIntensity: 15,
    },
  },
  {
    name: 'Midnight Neon',
    description: 'Deep obsidian surfaces with electric cyan glow and subtle grid.',
    theme: {
      accentColor: '#22d3ee',
      sidebarColor: '#0b1017',
      chatColor: '#0f1620',
      memberListColor: '#0b1017',
      surfaceOpacity: 0.88,
      backgroundEffect: 'grid',
      backgroundEffectColor: '#22d3ee',
      backgroundPatternOpacity: 0.18,
      channelRowStyle: 'left-accent',
      railStyle: 'glow',
      bannerHeight: 'standard',
    },
    nameStyle: {
      font: 'orbitron',
      fillMode: 'gradient',
      colorStart: '#5eead4',
      colorEnd: '#38bdf8',
      animated: true,
      glowEnabled: true,
      glowColor: '#22d3ee',
      glowIntensity: 14,
    },
  },
  {
    name: 'Obsidian Gold',
    description: 'Luxury dark charcoal paired with warm amber-gold highlights.',
    theme: {
      accentColor: '#f59e0b',
      sidebarColor: '#12100d',
      chatColor: '#171410',
      memberListColor: '#12100d',
      surfaceOpacity: 0.88,
      backgroundEffect: 'spotlight',
      backgroundEffectColor: '#f59e0b',
      backgroundPatternOpacity: 0.2,
      channelRowStyle: 'glass',
      railStyle: 'ring',
      bannerHeight: 'tall',
    },
    nameStyle: {
      font: 'cinzel',
      fillMode: 'gradient',
      colorStart: '#fef3c7',
      colorMid: '#fbbf24',
      colorEnd: '#d97706',
      animated: true,
      glowEnabled: true,
      glowColor: '#f59e0b',
      glowIntensity: 14,
    },
  },
  {
    name: 'Emerald Matrix',
    description: 'Terminal dark surfaces with crisp mint accents and scanlines.',
    theme: {
      accentColor: '#34d399',
      sidebarColor: '#0a130f',
      chatColor: '#0d1813',
      memberListColor: '#0a130f',
      surfaceOpacity: 0.9,
      backgroundEffect: 'scanlines',
      backgroundEffectColor: '#34d399',
      backgroundPatternOpacity: 0.22,
      channelRowStyle: 'left-accent',
      railStyle: 'square',
      compactMode: true,
    },
    nameStyle: {
      font: 'jetbrains',
      fillMode: 'gradient',
      colorStart: '#6ee7b7',
      colorEnd: '#10b981',
      animated: true,
      glowEnabled: true,
      glowColor: '#34d399',
      glowIntensity: 12,
    },
  },
  {
    name: 'Crimson Velvet',
    description: 'Rich dark wine backdrop with glowing crimson accents.',
    theme: {
      accentColor: '#fb7185',
      sidebarColor: '#160c10',
      chatColor: '#1c0f14',
      memberListColor: '#160c10',
      surfaceOpacity: 0.88,
      backgroundEffect: 'aurora',
      backgroundEffectColor: '#f43f5e',
      backgroundPatternOpacity: 0.22,
      channelRowStyle: 'pill',
      railStyle: 'glow',
      bannerHeight: 'tall',
    },
    nameStyle: {
      font: 'playfair',
      fillMode: 'gradient',
      colorStart: '#fda4af',
      colorEnd: '#ef4444',
      animated: true,
      glowEnabled: true,
      glowColor: '#f43f5e',
      glowIntensity: 15,
    },
  },
  {
    name: 'Royal Amethyst',
    description: 'Deep indigo-violet space with starry skies and frosted pills.',
    theme: {
      accentColor: '#c084fc',
      sidebarColor: '#100d18',
      chatColor: '#151120',
      memberListColor: '#100d18',
      surfaceOpacity: 0.86,
      backgroundEffect: 'stars',
      backgroundEffectColor: '#c084fc',
      backgroundPatternOpacity: 0.28,
      channelRowStyle: 'glass',
      railStyle: 'ring',
      bannerHeight: 'standard',
    },
    nameStyle: {
      font: 'syne',
      fillMode: 'gradient',
      colorStart: '#f0abfc',
      colorEnd: '#818cf8',
      animated: true,
      glowEnabled: true,
      glowColor: '#c084fc',
      glowIntensity: 16,
    },
  },
];

export type DividerStyleType =
  | 'classic'
  | 'line'
  | 'gradient-line'
  | 'pill'
  | 'minimal-dots'
  | 'double-line'
  | 'dashed'
  | 'fade-banner'
  | 'brackets'
  | 'neon-bar'
  | 'chevron-ribbon';

export type DividerIconType =
  | 'none'
  | 'sparkles'
  | 'star'
  | 'bolt'
  | 'shield'
  | 'flame'
  | 'terminal'
  | 'crown';

export type ChannelIconType =
  | 'default'
  | 'none'
  | 'dot'
  | 'sparkles'
  | 'star'
  | 'bolt'
  | 'shield'
  | 'flame'
  | 'terminal'
  | 'lock'
  | 'compass';

export type ChannelBorderStyle = 'none' | 'subtle' | 'solid' | 'glow' | 'left-bar';

export type ChannelKind = 'text' | 'announcement' | 'media' | 'voice';

export type ChannelPermissionKey =
  | 'viewChannel'
  | 'readMessageHistory'
  | 'sendMessages'
  | 'replyMessages'
  | 'editOwnMessages'
  | 'deleteOwnMessages'
  | 'addReactions'
  | 'useExternalEmojis'
  | 'attachFiles'
  | 'sendGifsAndStickers'
  | 'sendVoiceMessages'
  | 'embedLinks'
  | 'useRichFormatting'
  | 'createPolls'
  | 'useSlashCommands'
  | 'useBotComponents'
  | 'startDuels'
  | 'mentionEveryone'
  | 'mentionRoles'
  | 'sendInLocked'
  | 'manageMessages'
  | 'pinMessages'
  | 'manageChannel'
  | 'connectVoice'
  | 'speakVoice'
  | 'videoVoice'
  | 'screenShareVoice'
  | 'useSoundboard'
  | 'prioritySpeaker'
  | 'muteVoiceMembers'
  | 'deafenVoiceMembers'
  | 'disconnectVoiceMembers'
  | 'moveVoiceMembers';

export type ChannelPermissionOverwrite = Partial<Record<ChannelPermissionKey, boolean>>;

export interface ServerChannelItem {
  id: string;
  type: 'channel';
  kind: ChannelKind;
  name: string;
  emojiUrl: string | null;
  topic: string;
  font: string;
  color: string;
  fillMode?: 'solid' | 'gradient';
  colorMid?: string;
  colorEnd?: string;
  gradientAngle?: number;
  animated?: boolean;
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number;
  iconStyle?: ChannelIconType;
  iconColor?: string;
  prefixSymbol?: string;
  badgeText?: string;
  badgeColor?: string;
  rowBgColor?: string;
  rowBgOpacity?: number;
  borderStyle?: ChannelBorderStyle;
  borderColor?: string;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  italic?: boolean;
  locked?: boolean;
  isPrivate?: boolean;
  isTemporary?: boolean;
  expiresAt?: number | null;
  tempDurationSeconds?: number | null;
  createdByBotId?: string | null;
  createdByUserId?: string | null;
  tempReason?: string;
  allowedRoleIds?: string[];
  allowedUserIds?: string[];
  deniedRoleIds?: string[];
  roleOverwrites?: Record<string, ChannelPermissionOverwrite>;
  userOverwrites?: Record<string, ChannelPermissionOverwrite>;
  slowmodeSeconds?: number;
  welcomeMessage?: string;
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
  gradientAngle?: number;
  animated?: boolean;
  lineColor: string;
  lineThickness?: number;
  lineOpacity?: number;
  glowEnabled: boolean;
  glowColor: string;
  glowIntensity: number;
  uppercase: boolean;
  letterSpacing?: number;
  spacingTop?: 'compact' | 'normal' | 'spacious';
  icon?: DividerIconType;
  showCount?: boolean;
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
  const result: ServerTextStyle = {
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
    letterSpacing:
      typeof raw?.letterSpacing === 'number' && !Number.isNaN(raw.letterSpacing)
        ? Math.max(-2, Math.min(8, raw.letterSpacing))
        : 0,
    textTransform: raw?.textTransform || 'none',
    italic: Boolean(raw?.italic),
  };
  if (raw?.colorMid && raw.colorMid.trim()) {
    result.colorMid = raw.colorMid.trim();
  }
  return result;
}

export function normalizeServerTheme(
  raw?: Partial<ServerThemeConfig> | null,
): ServerThemeConfig {
  const validEffects: ServerBackgroundEffect[] = [
    'none',
    'snowflakes',
    'aurora',
    'spotlight',
    'grid',
    'stars',
    'scanlines',
  ];
  const validRowStyles: ChannelRowStyle[] = [
    'classic',
    'pill',
    'glass',
    'left-accent',
    'minimal',
  ];
  const validRailStyles: ServerRailStyle[] = ['default', 'ring', 'glow', 'square'];
  const validBannerHeights: BannerHeightPreset[] = ['compact', 'standard', 'tall'];

  return {
    accentColor: raw?.accentColor?.trim() || DEFAULT_SERVER_THEME.accentColor,
    sidebarColor: raw?.sidebarColor?.trim() || DEFAULT_SERVER_THEME.sidebarColor,
    chatColor: raw?.chatColor?.trim() || DEFAULT_SERVER_THEME.chatColor,
    memberListColor:
      raw?.memberListColor?.trim() || DEFAULT_SERVER_THEME.memberListColor,
    surfaceOpacity:
      typeof raw?.surfaceOpacity === 'number' && !Number.isNaN(raw.surfaceOpacity)
        ? Math.max(0.45, Math.min(0.98, raw.surfaceOpacity))
        : DEFAULT_SERVER_THEME.surfaceOpacity,
    backgroundUrl:
      typeof raw?.backgroundUrl === 'string' &&
      (raw.backgroundUrl.startsWith('https://') ||
        raw.backgroundUrl.startsWith('http://') ||
        raw.backgroundUrl.startsWith('blob:') ||
        raw.backgroundUrl.startsWith('data:image/'))
        ? raw.backgroundUrl
        : null,
    backgroundOpacity:
      typeof raw?.backgroundOpacity === 'number' && !Number.isNaN(raw.backgroundOpacity)
        ? Math.max(0.08, Math.min(0.85, Number(raw.backgroundOpacity.toFixed(2))))
        : DEFAULT_SERVER_THEME.backgroundOpacity,
    backgroundBlur:
      typeof raw?.backgroundBlur === 'number' && !Number.isNaN(raw.backgroundBlur)
        ? Math.max(0, Math.min(24, raw.backgroundBlur))
        : 0,
    backgroundEffect: validEffects.includes(raw?.backgroundEffect as ServerBackgroundEffect)
      ? (raw?.backgroundEffect as ServerBackgroundEffect)
      : 'none',
    backgroundEffectColor:
      raw?.backgroundEffectColor?.trim() || DEFAULT_SERVER_THEME.backgroundEffectColor,
    backgroundPatternOpacity:
      typeof raw?.backgroundPatternOpacity === 'number' &&
      !Number.isNaN(raw.backgroundPatternOpacity)
        ? Math.max(0.05, Math.min(0.6, raw.backgroundPatternOpacity))
        : DEFAULT_SERVER_THEME.backgroundPatternOpacity,
    bannerHeight: validBannerHeights.includes(raw?.bannerHeight as BannerHeightPreset)
      ? (raw?.bannerHeight as BannerHeightPreset)
      : 'standard',
    bannerBlur:
      typeof raw?.bannerBlur === 'number' && !Number.isNaN(raw.bannerBlur)
        ? Math.max(0, Math.min(16, raw.bannerBlur))
        : 0,
    channelRowStyle: validRowStyles.includes(raw?.channelRowStyle as ChannelRowStyle)
      ? (raw?.channelRowStyle as ChannelRowStyle)
      : 'classic',
    railStyle: validRailStyles.includes(raw?.railStyle as ServerRailStyle)
      ? (raw?.railStyle as ServerRailStyle)
      : 'default',
    compactMode: Boolean(raw?.compactMode),
    showDescriptionBanner: Boolean(raw?.showDescriptionBanner),
  };
}

export interface ServerAutoModConfig {
  enabled: boolean;
  bannedWordsEnabled: boolean;
  bannedWords: string[];
  bannedWordsAction: 'block' | 'censor';
  cooldownSeconds: number;
  antiSpamEnabled: boolean;
  antiSpamMaxMessages: number;
  antiSpamWindowSeconds: number;
  antiSpamTimeoutSeconds: number;
  blockDuplicateMessages: boolean;
  exemptStaff: boolean;
}

export const DEFAULT_SERVER_AUTOMOD: ServerAutoModConfig = {
  enabled: true,
  bannedWordsEnabled: true,
  bannedWords: [],
  bannedWordsAction: 'block',
  cooldownSeconds: 0,
  antiSpamEnabled: false,
  antiSpamMaxMessages: 5,
  antiSpamWindowSeconds: 5,
  antiSpamTimeoutSeconds: 15,
  blockDuplicateMessages: true,
  exemptStaff: false,
};

export function normalizeServerAutoMod(
  raw?: Partial<ServerAutoModConfig> | null,
): ServerAutoModConfig {
  const rawWords = Array.isArray(raw?.bannedWords)
    ? raw!.bannedWords
    : raw?.bannedWords && typeof raw.bannedWords === 'object'
      ? Object.values(raw.bannedWords as Record<string, unknown>)
      : [];

  const cleanWords = Array.from(
    new Set(
      rawWords
        .filter((w): w is string => typeof w === 'string')
        .map((w) => w.trim().toLowerCase())
        .filter((w) => w.length > 0)
        .slice(0, 200),
    ),
  );

  const clampNum = (val: unknown, fallback: number, min: number, max: number) =>
    typeof val === 'number' && !Number.isNaN(val)
      ? Math.max(min, Math.min(max, Math.round(val)))
      : fallback;

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : true,
    bannedWordsEnabled:
      raw?.bannedWordsEnabled !== undefined ? Boolean(raw.bannedWordsEnabled) : true,
    bannedWords: cleanWords,
    bannedWordsAction: raw?.bannedWordsAction === 'censor' ? 'censor' : 'block',
    cooldownSeconds: clampNum(raw?.cooldownSeconds, 0, 0, 300),
    antiSpamEnabled: Boolean(raw?.antiSpamEnabled),
    antiSpamMaxMessages: clampNum(raw?.antiSpamMaxMessages, 5, 2, 20),
    antiSpamWindowSeconds: clampNum(raw?.antiSpamWindowSeconds, 5, 2, 60),
    antiSpamTimeoutSeconds: clampNum(raw?.antiSpamTimeoutSeconds, 15, 5, 300),
    blockDuplicateMessages:
      raw?.blockDuplicateMessages !== undefined
        ? Boolean(raw.blockDuplicateMessages)
        : true,
    exemptStaff: Boolean(raw?.exemptStaff),
  };
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(255, 255, 255, ${alpha})`;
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

  const sharedTypography: CSSProperties = {
    fontFamily,
    letterSpacing: cfg.letterSpacing ? `${cfg.letterSpacing}px` : undefined,
    textTransform:
      cfg.textTransform && cfg.textTransform !== 'none' ? cfg.textTransform : undefined,
    fontStyle: cfg.italic ? 'italic' : undefined,
    filter: glowFilter,
  };

  if (cfg.fillMode === 'gradient') {
    const stops = cfg.colorMid
      ? [cfg.colorStart, cfg.colorMid, cfg.colorEnd]
      : [cfg.colorStart, cfg.colorEnd];
    const finalStops = cfg.animated ? [...stops, cfg.colorStart] : stops;
    const gradientCss = `linear-gradient(${cfg.gradientAngle}deg, ${finalStops.join(', ')})`;

    return {
      className: cfg.animated ? 'animate-text-shimmer' : '',
      style: {
        ...sharedTypography,
        backgroundImage: gradientCss,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
      },
    };
  }

  return {
    className: '',
    style: {
      ...sharedTypography,
      color: cfg.colorStart,
    },
  };
}

export function buildChannelTextPresentation(channel: ServerChannelItem): {
  className: string;
  style: CSSProperties;
} {
  const fontFamily = getFontFamily(channel.font);
  const startColor = channel.color?.trim() || '';
  const midColor = channel.colorMid?.trim() || '';
  const endColor = channel.colorEnd?.trim() || '#a3a3a3';
  const glowColor = channel.glowColor?.trim() || startColor || '#ffffff';
  const glowIntensity =
    typeof channel.glowIntensity === 'number' && !Number.isNaN(channel.glowIntensity)
      ? Math.max(0, Math.min(32, channel.glowIntensity))
      : 10;

  const glowFilter =
    channel.glowEnabled && glowIntensity > 0
      ? `drop-shadow(0 0 ${Math.max(2, Math.round(glowIntensity * 0.45))}px ${glowColor}) drop-shadow(0 0 ${glowIntensity}px ${glowColor})`
      : undefined;

  const sharedTypography: CSSProperties = {
    fontFamily,
    letterSpacing: channel.letterSpacing ? `${channel.letterSpacing}px` : undefined,
    textTransform:
      channel.textTransform && channel.textTransform !== 'none'
        ? channel.textTransform
        : undefined,
    fontStyle: channel.italic ? 'italic' : undefined,
    filter: glowFilter,
  };

  if (channel.fillMode === 'gradient' && startColor) {
    const angle =
      typeof channel.gradientAngle === 'number' && !Number.isNaN(channel.gradientAngle)
        ? channel.gradientAngle
        : 90;
    const stops = midColor ? [startColor, midColor, endColor] : [startColor, endColor];
    const finalStops = channel.animated ? [...stops, startColor] : stops;
    const gradientCss = `linear-gradient(${angle}deg, ${finalStops.join(', ')})`;

    return {
      className: channel.animated ? 'animate-text-shimmer' : '',
      style: {
        ...sharedTypography,
        backgroundImage: gradientCss,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
      },
    };
  }

  return {
    className: '',
    style: {
      ...sharedTypography,
      color: startColor || undefined,
    },
  };
}
