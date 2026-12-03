import rawCatalog from '../data/yapperProfileEffects.json';
import {
  getCachedCustomAccessoryById,
  type CustomAccessoryRecord,
} from './customAccessoryRegistry';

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

const PROFILE_EFFECT_BY_ID = new Map<string, RawProfileEffectProduct>(
  PROFILE_EFFECTS.map((e) => [e.sku_id, e]),
);

export function customAccessoryToEffectProduct(
  rec: CustomAccessoryRecord,
): RawProfileEffectProduct {
  return {
    sku_id: rec.id,
    product_id: rec.id,
    name: rec.name,
    category_name: rec.category || 'Community',
    summary: rec.description || '',
    type: 1,
    items: [
      {
        type: 1,
        sku_id: rec.id,
        title: rec.name,
        description: rec.description || '',
        thumbnailPreviewSrc: rec.assetUrl,
        reducedMotionSrc: rec.assetUrl,
        effects: [
          {
            src: rec.assetUrl,
            loop: true,
            duration: 4500,
            start: 0,
            loopDelay: 0,
            zIndex: 100,
            position: { x: 0, y: 0 },
          },
        ],
      },
    ],
  };
}

export function getProfileEffectById(
  skuId: string | null | undefined,
): RawProfileEffectProduct | null {
  if (!skuId) return null;
  const staticFound = PROFILE_EFFECT_BY_ID.get(skuId);
  if (staticFound) return staticFound;
  const custom = getCachedCustomAccessoryById(skuId);
  if (custom && custom.kind === 'profile-effect' && custom.status === 'approved') {
    return customAccessoryToEffectProduct(custom);
  }
  return null;
}
