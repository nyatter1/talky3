import rawPets from '../data/yapperPets.json';
import {
  getCachedCustomAccessoryById,
  type CustomAccessoryRecord,
} from './customAccessoryRegistry';

export interface PetProduct {
  sku_id: string;
  product_id: string;
  name: string;
  category_name: string;
  summary: string;
  assetUrl: string;
  isCustom?: boolean;
  creatorUsername?: string;
}

export const PETS: PetProduct[] = rawPets as PetProduct[];

const PET_BY_ID = new Map<string, PetProduct>(PETS.map((p) => [p.sku_id, p]));

export function customAccessoryToPetProduct(
  rec: CustomAccessoryRecord,
): PetProduct {
  return {
    sku_id: rec.id,
    product_id: rec.id,
    name: rec.name,
    category_name: rec.category || 'Community',
    summary: rec.description || 'Community-uploaded pixel pet.',
    assetUrl: rec.assetUrl,
    isCustom: true,
    creatorUsername: rec.creatorUsername,
  };
}

export function getPetById(
  skuId: string | null | undefined,
): PetProduct | null {
  if (!skuId) return null;
  const staticFound = PET_BY_ID.get(skuId);
  if (staticFound) return staticFound;
  const custom = getCachedCustomAccessoryById(skuId);
  if (custom && custom.kind === 'pet' && custom.status === 'approved') {
    return customAccessoryToPetProduct(custom);
  }
  return null;
}
