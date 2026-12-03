import rawDecorations from '../data/yapperAvatarDecorations.json';
import rawFrames from '../data/yapperProfileFrames.json';
import {
  getCachedCustomAccessoryById,
  isDirectAssetUrl,
  type CustomAccessoryRecord,
} from './customAccessoryRegistry';

export interface RawAvatarDecorationItem {
  type: number;
  sku_id: string;
  asset: string;
  label?: string;
}

export interface RawAvatarDecorationProduct {
  sku_id: string;
  product_id: string;
  name: string;
  category_name: string;
  summary: string;
  items: RawAvatarDecorationItem[];
  type: number;
}

export interface RawProfileFrameLayer {
  id: string;
  type: string; // 'border' | 'staple' | 'rail' | etc.
  order: 'front' | 'back' | string;
  anchor: 'top' | 'bottom' | 'center' | string;
  responsive?: boolean;
}

export interface RawProfileFrameItem {
  type: number;
  sku_id: string;
  label?: string;
  layers: RawProfileFrameLayer[];
  inner_width?: number;
  overflow_top?: number;
  overflow_bottom?: number;
  overflow_horizontal?: number;
}

export interface RawProfileFrameProduct {
  sku_id: string;
  product_id: string;
  name: string;
  category_name: string;
  summary: string;
  items: RawProfileFrameItem[];
  type: number;
}

const CHRISTMAS_PROFILE_FRAMES: RawProfileFrameProduct[] = [
  {
    sku_id: 'christmas_holly_wreath',
    product_id: 'christmas_holly_wreath',
    name: 'Holly & Pine Wreath',
    category_name: 'Christmas & Winter',
    summary: 'Evergreen pine boughs woven with crimson holly berries and warm gold trim.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_holly_wreath',
        inner_width: 340,
        overflow_top: 12,
        overflow_bottom: 12,
        overflow_horizontal: 12,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_wreath', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
  {
    sku_id: 'christmas_candy_cane',
    product_id: 'christmas_candy_cane',
    name: 'Peppermint Candy Cane',
    category_name: 'Christmas & Winter',
    summary: 'Frosted peppermint candy-cane striped frame with sugar sparkle.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_candy_cane',
        inner_width: 340,
        overflow_top: 10,
        overflow_bottom: 10,
        overflow_horizontal: 10,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_cane', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
  {
    sku_id: 'christmas_fairy_lights',
    product_id: 'christmas_fairy_lights',
    name: 'String Lights Garland',
    category_name: 'Christmas & Winter',
    summary: 'Twinkling warm Christmas bulbs draped across the top and bottom borders.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_fairy_lights',
        inner_width: 340,
        overflow_top: 14,
        overflow_bottom: 14,
        overflow_horizontal: 12,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_lights', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
  {
    sku_id: 'christmas_ice_crystal',
    product_id: 'christmas_ice_crystal',
    name: 'Arctic Ice Crystal',
    category_name: 'Christmas & Winter',
    summary: 'Glacier-frosted icy border framed with sharp six-point snowflake crystals.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_ice_crystal',
        inner_width: 340,
        overflow_top: 12,
        overflow_bottom: 12,
        overflow_horizontal: 12,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_ice', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
  {
    sku_id: 'christmas_velvet_ribbon',
    product_id: 'christmas_velvet_ribbon',
    name: 'Velvet Gift Ribbon',
    category_name: 'Christmas & Winter',
    summary: 'Deep cranberry velvet frame wrapped with a satin gold gift bow.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_velvet_ribbon',
        inner_width: 340,
        overflow_top: 14,
        overflow_bottom: 10,
        overflow_horizontal: 10,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_ribbon', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
  {
    sku_id: 'christmas_aurora_snow',
    product_id: 'christmas_aurora_snow',
    name: 'North Pole Aurora',
    category_name: 'Christmas & Winter',
    summary: 'Emerald and glacier aurora glow dusted with winter stars.',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: 'christmas_aurora_snow',
        inner_width: 340,
        overflow_top: 12,
        overflow_bottom: 12,
        overflow_horizontal: 12,
        layers: [
          { id: 'back_glow', type: 'border', order: 'back', anchor: 'center' },
          { id: 'front_aurora', type: 'border', order: 'front', anchor: 'center' },
        ],
      },
    ],
  },
];

export const AVATAR_DECORATIONS: RawAvatarDecorationProduct[] =
  rawDecorations as RawAvatarDecorationProduct[];

export const PROFILE_FRAMES: RawProfileFrameProduct[] = [
  ...CHRISTMAS_PROFILE_FRAMES,
  ...(rawFrames as RawProfileFrameProduct[]),
];

export function isChristmasCollectible(
  item: { category_name?: string; name?: string } | null | undefined,
): boolean {
  if (!item) return false;
  const cat = (item.category_name || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  return (
    cat.includes('christmas') ||
    cat.includes('winter') ||
    name.includes('snow') ||
    name.includes('pine') ||
    name.includes('holly') ||
    name.includes('candy') ||
    name.includes('aurora') ||
    name.includes('penguin') ||
    name.includes('polar bear')
  );
}

export function customAccessoryToDecorationProduct(
  rec: CustomAccessoryRecord,
): RawAvatarDecorationProduct {
  return {
    sku_id: rec.id,
    product_id: rec.id,
    name: rec.name,
    category_name: rec.category || 'Community',
    summary: rec.description || '',
    type: 0,
    items: [
      {
        type: 0,
        sku_id: rec.id,
        asset: rec.assetUrl,
        label: rec.name,
      },
    ],
  };
}

export function customAccessoryToFrameProduct(
  rec: CustomAccessoryRecord,
): RawProfileFrameProduct {
  return {
    sku_id: rec.id,
    product_id: rec.id,
    name: rec.name,
    category_name: rec.category || 'Community',
    summary: rec.description || '',
    type: 3,
    items: [
      {
        type: 3,
        sku_id: rec.id,
        inner_width: 340,
        overflow_top: 6,
        overflow_bottom: 6,
        overflow_horizontal: 6,
        layers: [
          {
            id: rec.assetUrl,
            type: 'border',
            order: 'front',
            anchor: 'center',
          },
        ],
      },
    ],
  };
}

export function getAvatarDecorationById(
  skuId: string | null | undefined,
): RawAvatarDecorationProduct | null {
  if (!skuId) return null;
  const staticFound = AVATAR_DECORATIONS.find((d) => d.sku_id === skuId);
  if (staticFound) return staticFound;
  const custom = getCachedCustomAccessoryById(skuId);
  if (custom && custom.kind === 'avatar-decoration' && custom.status === 'approved') {
    return customAccessoryToDecorationProduct(custom);
  }
  return null;
}

export function getAvatarDecorationUrl(asset: string, animated: boolean): string {
  if (isDirectAssetUrl(asset)) return asset;
  return `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=240&passthrough=${animated ? 'true' : 'false'}`;
}

export function getProfileFrameById(
  skuId: string | null | undefined,
): RawProfileFrameProduct | null {
  if (!skuId) return null;
  const staticFound = PROFILE_FRAMES.find((f) => f.sku_id === skuId);
  if (staticFound) return staticFound;
  const custom = getCachedCustomAccessoryById(skuId);
  if (custom && custom.kind === 'profile-frame' && custom.status === 'approved') {
    return customAccessoryToFrameProduct(custom);
  }
  return null;
}

export function getProfileFrameLayerUrl(skuId: string, layerId: string): string {
  if (isDirectAssetUrl(layerId)) return layerId;
  return `https://cdn.discordapp.com/media/v1/collectibles-shop/${skuId}/${layerId}/static`;
}
