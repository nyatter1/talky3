export type LobbyBlockType =
  | 'hero'
  | 'custom-text'
  | 'online-players'
  | 'staff'
  | 'role-roster'
  | 'about'
  | 'jump-in'
  | 'live-voice'
  | 'faq'
  | 'leaderboard'
  | 'countdown'
  | 'media'
  | 'rules'
  | 'quick-links';

export interface LobbyActionButton {
  id: string;
  label: string;
  kind: 'channel' | 'url' | 'invite';
  target: string;
  style?: 'primary' | 'secondary';
}

export interface LobbyFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface LobbyBlockData {
  // hero
  tagline?: string;
  showBanner?: boolean;
  showIcon?: boolean;
  showMemberStats?: boolean;
  showBoostBadge?: boolean;
  showInviteButton?: boolean;
  buttons?: LobbyActionButton[];
  // custom-text & about
  body?: string;
  fontSize?: 'sm' | 'md' | 'lg' | 'xl';
  displayStyle?: 'card' | 'callout' | 'banner';
  showCreatedInfo?: boolean;
  // online-players
  maxItems?: number;
  showBots?: boolean;
  showIdleAndDnd?: boolean;
  showActivity?: boolean;
  // staff
  showOwner?: boolean;
  includeAdminRoles?: boolean;
  // role-roster
  roleIds?: string[];
  showOffline?: boolean;
  rosterLayout?: 'cards' | 'chips' | 'compact';
  // jump-in
  channelIds?: string[];
  columns?: 1 | 2 | 3;
  // live-voice
  hideWhenEmpty?: boolean;
  // faq
  faqItems?: LobbyFaqItem[];
  // leaderboard
  metric?: 'xp' | 'stars';
  hideBots?: boolean;
  limit?: number;
  // countdown
  eventTitle?: string;
  targetIso?: string;
  ctaLabel?: string;
  ctaChannelId?: string;
  // media
  mediaUrl?: string | null;
  caption?: string;
  fit?: 'cover' | 'contain';
  linkUrl?: string;
  linkChannelId?: string;
  // rules
  ruleItems?: string[];
  requireAck?: boolean;
}

export interface LobbyBlock {
  id: string;
  type: LobbyBlockType;
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  subtitle?: string;
  surfaceOverride?: 'inherit' | 'glass' | 'elevated' | 'accent' | 'transparent';
  accentOverride?: string | null;
  align?: 'left' | 'center' | 'right';
  data: LobbyBlockData;
}

export type LobbyBackdropMode =
  | 'theme'
  | 'banner-blur'
  | 'obsidian'
  | 'mesh'
  | 'custom';

export type LobbyCardStyle = 'glass' | 'elevated' | 'hairline' | 'minimal';
export type LobbyCardRadius = 'sharp' | 'balanced' | 'rounded';
export type LobbyMaxWidth = 'compact' | 'wide' | 'full';
export type LobbyHeroVariant = 'centered' | 'split' | 'minimal';

export interface LobbyLookConfig {
  backdropMode: LobbyBackdropMode;
  customBgColor: string;
  customBgUrl: string | null;
  customBgOpacity: number;
  cardStyle: LobbyCardStyle;
  cardRadius: LobbyCardRadius;
  maxWidth: LobbyMaxWidth;
  heroVariant: LobbyHeroVariant;
  accentColor: string;
  showGridPattern: boolean;
}

export interface ServerLobbyConfig {
  enabled: boolean;
  landOnLobbyByDefault: boolean;
  buttonLabel: string;
  look: LobbyLookConfig;
  blocks: LobbyBlock[];
}

export interface LobbyBlockDefinition {
  type: LobbyBlockType;
  label: string;
  shortLabel: string;
  description: string;
  defaultTitle: string;
  allowMultiple: boolean;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
  maxH: number;
  defaultData: () => LobbyBlockData;
}

export const LOBBY_CANVAS_COLS = 12;
export const LOBBY_CANVAS_MAX_ROWS = 80;

export const DEFAULT_LOBBY_LOOK: LobbyLookConfig = {
  backdropMode: 'banner-blur',
  customBgColor: '#07080b',
  customBgUrl: null,
  customBgOpacity: 0.35,
  cardStyle: 'glass',
  cardRadius: 'balanced',
  maxWidth: 'wide',
  heroVariant: 'centered',
  accentColor: '#ffffff',
  showGridPattern: false,
};

export const LOBBY_BLOCK_DEFINITIONS: LobbyBlockDefinition[] = [
  {
    type: 'hero',
    label: 'Server Hero',
    shortLabel: 'Hero',
    description: 'Banner, server icon, styled name, live counts & CTA buttons.',
    defaultTitle: 'Server Hero',
    allowMultiple: false,
    defaultW: 12,
    defaultH: 5,
    minW: 6,
    minH: 4,
    maxH: 10,
    defaultData: () => ({
      tagline: 'Welcome to the community. Pick a channel or explore below.',
      showBanner: true,
      showIcon: true,
      showMemberStats: true,
      showBoostBadge: true,
      showInviteButton: true,
      buttons: [],
    }),
  },
  {
    type: 'custom-text',
    label: 'Text & Variables',
    shortLabel: 'Text / Vars',
    description: 'Custom text supporting {users}, {online}, {staff}, {role:Name}, and {show.roles (Name)}.',
    defaultTitle: 'Community Pulse',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 16,
    defaultData: () => ({
      body: 'Welcome to **{server}**!\nWe currently have **{online}** of **{users}** members online and **{staff}** staff around to help.\n\n{show.staff}',
      fontSize: 'md',
      displayStyle: 'card',
    }),
  },
  {
    type: 'online-players',
    label: 'Players Online',
    shortLabel: 'Online Now',
    description: 'Live interactive roster of members currently online, idle, or in-game.',
    defaultTitle: 'Online Right Now',
    allowMultiple: false,
    defaultW: 6,
    defaultH: 5,
    minW: 3,
    minH: 3,
    maxH: 14,
    defaultData: () => ({
      maxItems: 18,
      showBots: true,
      showIdleAndDnd: true,
      showActivity: true,
      rosterLayout: 'cards',
    }),
  },
  {
    type: 'staff',
    label: 'Staff Team',
    shortLabel: 'Staff',
    description: 'Owner & privileged staff members with role badges and pets.',
    defaultTitle: 'Who Runs It',
    allowMultiple: false,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 12,
    defaultData: () => ({
      maxItems: 12,
      showOwner: true,
      includeAdminRoles: true,
      rosterLayout: 'cards',
    }),
  },
  {
    type: 'role-roster',
    label: 'Role Roster',
    shortLabel: 'Role List',
    description: 'Spotlight everyone holding specific roles as clickable member cards.',
    defaultTitle: 'Role Spotlight',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 14,
    defaultData: () => ({
      roleIds: [],
      showOffline: true,
      rosterLayout: 'cards',
    }),
  },
  {
    type: 'about',
    label: 'About Server',
    shortLabel: 'About',
    description: 'Editable server overview with live variable support.',
    defaultTitle: 'About',
    allowMultiple: false,
    defaultW: 6,
    defaultH: 3,
    minW: 3,
    minH: 2,
    maxH: 10,
    defaultData: () => ({
      body: '{server.description}',
      showCreatedInfo: true,
    }),
  },
  {
    type: 'jump-in',
    label: 'Jump In Channels',
    shortLabel: 'Jump In',
    description: 'Curated quick-jump cards for channels and categories.',
    defaultTitle: 'Jump In',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 10,
    defaultData: () => ({
      channelIds: [],
      columns: 2,
    }),
  },
  {
    type: 'live-voice',
    label: 'Live Voice',
    shortLabel: 'Live Voice',
    description: 'Active voice rooms with live speakers and 1-click Join.',
    defaultTitle: 'Live Now in Voice',
    allowMultiple: false,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 10,
    defaultData: () => ({
      hideWhenEmpty: false,
    }),
  },
  {
    type: 'leaderboard',
    label: 'Server Leaderboard',
    shortLabel: 'Leaders',
    description: 'Top members ranked by Level/XP or Stars.',
    defaultTitle: 'Top Contributors',
    allowMultiple: false,
    defaultW: 6,
    defaultH: 5,
    minW: 3,
    minH: 3,
    maxH: 12,
    defaultData: () => ({
      metric: 'xp',
      hideBots: true,
      limit: 8,
    }),
  },
  {
    type: 'faq',
    label: 'FAQ Accordion',
    shortLabel: 'FAQ',
    description: 'Expandable questions and answers for newcomers.',
    defaultTitle: 'FAQ',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 3,
    maxH: 12,
    defaultData: () => ({
      faqItems: [
        {
          id: 'faq_1',
          question: 'How do I get started?',
          answer: 'Jump into the main chat channels or pick your roles from Channels & Roles.',
        },
        {
          id: 'faq_2',
          question: 'Where can I talk to staff?',
          answer: 'Check the Who Runs It section or ping a moderator in general chat.',
        },
      ],
    }),
  },
  {
    type: 'countdown',
    label: 'Event Countdown',
    shortLabel: 'Countdown',
    description: 'Live DD:HH:MM:SS timer for drops, streams, or events.',
    defaultTitle: 'Next Event',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 3,
    minW: 3,
    minH: 2,
    maxH: 6,
    defaultData: () => ({
      eventTitle: 'Community Game Night',
      targetIso: new Date(Date.now() + 72 * 3600 * 1000).toISOString().slice(0, 16),
      ctaLabel: 'Open Channel',
      ctaChannelId: '',
    }),
  },
  {
    type: 'media',
    label: 'Media Showcase',
    shortLabel: 'Media',
    description: 'Featured image, GIF, or banner card with optional link.',
    defaultTitle: 'Featured Showcase',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 2,
    maxH: 12,
    defaultData: () => ({
      mediaUrl: null,
      caption: '',
      fit: 'cover',
      linkUrl: '',
      linkChannelId: '',
    }),
  },
  {
    type: 'rules',
    label: 'Server Rules',
    shortLabel: 'Rules',
    description: 'Clean numbered rules list for your community.',
    defaultTitle: 'Server Rules',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 4,
    minW: 3,
    minH: 3,
    maxH: 12,
    defaultData: () => ({
      ruleItems: [
        'Be respectful and keep chat welcoming for everyone.',
        'No spam, self-promotion, or malicious links.',
        'Keep topics in their matching channels.',
      ],
      requireAck: false,
    }),
  },
  {
    type: 'quick-links',
    label: 'Action Buttons',
    shortLabel: 'Buttons',
    description: 'Row of custom buttons linking to channels, sites, or invites.',
    defaultTitle: 'Quick Links',
    allowMultiple: true,
    defaultW: 6,
    defaultH: 2,
    minW: 3,
    minH: 2,
    maxH: 6,
    defaultData: () => ({
      buttons: [
        {
          id: 'btn_invite',
          label: 'Invite Friends',
          kind: 'invite',
          target: '',
          style: 'primary',
        },
      ],
    }),
  },
];

export const LOBBY_BLOCK_MAP: Record<LobbyBlockType, LobbyBlockDefinition> =
  LOBBY_BLOCK_DEFINITIONS.reduce(
    (acc, def) => {
      acc[def.type] = def;
      return acc;
    },
    {} as Record<LobbyBlockType, LobbyBlockDefinition>,
  );

export function createLobbyBlock(
  type: LobbyBlockType,
  overrides?: Partial<LobbyBlock>,
): LobbyBlock {
  const def = LOBBY_BLOCK_MAP[type];
  const uid = `lby_${type}_${Math.random().toString(36).slice(2, 8)}`;
  return clampLobbyBlock({
    id: overrides?.id || uid,
    type,
    x: overrides?.x ?? 0,
    y: overrides?.y ?? 0,
    w: overrides?.w ?? def.defaultW,
    h: overrides?.h ?? def.defaultH,
    title: overrides?.title ?? def.defaultTitle,
    subtitle: overrides?.subtitle,
    surfaceOverride: overrides?.surfaceOverride ?? 'inherit',
    accentOverride: overrides?.accentOverride ?? null,
    align: overrides?.align ?? 'left',
    data: {
      ...def.defaultData(),
      ...(overrides?.data || {}),
    },
  });
}

export function createTemplateBlocks(
  templateId: 'yapper-classic' | 'bento-command' | 'creator-studio' | 'minimal-portal',
): LobbyBlock[] {
  if (templateId === 'bento-command') {
    return [
      createLobbyBlock('hero', { id: 'lby_hero', x: 0, y: 0, w: 12, h: 5 }),
      createLobbyBlock('custom-text', {
        id: 'lby_pulse',
        x: 0,
        y: 5,
        w: 6,
        h: 4,
        title: 'Live Server Pulse',
        data: {
          body: 'Welcome to **{server}**!\n**{online}** online right now out of **{users}** members · **{staff}** staff · Level **{boosts}** boosts.\n\n{show.staff}',
          fontSize: 'md',
          displayStyle: 'card',
        },
      }),
      createLobbyBlock('online-players', {
        id: 'lby_online',
        x: 6,
        y: 5,
        w: 6,
        h: 4,
        title: 'Players Online',
      }),
      createLobbyBlock('jump-in', {
        id: 'lby_jump',
        x: 0,
        y: 9,
        w: 4,
        h: 4,
        title: 'Jump In',
      }),
      createLobbyBlock('live-voice', {
        id: 'lby_voice',
        x: 4,
        y: 9,
        w: 4,
        h: 4,
        title: 'Live Voice',
      }),
      createLobbyBlock('leaderboard', {
        id: 'lby_leaders',
        x: 8,
        y: 9,
        w: 4,
        h: 4,
        title: 'Top Members',
      }),
    ];
  }

  if (templateId === 'creator-studio') {
    return [
      createLobbyBlock('hero', { id: 'lby_hero', x: 0, y: 0, w: 12, h: 5 }),
      createLobbyBlock('about', { id: 'lby_about', x: 0, y: 5, w: 7, h: 3 }),
      createLobbyBlock('countdown', {
        id: 'lby_countdown',
        x: 7,
        y: 5,
        w: 5,
        h: 3,
        title: 'Next Drop',
      }),
      createLobbyBlock('staff', {
        id: 'lby_staff',
        x: 0,
        y: 8,
        w: 6,
        h: 4,
        title: 'Creators & Staff',
      }),
      createLobbyBlock('faq', { id: 'lby_faq', x: 6, y: 8, w: 6, h: 4 }),
      createLobbyBlock('jump-in', {
        id: 'lby_jump',
        x: 0,
        y: 12,
        w: 12,
        h: 3,
        data: { channelIds: [], columns: 3 },
      }),
    ];
  }

  if (templateId === 'minimal-portal') {
    return [
      createLobbyBlock('hero', { id: 'lby_hero', x: 0, y: 0, w: 12, h: 5 }),
      createLobbyBlock('custom-text', {
        id: 'lby_welcome',
        x: 0,
        y: 5,
        w: 6,
        h: 3,
        title: 'Welcome',
        data: {
          body: 'Glad you are here in **{server}**.\nCurrently **{online}** of **{users}** members are active.',
          fontSize: 'md',
          displayStyle: 'card',
        },
      }),
      createLobbyBlock('jump-in', { id: 'lby_jump', x: 6, y: 5, w: 6, h: 3 }),
    ];
  }

  // yapper-classic default
  return [
    createLobbyBlock('hero', { id: 'lby_hero', x: 0, y: 0, w: 12, h: 5 }),
    createLobbyBlock('staff', { id: 'lby_staff', x: 0, y: 5, w: 7, h: 3 }),
    createLobbyBlock('online-players', {
      id: 'lby_online',
      x: 7,
      y: 5,
      w: 5,
      h: 4,
      title: 'Online Now',
    }),
    createLobbyBlock('about', { id: 'lby_about', x: 0, y: 8, w: 7, h: 3 }),
    createLobbyBlock('live-voice', {
      id: 'lby_voice',
      x: 7,
      y: 9,
      w: 5,
      h: 4,
      title: 'Live Now',
    }),
    createLobbyBlock('faq', { id: 'lby_faq', x: 0, y: 11, w: 7, h: 4 }),
    createLobbyBlock('jump-in', { id: 'lby_jump', x: 0, y: 15, w: 7, h: 4 }),
  ];
}

export const LOBBY_TEMPLATES: Array<{
  id: 'yapper-classic' | 'bento-command' | 'creator-studio' | 'minimal-portal';
  name: string;
  description: string;
  heroVariant: LobbyHeroVariant;
}> = [
  {
    id: 'yapper-classic',
    name: 'Classic Showcase',
    description: 'Centered banner hero with Who Runs It, About, FAQ, Jump In & live sidebars.',
    heroVariant: 'centered',
  },
  {
    id: 'bento-command',
    name: 'Bento Command',
    description: 'Full 12-column live dashboard with Pulse Variables, Online Grid, Voice & Leaders.',
    heroVariant: 'split',
  },
  {
    id: 'creator-studio',
    name: 'Creator Studio',
    description: 'Split hero with About, Countdown Timer, Staff, FAQ & wide channel bar.',
    heroVariant: 'split',
  },
  {
    id: 'minimal-portal',
    name: 'Minimal Portal',
    description: 'Clean focused welcome card with live stats and quick channel links.',
    heroVariant: 'centered',
  },
];

export const DEFAULT_SERVER_LOBBY: ServerLobbyConfig = {
  enabled: false,
  landOnLobbyByDefault: false,
  buttonLabel: 'Lobby',
  look: { ...DEFAULT_LOBBY_LOOK },
  blocks: createTemplateBlocks('yapper-classic'),
};

export function clampLobbyBlock(block: LobbyBlock): LobbyBlock {
  const def = LOBBY_BLOCK_MAP[block.type] ?? LOBBY_BLOCK_DEFINITIONS[0];
  const w = Math.max(def.minW, Math.min(LOBBY_CANVAS_COLS, Math.round(block.w || def.defaultW)));
  const h = Math.max(def.minH, Math.min(def.maxH, Math.round(block.h || def.defaultH)));
  const x = Math.max(0, Math.min(LOBBY_CANVAS_COLS - w, Math.round(block.x || 0)));
  const y = Math.max(0, Math.min(LOBBY_CANVAS_MAX_ROWS - h, Math.round(block.y || 0)));
  return {
    ...block,
    x,
    y,
    w,
    h,
    title: typeof block.title === 'string' ? block.title : def.defaultTitle,
    data: {
      ...def.defaultData(),
      ...(block.data || {}),
    },
  };
}

function blocksOverlap(a: LobbyBlock, b: LobbyBlock): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function resolveLobbyBlockCollisions(
  blocks: LobbyBlock[],
  priorityId?: string,
): LobbyBlock[] {
  const normalized = blocks.map(clampLobbyBlock);
  const placed: LobbyBlock[] = [];
  const ordered = [...normalized].sort((a, b) => {
    if (priorityId) {
      if (a.id === priorityId && b.id !== priorityId) return -1;
      if (b.id === priorityId && a.id !== priorityId) return 1;
    }
    if (a.y !== b.y) return a.y - b.y;
    return a.x - b.x;
  });

  for (const item of ordered) {
    let candidate = { ...item };
    let guard = 0;
    while (placed.some((p) => blocksOverlap(candidate, p)) && guard < LOBBY_CANVAS_MAX_ROWS) {
      candidate = { ...candidate, y: candidate.y + 1 };
      guard += 1;
    }
    placed.push(clampLobbyBlock(candidate));
  }

  return placed.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
}

export function compactLobbyBlocksVertically(blocks: LobbyBlock[]): LobbyBlock[] {
  const ordered = [...blocks.map(clampLobbyBlock)].sort((a, b) =>
    a.y !== b.y ? a.y - b.y : a.x - b.x,
  );
  const placed: LobbyBlock[] = [];
  for (const block of ordered) {
    let targetY = block.y;
    while (targetY > 0) {
      const candidate = { ...block, y: targetY - 1 };
      if (placed.some((p) => blocksOverlap(candidate, p))) break;
      targetY -= 1;
    }
    placed.push({ ...block, y: targetY });
  }
  return placed.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
}

export function findNextLobbySlot(
  blocks: LobbyBlock[],
  w: number,
  h: number,
): { x: number; y: number } {
  const clampedW = Math.max(2, Math.min(LOBBY_CANVAS_COLS, Math.round(w)));
  const clampedH = Math.max(1, Math.min(16, Math.round(h)));
  const maxY = blocks.reduce((m, b) => Math.max(m, b.y + b.h), 0);

  for (let y = 0; y <= maxY + 2; y += 1) {
    for (let x = 0; x <= LOBBY_CANVAS_COLS - clampedW; x += 1) {
      const probe: LobbyBlock = {
        id: '__probe__',
        type: 'custom-text',
        x,
        y,
        w: clampedW,
        h: clampedH,
        title: '',
        data: {},
      };
      if (!blocks.some((b) => blocksOverlap(probe, b))) {
        return { x, y };
      }
    }
  }
  return { x: 0, y: maxY };
}

export function computeSnappedLobbyPlacement(
  rawX: number,
  rawY: number,
  w: number,
  h: number,
  otherBlocks: LobbyBlock[],
): {
  x: number;
  y: number;
  verticalGuides: number[];
  horizontalGuides: number[];
} {
  let x = Math.round(rawX);
  let y = Math.round(rawY);
  const verticalGuides: number[] = [];
  const horizontalGuides: number[] = [];

  const candidateLeftEdges = [0, ...otherBlocks.map((b) => b.x), ...otherBlocks.map((b) => b.x + b.w)];
  for (const edge of candidateLeftEdges) {
    if (Math.abs(rawX - edge) < 0.45) {
      x = edge;
      verticalGuides.push(edge);
      break;
    }
    if (Math.abs(rawX + w - edge) < 0.45) {
      x = edge - w;
      verticalGuides.push(edge);
      break;
    }
  }

  const candidateTopEdges = [0, ...otherBlocks.map((b) => b.y), ...otherBlocks.map((b) => b.y + b.h)];
  for (const edge of candidateTopEdges) {
    if (Math.abs(rawY - edge) < 0.45) {
      y = edge;
      horizontalGuides.push(edge);
      break;
    }
  }

  x = Math.max(0, Math.min(LOBBY_CANVAS_COLS - w, x));
  y = Math.max(0, Math.min(LOBBY_CANVAS_MAX_ROWS - h, y));

  return { x, y, verticalGuides, horizontalGuides };
}

export function normalizeServerLobby(
  raw: Partial<ServerLobbyConfig> | null | undefined,
): ServerLobbyConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_SERVER_LOBBY,
      look: { ...DEFAULT_LOBBY_LOOK },
      blocks: createTemplateBlocks('yapper-classic'),
    };
  }

  const rawLook = (raw.look || {}) as Partial<LobbyLookConfig>;
  const look: LobbyLookConfig = {
    backdropMode:
      rawLook.backdropMode === 'theme' ||
      rawLook.backdropMode === 'banner-blur' ||
      rawLook.backdropMode === 'obsidian' ||
      rawLook.backdropMode === 'mesh' ||
      rawLook.backdropMode === 'custom'
        ? rawLook.backdropMode
        : DEFAULT_LOBBY_LOOK.backdropMode,
    customBgColor:
      typeof rawLook.customBgColor === 'string' && rawLook.customBgColor.trim()
        ? rawLook.customBgColor.trim()
        : DEFAULT_LOBBY_LOOK.customBgColor,
    customBgUrl:
      typeof rawLook.customBgUrl === 'string' && rawLook.customBgUrl.trim()
        ? rawLook.customBgUrl.trim()
        : null,
    customBgOpacity:
      typeof rawLook.customBgOpacity === 'number' && Number.isFinite(rawLook.customBgOpacity)
        ? Math.max(0.05, Math.min(1, rawLook.customBgOpacity))
        : DEFAULT_LOBBY_LOOK.customBgOpacity,
    cardStyle:
      rawLook.cardStyle === 'glass' ||
      rawLook.cardStyle === 'elevated' ||
      rawLook.cardStyle === 'hairline' ||
      rawLook.cardStyle === 'minimal'
        ? rawLook.cardStyle
        : DEFAULT_LOBBY_LOOK.cardStyle,
    cardRadius:
      rawLook.cardRadius === 'sharp' ||
      rawLook.cardRadius === 'balanced' ||
      rawLook.cardRadius === 'rounded'
        ? rawLook.cardRadius
        : DEFAULT_LOBBY_LOOK.cardRadius,
    maxWidth:
      rawLook.maxWidth === 'compact' ||
      rawLook.maxWidth === 'wide' ||
      rawLook.maxWidth === 'full'
        ? rawLook.maxWidth
        : DEFAULT_LOBBY_LOOK.maxWidth,
    heroVariant:
      rawLook.heroVariant === 'centered' ||
      rawLook.heroVariant === 'split' ||
      rawLook.heroVariant === 'minimal'
        ? rawLook.heroVariant
        : DEFAULT_LOBBY_LOOK.heroVariant,
    accentColor:
      typeof rawLook.accentColor === 'string' && rawLook.accentColor.trim()
        ? rawLook.accentColor.trim()
        : DEFAULT_LOBBY_LOOK.accentColor,
    showGridPattern: Boolean(rawLook.showGridPattern),
  };

  const validTypes = new Set<LobbyBlockType>(LOBBY_BLOCK_DEFINITIONS.map((d) => d.type));
  const rawBlocks = Array.isArray(raw.blocks) ? raw.blocks : null;
  const blocks: LobbyBlock[] =
    rawBlocks !== null
      ? rawBlocks
          .filter((b): b is LobbyBlock => Boolean(b && typeof b === 'object' && validTypes.has(b.type)))
          .map((b) => clampLobbyBlock(b))
      : createTemplateBlocks('yapper-classic');

  return JSON.parse(
    JSON.stringify({
      enabled: Boolean(raw.enabled),
      landOnLobbyByDefault: Boolean(raw.landOnLobbyByDefault),
      buttonLabel:
        typeof raw.buttonLabel === 'string' && raw.buttonLabel.trim()
          ? raw.buttonLabel.trim().slice(0, 28)
          : 'Lobby',
      look,
      blocks: rawBlocks !== null ? resolveLobbyBlockCollisions(blocks) : blocks,
    }),
  ) as ServerLobbyConfig;
}

export type LobbyRichToken =
  | { kind: 'text'; value: string }
  | { kind: 'var'; name: string; raw: string }
  | { kind: 'role-count'; roleQuery: string; raw: string }
  | { kind: 'show-role'; roleQuery: string; raw: string }
  | { kind: 'show-staff'; raw: string }
  | { kind: 'show-online'; raw: string };

/**
 * Parses rich text containing live lobby variables such as:
 * - {users}, {online}, {offline}, {staff}, {boosts}, {channels}, {server}, {server.description}, {date}, {time}
 * - {role:Role Name} or {role:{Role Name}}
 * - {show.roles (Role Name)} or {show.roles(Role Name)} or {show.roles:Role Name} or {show.roles {Role Name}}
 * - {show.staff} / {show.online}
 */
export function tokenizeLobbyRichText(input: string): LobbyRichToken[] {
  if (!input) return [];
  const tokens: LobbyRichToken[] = [];
  // Matches:
  // 1. {show.roles (...)} / {show.role (...)} / {show.roles:...} / {show.roles {...}}
  // 2. {role:{...}} / {role:...} / {role (...)}
  // 3. {simple_var}
  const regex =
    /\{show\.roles?\s*(?:\(([^)]+)\)|\{([^}]+)\}|:\s*([^}]+))\}|\{roles?\s*(?:\{([^}]+)\}|\(([^)]+)\)|:\s*([^}]+))\}|\{([a-zA-Z0-9_.-]+)\}/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    const showRoleQuery = match[1] ?? match[2] ?? match[3];
    const countRoleQuery = match[4] ?? match[5] ?? match[6];
    const simpleVar = match[7];

    if (showRoleQuery !== undefined) {
      tokens.push({
        kind: 'show-role',
        roleQuery: showRoleQuery.trim(),
        raw,
      });
    } else if (countRoleQuery !== undefined) {
      tokens.push({
        kind: 'role-count',
        roleQuery: countRoleQuery.trim(),
        raw,
      });
    } else if (simpleVar !== undefined) {
      const lower = simpleVar.toLowerCase();
      if (lower === 'show.staff') {
        tokens.push({ kind: 'show-staff', raw });
      } else if (lower === 'show.online' || lower === 'show.players') {
        tokens.push({ kind: 'show-online', raw });
      } else {
        tokens.push({ kind: 'var', name: lower, raw });
      }
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ kind: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}
