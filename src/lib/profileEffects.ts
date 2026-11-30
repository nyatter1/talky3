import rawCatalog from '../data/yapperProfileEffects.json';

export interface RawEffectLayer {
  src: string;
  loop: boolean;
  duration: number;
  start: number;
  loopDelay: number;
  zIndex: number;
  position?: {
    x?: number;
    y?: number;
  };
  randomizedSources?: Array<string | { src: string }>;
}

export interface RawProfileEffectItem {
  type: number;
  sku_id: string;
  title: string;
  description: string;
  accessibilityLabel?: string;
  animationType?: number;
  thumbnailPreviewSrc?: string;
  reducedMotionSrc?: string;
  effects: RawEffectLayer[];
}

export interface RawProfileEffectProduct {
  sku_id: string;
  product_id: string;
  name: string;
  category_name: string;
  summary: string;
  items: RawProfileEffectItem[];
  type: number;
}

export const PROFILE_EFFECTS: RawProfileEffectProduct[] =
  rawCatalog as RawProfileEffectProduct[];

export function getProfileEffectById(
  skuId: string | null | undefined,
): RawProfileEffectProduct | null {
  if (!skuId) return null;
  return PROFILE_EFFECTS.find((e) => e.sku_id === skuId) ?? null;
}
