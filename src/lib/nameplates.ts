import rawNameplates from '../data/yapperNameplates.json';
import {
  getCachedCustomAccessoryById,
  isDirectAssetUrl,
  type CustomAccessoryRecord,
} from './customAccessoryRegistry';

export interface RawNameplateItem {
  type: number;
  sku_id: string;
  asset: string;
  label?: string;
  palette: string;
}

export interface RawNameplateProduct {
  sku_id: string;
  product_id: string;
  name: string;
  category_name: string;
  summary: string;
  items: RawNameplateItem[];
  type: number;
}

export interface NameplatePaletteColors {
  darkBackground: string;
  lightBackground: string;
}

export const NAMEPLATE_PALETTES: Record<string, NameplatePaletteColors> = {
  crimson: { darkBackground: '#900007', lightBackground: '#E7040F' },
  berry: { darkBackground: '#893A99', lightBackground: '#B11FCF' },
  sky: { darkBackground: '#0080B7', lightBackground: '#56CCFF' },
  teal: { darkBackground: '#086460', lightBackground: '#7DEED7' },
  forest: { darkBackground: '#2D5401', lightBackground: '#6AA624' },
  bubble_gum: { darkBackground: '#DC3E97', lightBackground: '#F957B3' },
  violet: { darkBackground: '#730BC8', lightBackground: '#972FED' },
  cobalt: { darkBackground: '#0131C2', lightBackground: '#4278FF' },
  clover: { darkBackground: '#047B20', lightBackground: '#63CD5A' },
  lemon: { darkBackground: '#F6CD12', lightBackground: '#FED400' },
  white: { darkBackground: '#FFFFFF', lightBackground: '#FFFFFF' },
  black: { darkBackground: '#000000', lightBackground: '#000000' },
};

export const NAMEPLATES: RawNameplateProduct[] =
  rawNameplates as RawNameplateProduct[];

const NAMEPLATE_BY_ID = new Map<string, RawNameplateProduct>(
  NAMEPLATES.map((n) => [n.sku_id, n]),
);

export function customAccessoryToNameplateProduct(
  rec: CustomAccessoryRecord,
): RawNameplateProduct {
  return {
    sku_id: rec.id,
    product_id: rec.id,
    name: rec.name,
    category_name: rec.category || 'Community',
    summary: rec.description || '',
    type: 2,
    items: [
      {
        type: 2,
        sku_id: rec.id,
        asset: rec.assetUrl,
        label: rec.name,
        palette: rec.palette || 'white',
      },
    ],
  };
}

export function getNameplateById(
  skuId: string | null | undefined,
): RawNameplateProduct | null {
  if (!skuId) return null;
  const staticFound = NAMEPLATE_BY_ID.get(skuId);
  if (staticFound) return staticFound;
  const custom = getCachedCustomAccessoryById(skuId);
  if (custom && custom.kind === 'nameplate' && custom.status === 'approved') {
    return customAccessoryToNameplateProduct(custom);
  }
  return null;
}

export function getNameplateStaticUrl(asset: string): string {
  if (isDirectAssetUrl(asset)) return asset;
  const normalized = asset.endsWith('/') ? asset : `${asset}/`;
  return `https://cdn.discordapp.com/assets/collectibles/${normalized}static.png`;
}

export function getNameplateVideoUrl(asset: string): string {
  if (isDirectAssetUrl(asset)) return asset;
  const normalized = asset.endsWith('/') ? asset : `${asset}/`;
  return `https://cdn.discordapp.com/assets/collectibles/${normalized}asset.webm`;
}

export function getNameplatePalette(
  paletteName: string | null | undefined,
): NameplatePaletteColors {
  if (!paletteName) return NAMEPLATE_PALETTES.white;
  return NAMEPLATE_PALETTES[paletteName] ?? NAMEPLATE_PALETTES.white;
}

export function getNameplateGradient(
  paletteName: string | null | undefined,
): string {
  const { darkBackground } = getNameplatePalette(paletteName);
  return `linear-gradient(90deg, rgba(0, 0, 0, 0) -30%, ${darkBackground} 200%)`;
}
