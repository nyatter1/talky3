export type CustomAccessoryKind =
  | 'avatar-decoration'
  | 'profile-effect'
  | 'nameplate'
  | 'profile-frame'
  | 'pet';

export type CustomAccessoryStatus = 'pending' | 'approved' | 'declined';

export const DEFAULT_CUSTOM_ACCESSORY_PRICE = 150;

export interface CustomAccessoryRecord {
  id: string;
  kind: CustomAccessoryKind;
  name: string;
  description: string;
  category: string;
  assetUrl: string;
  assetType: 'image' | 'video';
  palette: string;
  price: number;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarUrl: string | null;
  isPublicInMarketplace: boolean;
  status: CustomAccessoryStatus;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedAt: number | null;
  reviewNote: string;
  salesCount: number;
  createdAt: number;
  updatedAt: number;
}

export function isDirectAssetUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  return (
    value.startsWith('https://') ||
    value.startsWith('http://') ||
    value.startsWith('blob:') ||
    value.startsWith('data:')
  );
}

export function isVideoAssetUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  const clean = value.split('?')[0].toLowerCase();
  return (
    clean.endsWith('.webm') ||
    clean.endsWith('.mp4') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.m4v') ||
    clean.endsWith('.ogv') ||
    value.includes('/video/upload/')
  );
}

let cachedCustomAccessoryById = new Map<string, CustomAccessoryRecord>();
let cachedCustomAccessories: CustomAccessoryRecord[] = [];

export function registerCustomAccessoriesCache(items: CustomAccessoryRecord[]): void {
  cachedCustomAccessories = items;
  cachedCustomAccessoryById = new Map(items.map((item) => [item.id, item]));
}

export function getCachedCustomAccessories(): CustomAccessoryRecord[] {
  return cachedCustomAccessories;
}

export function getCachedCustomAccessoryById(
  id: string | null | undefined,
): CustomAccessoryRecord | null {
  if (!id) return null;
  return cachedCustomAccessoryById.get(id) ?? null;
}
