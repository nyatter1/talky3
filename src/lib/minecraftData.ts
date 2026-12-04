export interface McItem {
  id: number;
  name: string;
  displayName: string;
  iconUrl: string;
}

export interface McRecipe {
  resultId: number;
  count: number;
  inShape?: Array<Array<number | null>>;
  ingredients?: number[];
}

export interface McPuzzlePayload {
  target: McItem;
  targetVariants: Array<Array<number | null>>;
  filledCount: number;
  distinctCount: number;
  itemsById?: Record<number, McItem>;
  recipes?: McRecipe[];
  totalItemsCount?: number;
  totalRecipesCount?: number;
}

interface McItemRaw {
  id: number;
  name: string;
  displayName: string;
}

interface McRecipeRaw {
  inShape?: Array<Array<number | null>>;
  ingredients?: number[];
  result?: { id: number; count?: number };
}

interface BrowserMcDataset {
  items: McItem[];
  itemsById: Record<number, McItem>;
  recipes: McRecipe[];
  recipesByResult: Record<number, McRecipe[]>;
  puzzleCandidates: number[];
}

const REPETITIVE_DYE_PREFIXES = [
  'orange_',
  'magenta_',
  'light_blue_',
  'yellow_',
  'lime_',
  'pink_',
  'gray_',
  'light_gray_',
  'cyan_',
  'purple_',
  'blue_',
  'brown_',
  'green_',
  'black_',
];

const REPETITIVE_WOOD_PREFIXES = [
  'spruce_',
  'birch_',
  'jungle_',
  'acacia_',
  'dark_oak_',
  'mangrove_',
  'cherry_',
  'bamboo_',
  'crimson_',
  'warped_',
  'pale_oak_',
];

const ONLINE_DATASET_MIRRORS = [
  {
    items:
      'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.21.4/items.json',
    recipes:
      'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.21.4/recipes.json',
  },
  {
    items:
      'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.21.4/items.json',
    recipes:
      'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.21.4/recipes.json',
  },
  {
    items:
      'https://unpkg.com/minecraft-data/minecraft-data/data/pc/1.21.4/items.json',
    recipes:
      'https://unpkg.com/minecraft-data/minecraft-data/data/pc/1.21.4/recipes.json',
  },
  {
    items:
      'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.20/items.json',
    recipes:
      'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.20/recipes.json',
  },
];

let browserDatasetCache: BrowserMcDataset | null = null;
let browserDatasetPromise: Promise<BrowserMcDataset> | null = null;
let backendApiAvailable: boolean | null = null;

export function getMinecraftIconCandidates(
  item: Pick<McItem, 'name' | 'displayName' | 'iconUrl'>,
): string[] {
  const wikiSlug = encodeURIComponent(
    (item.displayName || item.name).replace(/\s+/g, '_'),
  );
  const cleanId = encodeURIComponent(
    item.name || item.displayName.toLowerCase().replace(/\s+/g, '_'),
  );

  const directUrls = [
    `https://minecraft.wiki/images/Invicon_${wikiSlug}.png`,
    `https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-assets@master/data/1.21.4/items/${cleanId}.png`,
    `https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-assets@master/data/1.21.4/blocks/${cleanId}.png`,
    `https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-assets@master/data/1.21.4/blocks/${cleanId}_front.png`,
    `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/items/${cleanId}.png`,
    `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/blocks/${cleanId}.png`,
  ];

  const list =
    backendApiAvailable !== false && item.iconUrl?.startsWith('/api/')
      ? [item.iconUrl, ...directUrls]
      : [...directUrls, ...(item.iconUrl ? [item.iconUrl] : [])];

  return Array.from(new Set(list));
}

function makeDirectIconUrl(item: { name: string; displayName: string }): string {
  const wikiSlug = encodeURIComponent(
    (item.displayName || item.name).replace(/\s+/g, '_'),
  );
  return `https://minecraft.wiki/images/Invicon_${wikiSlug}.png`;
}

function isGoodPuzzleTargetItem(
  item: McItem,
  shapedRecipes: McRecipe[],
): boolean {
  if (!item || item.id <= 0 || item.name === 'air') return false;
  if (shapedRecipes.length === 0) return false;
  const first = shapedRecipes[0];
  const filledSlots = (first.inShape || [])
    .flat()
    .filter((v) => typeof v === 'number' && v > 0);
  if (filledSlots.length < 2) return false;
  const lower = item.name.toLowerCase();
  if (lower.startsWith('waxed_')) return false;
  if (lower.endsWith('_dye')) return false;
  if (
    lower.includes('carpet') ||
    lower.includes('terracotta') ||
    lower.includes('concrete_powder')
  ) {
    return false;
  }
  if (REPETITIVE_DYE_PREFIXES.some((p) => lower.startsWith(p))) return false;
  if (
    REPETITIVE_WOOD_PREFIXES.some((p) => lower.startsWith(p)) &&
    (lower.endsWith('_button') ||
      lower.endsWith('_pressure_plate') ||
      lower.endsWith('_trapdoor') ||
      lower.endsWith('_fence') ||
      lower.endsWith('_fence_gate') ||
      lower.endsWith('_stairs') ||
      lower.endsWith('_slab') ||
      lower.endsWith('_door') ||
      lower.endsWith('_sign') ||
      lower.endsWith('_hanging_sign') ||
      lower.endsWith('_boat') ||
      lower.endsWith('_chest_boat'))
  ) {
    return false;
  }
  return true;
}

function expandShapeTo3x3Variants(
  shape: Array<Array<number | null>>,
): Array<Array<number | null>> {
  const rows = shape.length;
  const cols = Math.max(0, ...shape.map((r) => r.length));
  if (rows === 0 || cols === 0 || rows > 3 || cols > 3) return [];
  const out: Array<Array<number | null>> = [];
  for (let rowOff = 0; rowOff <= 3 - rows; rowOff += 1) {
    for (let colOff = 0; colOff <= 3 - cols; colOff += 1) {
      const grid: Array<number | null> = Array(9).fill(null);
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const val = shape[r]?.[c] ?? null;
          if (typeof val === 'number' && val > 0) {
            grid[(rowOff + r) * 3 + (colOff + c)] = val;
          }
        }
      }
      out.push(grid);
    }
  }
  return out;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 12_000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const looksJson =
      contentType.includes('application/json') ||
      rawText.trimStart().startsWith('{') ||
      rawText.trimStart().startsWith('[');
    if (!looksJson) {
      throw new Error('Non-JSON response received');
    }
    return JSON.parse(rawText) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function loadBrowserMinecraftDataset(): Promise<BrowserMcDataset> {
  if (browserDatasetCache) return browserDatasetCache;
  if (browserDatasetPromise) return browserDatasetPromise;

  browserDatasetPromise = (async () => {
    let rawItems: McItemRaw[] | null = null;
    let rawRecipes: Record<string, McRecipeRaw[]> | null = null;
    let lastError: unknown = null;

    for (const mirror of ONLINE_DATASET_MIRRORS) {
      try {
        const [itemsJson, recipesJson] = await Promise.all([
          fetchJsonWithTimeout<McItemRaw[]>(mirror.items, 22_000),
          fetchJsonWithTimeout<Record<string, McRecipeRaw[]>>(
            mirror.recipes,
            25_000,
          ),
        ]);
        if (Array.isArray(itemsJson) && recipesJson && typeof recipesJson === 'object') {
          rawItems = itemsJson;
          rawRecipes = recipesJson;
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (!rawItems || !rawRecipes) {
      const msg =
        lastError instanceof Error && lastError.message
          ? `Could not load online Minecraft crafting data (${lastError.message}).`
          : 'Could not load online Minecraft crafting data.';
      throw new Error(msg);
    }

    const items: McItem[] = [];
    const itemsById: Record<number, McItem> = {};
    for (const it of rawItems) {
      if (!it || it.id === 0 || it.name === 'air') continue;
      const compact: McItem = {
        id: it.id,
        name: it.name,
        displayName: it.displayName || it.name,
        iconUrl: makeDirectIconUrl({
          name: it.name,
          displayName: it.displayName || it.name,
        }),
      };
      items.push(compact);
      itemsById[compact.id] = compact;
    }

    const recipes: McRecipe[] = [];
    const recipesByResult: Record<number, McRecipe[]> = {};
    for (const [resultKey, list] of Object.entries(rawRecipes)) {
      const resultId = Number(resultKey);
      if (!itemsById[resultId] || !Array.isArray(list)) continue;
      for (const rec of list) {
        if (!rec) continue;
        const count = Math.max(1, Number(rec.result?.count || 1));
        if (Array.isArray(rec.inShape) && rec.inShape.length > 0) {
          const compactRec: McRecipe = {
            resultId,
            count,
            inShape: rec.inShape,
          };
          recipes.push(compactRec);
          if (!recipesByResult[resultId]) recipesByResult[resultId] = [];
          recipesByResult[resultId].push(compactRec);
        } else if (Array.isArray(rec.ingredients) && rec.ingredients.length > 0) {
          const compactRec: McRecipe = {
            resultId,
            count,
            ingredients: rec.ingredients,
          };
          recipes.push(compactRec);
          if (!recipesByResult[resultId]) recipesByResult[resultId] = [];
          recipesByResult[resultId].push(compactRec);
        }
      }
    }

    const puzzleCandidates: number[] = [];
    for (const [idStr, recList] of Object.entries(recipesByResult)) {
      const item = itemsById[Number(idStr)];
      if (!item) continue;
      const shaped = recList.filter((r) => Array.isArray(r.inShape));
      if (isGoodPuzzleTargetItem(item, shaped)) {
        puzzleCandidates.push(item.id);
      }
    }

    browserDatasetCache = {
      items,
      itemsById,
      recipes,
      recipesByResult,
      puzzleCandidates,
    };
    return browserDatasetCache;
  })().finally(() => {
    browserDatasetPromise = null;
  });

  return browserDatasetPromise;
}

export async function fetchMinecraftPuzzle(
  excludeId?: number,
  includeCatalogMeta = true,
): Promise<McPuzzlePayload> {
  try {
    const params = new URLSearchParams();
    if (excludeId) params.set('excludeId', String(excludeId));
    if (!includeCatalogMeta) params.set('meta', '0');

    const data = await fetchJsonWithTimeout<McPuzzlePayload>(
      `/api/minecraft/puzzle?${params.toString()}`,
      18_000,
    );
    if (data && data.target && Array.isArray(data.targetVariants)) {
      backendApiAvailable = true;
      return data;
    }
  } catch {
    backendApiAvailable = false;
  }

  const data = await loadBrowserMinecraftDataset();
  const pool = data.puzzleCandidates.filter((id) => id !== excludeId);
  const chosenPool = pool.length > 0 ? pool : data.puzzleCandidates;
  const targetId = chosenPool[Math.floor(Math.random() * chosenPool.length)];
  const targetItem = data.itemsById[targetId];
  const targetRecs = (data.recipesByResult[targetId] || []).filter((r) =>
    Array.isArray(r.inShape),
  );

  const seenPatterns = new Set<string>();
  const targetVariants: Array<Array<number | null>> = [];
  for (const rec of targetRecs) {
    if (!rec.inShape) continue;
    for (const grid of expandShapeTo3x3Variants(rec.inShape)) {
      const key = grid.map((v) => v ?? 0).join(',');
      if (seenPatterns.has(key)) continue;
      seenPatterns.add(key);
      targetVariants.push(grid);
    }
  }

  const primaryVariant = targetVariants[0] || Array(9).fill(null);
  const filledCount = primaryVariant.filter((v) => typeof v === 'number').length;
  const distinctCount = new Set(
    primaryVariant.filter((v): v is number => typeof v === 'number'),
  ).size;

  return {
    target: targetItem,
    targetVariants: targetVariants.slice(0, 48),
    filledCount,
    distinctCount,
    ...(includeCatalogMeta
      ? {
          itemsById: data.itemsById,
          recipes: data.recipes,
          totalItemsCount: data.items.length,
          totalRecipesCount: data.recipes.length,
        }
      : {}),
  };
}

export async function searchMinecraftItems(
  query: string,
  limit = 36,
): Promise<McItem[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  if (backendApiAvailable !== false) {
    try {
      const json = await fetchJsonWithTimeout<{ results?: McItem[] }>(
        `/api/minecraft/search?q=${encodeURIComponent(q)}&limit=${limit}`,
        6_000,
      );
      if (Array.isArray(json.results)) {
        backendApiAvailable = true;
        return json.results;
      }
    } catch {
      backendApiAvailable = false;
    }
  }

  const data = await loadBrowserMinecraftDataset();
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: McItem; rank: number }> = [];

  for (const item of data.items) {
    const disp = item.displayName.toLowerCase();
    const slug = item.name.toLowerCase().replace(/_/g, ' ');
    if (!tokens.every((tok) => disp.includes(tok) || slug.includes(tok))) {
      continue;
    }
    let rank = 2;
    if (disp === q || slug === q) rank = 0;
    else if (disp.startsWith(q) || slug.startsWith(q)) rank = 1;
    scored.push({ item, rank });
  }

  scored.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    if (a.item.displayName.length !== b.item.displayName.length) {
      return a.item.displayName.length - b.item.displayName.length;
    }
    return a.item.displayName.localeCompare(b.item.displayName);
  });

  return scored.slice(0, limit).map((s) => s.item);
}
