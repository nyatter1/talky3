import rawDecorations from '../data/yapperAvatarDecorations.json';
import rawFrames from '../data/yapperProfileFrames.json';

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

export const AVATAR_DECORATIONS: RawAvatarDecorationProduct[] =
  rawDecorations as RawAvatarDecorationProduct[];

export const PROFILE_FRAMES: RawProfileFrameProduct[] =
  rawFrames as RawProfileFrameProduct[];

export function getAvatarDecorationById(
  skuId: string | null | undefined,
): RawAvatarDecorationProduct | null {
  if (!skuId) return null;
  return AVATAR_DECORATIONS.find((d) => d.sku_id === skuId) ?? null;
}

export function getAvatarDecorationUrl(asset: string, animated: boolean): string {
  return `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=240&passthrough=${animated ? 'true' : 'false'}`;
}

export function getProfileFrameById(
  skuId: string | null | undefined,
): RawProfileFrameProduct | null {
  if (!skuId) return null;
  return PROFILE_FRAMES.find((f) => f.sku_id === skuId) ?? null;
}

export function getProfileFrameLayerUrl(skuId: string, layerId: string): string {
  return `https://cdn.discordapp.com/media/v1/collectibles-shop/${skuId}/${layerId}/static`;
}
