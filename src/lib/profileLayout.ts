export type ProfileLayoutMode = 'new' | 'discord' | 'custom';

export type ProfileBlockType =
  | 'banner'
  | 'avatar'
  | 'identity'
  | 'status'
  | 'bio'
  | 'badges'
  | 'ranks'
  | 'roles'
  | 'links'
  | 'music'
  | 'gallery'
  | 'widgets'
  | 'meta';

export interface CustomProfileBlock {
  id: string;
  type: ProfileBlockType;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CustomProfileLayout {
  cols: 12;
  blocks: CustomProfileBlock[];
}

export interface ProfileBlockDefinition {
  type: ProfileBlockType;
  label: string;
  shortLabel: string;
  description: string;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
  maxH: number;
}

export const PROFILE_CANVAS_COLS = 12;
export const PROFILE_CANVAS_MAX_ROWS = 48;

export const PROFILE_BLOCK_DEFINITIONS: ProfileBlockDefinition[] = [
  {
    type: 'banner',
    label: 'Banner',
    shortLabel: 'Banner',
    description: 'Header banner image or gradient wave',
    defaultW: 12,
    defaultH: 3,
    minW: 4,
    minH: 2,
    maxH: 6,
  },
  {
    type: 'avatar',
    label: 'PFP / Avatar',
    shortLabel: 'PFP',
    description: 'Profile picture, decoration & status dot',
    defaultW: 3,
    defaultH: 3,
    minW: 2,
    minH: 2,
    maxH: 5,
  },
  {
    type: 'identity',
    label: 'Name & Username',
    shortLabel: 'Name',
    description: 'Display name, @handle, pronouns & actions',
    defaultW: 9,
    defaultH: 2,
    minW: 4,
    minH: 2,
    maxH: 4,
  },
  {
    type: 'status',
    label: 'Status',
    shortLabel: 'Status',
    description: 'Online presence & custom status bubble',
    defaultW: 9,
    defaultH: 1,
    minW: 3,
    minH: 1,
    maxH: 3,
  },
  {
    type: 'bio',
    label: 'About Me / Bio',
    shortLabel: 'Bio',
    description: 'Personal bio text and Spotify embeds',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    maxH: 7,
  },
  {
    type: 'roles',
    label: 'Roles',
    shortLabel: 'Roles',
    description: 'Server roles list & quick role picker',
    defaultW: 6,
    defaultH: 3,
    minW: 3,
    minH: 2,
    maxH: 6,
  },
  {
    type: 'badges',
    label: 'Badges',
    shortLabel: 'Badges',
    description: 'Verified check, bot tag & equipped badges',
    defaultW: 6,
    defaultH: 2,
    minW: 3,
    minH: 1,
    maxH: 4,
  },
  {
    type: 'ranks',
    label: 'Ranks',
    shortLabel: 'Ranks',
    description: 'Global / staff rank badge',
    defaultW: 6,
    defaultH: 2,
    minW: 3,
    minH: 1,
    maxH: 4,
  },
  {
    type: 'links',
    label: 'Links',
    shortLabel: 'Links',
    description: 'Social & external profile links',
    defaultW: 6,
    defaultH: 2,
    minW: 3,
    minH: 2,
    maxH: 5,
  },
  {
    type: 'music',
    label: 'Profile Music',
    shortLabel: 'Music',
    description: 'Audio track player & volume controls',
    defaultW: 6,
    defaultH: 2,
    minW: 4,
    minH: 2,
    maxH: 4,
  },
  {
    type: 'gallery',
    label: 'Gallery',
    shortLabel: 'Gallery',
    description: 'Photo showcase grid & lightbox',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    maxH: 6,
  },
  {
    type: 'widgets',
    label: 'Custom Widgets',
    shortLabel: 'Widgets',
    description: 'Notes, stats, favorites & progress bars',
    defaultW: 6,
    defaultH: 3,
    minW: 4,
    minH: 2,
    maxH: 8,
  },
  {
    type: 'meta',
    label: 'Member Info',
    shortLabel: 'Member Info',
    description: 'Member since date & profile view count',
    defaultW: 6,
    defaultH: 2,
    minW: 3,
    minH: 1,
    maxH: 4,
  },
];

export const PROFILE_BLOCK_MAP: Record<ProfileBlockType, ProfileBlockDefinition> =
  PROFILE_BLOCK_DEFINITIONS.reduce(
    (acc, def) => {
      acc[def.type] = def;
      return acc;
    },
    {} as Record<ProfileBlockType, ProfileBlockDefinition>,
  );

export const VALID_PROFILE_BLOCK_TYPES = new Set<ProfileBlockType>(
  PROFILE_BLOCK_DEFINITIONS.map((d) => d.type),
);

export function normalizeProfileLayoutMode(val: unknown): ProfileLayoutMode {
  if (val === 'discord' || val === 'custom' || val === 'new') {
    return val;
  }
  return 'new';
}

export function createDefaultCustomBlocks(): CustomProfileBlock[] {
  return [
    { id: 'blk_banner', type: 'banner', x: 0, y: 0, w: 12, h: 3 },
    { id: 'blk_avatar', type: 'avatar', x: 0, y: 3, w: 3, h: 3 },
    { id: 'blk_identity', type: 'identity', x: 3, y: 3, w: 9, h: 2 },
    { id: 'blk_status', type: 'status', x: 3, y: 5, w: 9, h: 1 },
    { id: 'blk_bio', type: 'bio', x: 0, y: 6, w: 6, h: 3 },
    { id: 'blk_roles', type: 'roles', x: 6, y: 6, w: 6, h: 3 },
    { id: 'blk_badges', type: 'badges', x: 0, y: 9, w: 6, h: 2 },
    { id: 'blk_ranks', type: 'ranks', x: 6, y: 9, w: 6, h: 2 },
    { id: 'blk_links', type: 'links', x: 0, y: 11, w: 6, h: 2 },
    { id: 'blk_music', type: 'music', x: 6, y: 11, w: 6, h: 2 },
    { id: 'blk_gallery', type: 'gallery', x: 0, y: 13, w: 6, h: 3 },
    { id: 'blk_meta', type: 'meta', x: 6, y: 13, w: 6, h: 3 },
  ];
}

export function createDiscordStarterBlocks(): CustomProfileBlock[] {
  return [
    { id: 'blk_banner', type: 'banner', x: 0, y: 0, w: 12, h: 3 },
    { id: 'blk_avatar', type: 'avatar', x: 0, y: 3, w: 3, h: 3 },
    { id: 'blk_status', type: 'status', x: 3, y: 3, w: 9, h: 1 },
    { id: 'blk_identity', type: 'identity', x: 3, y: 4, w: 9, h: 2 },
    { id: 'blk_badges', type: 'badges', x: 0, y: 6, w: 7, h: 2 },
    { id: 'blk_ranks', type: 'ranks', x: 7, y: 6, w: 5, h: 2 },
    { id: 'blk_bio', type: 'bio', x: 0, y: 8, w: 12, h: 3 },
    { id: 'blk_roles', type: 'roles', x: 0, y: 11, w: 12, h: 2 },
    { id: 'blk_links', type: 'links', x: 0, y: 13, w: 12, h: 2 },
    { id: 'blk_meta', type: 'meta', x: 0, y: 15, w: 12, h: 2 },
  ];
}

export function createMinimalStarterBlocks(): CustomProfileBlock[] {
  return [
    { id: 'blk_banner', type: 'banner', x: 0, y: 0, w: 12, h: 3 },
    { id: 'blk_avatar', type: 'avatar', x: 0, y: 3, w: 3, h: 3 },
    { id: 'blk_identity', type: 'identity', x: 3, y: 3, w: 9, h: 3 },
    { id: 'blk_bio', type: 'bio', x: 0, y: 6, w: 12, h: 3 },
    { id: 'blk_links', type: 'links', x: 0, y: 9, w: 6, h: 2 },
    { id: 'blk_roles', type: 'roles', x: 6, y: 9, w: 6, h: 2 },
  ];
}

export function createDefaultCustomLayout(): CustomProfileLayout {
  return {
    cols: PROFILE_CANVAS_COLS,
    blocks: createDefaultCustomBlocks(),
  };
}

export function blocksOverlap(a: CustomProfileBlock, b: CustomProfileBlock): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function clampBlock(block: CustomProfileBlock): CustomProfileBlock {
  const def = PROFILE_BLOCK_MAP[block.type];
  const minW = def?.minW ?? 2;
  const minH = def?.minH ?? 1;
  const maxH = def?.maxH ?? 8;
  const w = Math.max(minW, Math.min(PROFILE_CANVAS_COLS, Math.round(block.w)));
  const h = Math.max(minH, Math.min(maxH, Math.round(block.h)));
  const x = Math.max(0, Math.min(PROFILE_CANVAS_COLS - w, Math.round(block.x)));
  const y = Math.max(0, Math.min(PROFILE_CANVAS_MAX_ROWS - h, Math.round(block.y)));
  return {
    id: block.id || `blk_${block.type}`,
    type: block.type,
    x,
    y,
    w,
    h,
  };
}

export function resolveBlockCollisions(
  blocks: CustomProfileBlock[],
  priorityId?: string,
): CustomProfileBlock[] {
  const cloned = blocks.map(clampBlock);
  cloned.sort((a, b) => {
    if (priorityId) {
      if (a.id === priorityId) return -1;
      if (b.id === priorityId) return 1;
    }
    return a.y - b.y || a.x - b.x;
  });

  const placed: CustomProfileBlock[] = [];
  for (const item of cloned) {
    let candidate = { ...item };
    let safety = 0;
    while (safety < 120) {
      const collision = placed.find((other) => blocksOverlap(candidate, other));
      if (!collision) break;
      candidate = {
        ...candidate,
        y: collision.y + collision.h,
      };
      safety++;
    }
    placed.push(candidate);
  }

  return sortBlocksReadingOrder(placed);
}

export function sortBlocksReadingOrder(blocks: CustomProfileBlock[]): CustomProfileBlock[] {
  return [...blocks].sort((a, b) => a.y - b.y || a.x - b.x);
}

export function compactBlocksVertically(blocks: CustomProfileBlock[]): CustomProfileBlock[] {
  const sorted = sortBlocksReadingOrder(blocks).map(clampBlock);
  const placed: CustomProfileBlock[] = [];

  for (const block of sorted) {
    let y = 0;
    while (y < PROFILE_CANVAS_MAX_ROWS) {
      const probe = { ...block, y };
      const collides = placed.some((other) => blocksOverlap(probe, other));
      if (!collides) {
        placed.push(probe);
        break;
      }
      y++;
    }
  }

  return sortBlocksReadingOrder(placed);
}

export function findNextAvailableSlot(
  blocks: CustomProfileBlock[],
  w: number,
  h: number,
): { x: number; y: number } {
  const safeW = Math.max(2, Math.min(PROFILE_CANVAS_COLS, Math.round(w)));
  const safeH = Math.max(1, Math.min(8, Math.round(h)));

  for (let y = 0; y < PROFILE_CANVAS_MAX_ROWS; y++) {
    for (let x = 0; x <= PROFILE_CANVAS_COLS - safeW; x++) {
      const probe: CustomProfileBlock = {
        id: '__probe__',
        type: 'bio',
        x,
        y,
        w: safeW,
        h: safeH,
      };
      if (!blocks.some((other) => blocksOverlap(probe, other))) {
        return { x, y };
      }
    }
  }

  const maxY = blocks.reduce((max, b) => Math.max(max, b.y + b.h), 0);
  return { x: 0, y: maxY };
}

export interface SnapGuideResult {
  x: number;
  y: number;
  verticalGuides: number[];
  horizontalGuides: number[];
}

export function computeSnappedPlacement(
  candidateX: number,
  candidateY: number,
  w: number,
  h: number,
  otherBlocks: CustomProfileBlock[],
): SnapGuideResult {
  let x = Math.max(0, Math.min(PROFILE_CANVAS_COLS - w, Math.round(candidateX)));
  let y = Math.max(0, Math.min(PROFILE_CANVAS_MAX_ROWS - h, Math.round(candidateY)));

  const xTargets = new Set<number>([0, 6, 12]);
  const yTargets = new Set<number>([0]);
  for (const other of otherBlocks) {
    xTargets.add(other.x);
    xTargets.add(other.x + other.w);
    yTargets.add(other.y);
    yTargets.add(other.y + other.h);
  }

  // Magnetic pull within 1 column/row only if fractional candidate was closer to a neighbor edge
  if (Math.abs(candidateX - x) <= 0.65) {
    for (const target of xTargets) {
      if (Math.abs(candidateX - target) <= 0.55 && target <= PROFILE_CANVAS_COLS - w) {
        x = target;
        break;
      }
      if (Math.abs(candidateX + w - target) <= 0.55 && target - w >= 0) {
        x = target - w;
        break;
      }
    }
  }

  if (Math.abs(candidateY - y) <= 0.65) {
    for (const target of yTargets) {
      if (Math.abs(candidateY - target) <= 0.55 && target >= 0) {
        y = target;
        break;
      }
      if (Math.abs(candidateY + h - target) <= 0.55 && target - h >= 0) {
        y = target - h;
        break;
      }
    }
  }

  const verticalGuides: number[] = [];
  if (xTargets.has(x)) verticalGuides.push(x);
  if (xTargets.has(x + w) && !verticalGuides.includes(x + w)) verticalGuides.push(x + w);

  const horizontalGuides: number[] = [];
  if (yTargets.has(y)) horizontalGuides.push(y);
  if (yTargets.has(y + h) && !horizontalGuides.includes(y + h)) horizontalGuides.push(y + h);

  return { x, y, verticalGuides, horizontalGuides };
}

export function normalizeCustomProfileLayout(
  raw: unknown,
): CustomProfileLayout | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { blocks?: unknown };
  const rawList = Array.isArray(obj.blocks)
    ? obj.blocks
    : obj.blocks && typeof obj.blocks === 'object'
      ? Object.values(obj.blocks as Record<string, unknown>)
      : null;

  if (!rawList) return null;

  const seenTypes = new Set<ProfileBlockType>();
  const cleanBlocks: CustomProfileBlock[] = [];

  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as Partial<CustomProfileBlock>;
    if (
      typeof candidate.type !== 'string' ||
      !VALID_PROFILE_BLOCK_TYPES.has(candidate.type as ProfileBlockType)
    ) {
      continue;
    }
    const type = candidate.type as ProfileBlockType;
    if (seenTypes.has(type)) continue;
    seenTypes.add(type);

    const def = PROFILE_BLOCK_MAP[type];
    const w =
      typeof candidate.w === 'number' && Number.isFinite(candidate.w)
        ? candidate.w
        : def.defaultW;
    const h =
      typeof candidate.h === 'number' && Number.isFinite(candidate.h)
        ? candidate.h
        : def.defaultH;
    const x =
      typeof candidate.x === 'number' && Number.isFinite(candidate.x) ? candidate.x : 0;
    const y =
      typeof candidate.y === 'number' && Number.isFinite(candidate.y) ? candidate.y : 0;

    cleanBlocks.push(
      clampBlock({
        id:
          typeof candidate.id === 'string' && candidate.id.trim()
            ? candidate.id.trim().slice(0, 48)
            : `blk_${type}`,
        type,
        x,
        y,
        w,
        h,
      }),
    );
  }

  return {
    cols: PROFILE_CANVAS_COLS,
    blocks: resolveBlockCollisions(cleanBlocks),
  };
}
