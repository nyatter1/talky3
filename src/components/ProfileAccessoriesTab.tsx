import { useMemo, useRef, useState } from 'react';
import { Brush, Check, Eye, EyeOff, Trash2, Upload } from 'lucide-react';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { normalizeUserStatus, type UserProfile } from '../lib/storage';
import { uploadCustomAccessoryMediaToCloudinary } from '../lib/cloudinary';
import {
  CUSTOM_ACCESSORY_SLOTS,
  DEFAULT_CUSTOM_ACCESSORY_PRICE,
  deleteCustomAccessory,
  equipCustomAccessoryForUser,
  getAccessorySlotLabel,
  isCustomAccessoryEquipped,
  isVideoAssetUrl,
  submitCustomAccessory,
  unequipCustomAccessorySlotForUser,
  updateCustomAccessoryVisibility,
  type CustomAccessoryKind,
  type CustomAccessoryRecord,
} from '../lib/customAccessories';
import {
  customAccessoryToDecorationProduct,
  customAccessoryToFrameProduct,
} from '../lib/vitroCatalog';
import { customAccessoryToEffectProduct } from '../lib/profileEffects';
import { customAccessoryToNameplateProduct } from '../lib/nameplates';
import { customAccessoryToPetProduct } from '../lib/pets';
import { buildUserNamePresentation } from '../lib/userStyles';
import { AvatarMedia } from './ProfileMedia';
import { PetInline } from './BadgeStrip';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { NameplateBackdrop } from './NameplateBackdrop';
import { PresenceDot } from './StatusIndicator';

interface ProfileAccessoriesTabProps {
  user: UserProfile;
  customAccessories: CustomAccessoryRecord[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  onUserUpdated: (updated: UserProfile) => void;
  onEquipInDraft?: (kind: CustomAccessoryKind, id: string | null) => void;
  onOpenArtStudio?: () => void;
}

const NAMEPLATE_PALETTES = [
  'white',
  'crimson',
  'sky',
  'violet',
  'emerald',
  'amber',
  'cobalt',
] as const;

export function ProfileAccessoriesTab({
  user,
  customAccessories,
  globalRanks,
  onUserUpdated,
  onEquipInDraft,
  onOpenArtStudio,
}: ProfileAccessoriesTabProps) {
  const [kind, setKind] = useState<CustomAccessoryKind>('avatar-decoration');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Community');
  const [description, setDescription] = useState('');
  const [assetUrl, setAssetUrl] = useState('');
  const [assetType, setAssetType] = useState<'image' | 'video'>('image');
  const [palette, setPalette] = useState<string>('white');
  const [price, setPrice] = useState<number>(DEFAULT_CUSTOM_ACCESSORY_PRICE);
  const [isPublicInMarketplace, setIsPublicInMarketplace] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const mySubmissions = useMemo(
    () => customAccessories.filter((item) => item.creatorId === user.id),
    [customAccessories, user.id],
  );

  const previewRecord = useMemo<CustomAccessoryRecord | null>(() => {
    const trimmedUrl = assetUrl.trim();
    if (!trimmedUrl) return null;
    const isVid = assetType === 'video' || isVideoAssetUrl(trimmedUrl);
    return {
      id: 'preview_custom_accessory',
      kind,
      name: name.trim() || 'Preview Accessory',
      description: description.trim(),
      category: category.trim() || 'Community',
      assetUrl: trimmedUrl,
      assetType: isVid ? 'video' : 'image',
      palette,
      price: Math.max(0, Math.min(5000, Math.floor(Number(price) || 0))),
      creatorId: user.id,
      creatorUsername: user.username,
      creatorDisplayName: user.displayName || user.username,
      creatorAvatarUrl: user.avatarUrl,
      isPublicInMarketplace,
      status: 'approved',
      reviewedById: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewNote: '',
      salesCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  }, [
    assetUrl,
    assetType,
    kind,
    name,
    description,
    category,
    palette,
    price,
    user.id,
    user.username,
    user.displayName,
    user.avatarUrl,
    isPublicInMarketplace,
  ]);

  async function handlePickAssetFile(file: File | undefined) {
    if (!file) return;
    setFeedbackError('');
    setFeedbackSuccess('');
    setUploading(true);
    setUploadProgress(0);
    try {
      const uploaded = await uploadCustomAccessoryMediaToCloudinary(file, setUploadProgress);
      setAssetUrl(uploaded.url);
      setAssetType(uploaded.assetType);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Could not upload accessory asset.',
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (uploading || submitting) return;
    setFeedbackError('');
    setFeedbackSuccess('');
    setSubmitting(true);
    try {
      const res = await submitCustomAccessory(user, {
        kind,
        name,
        description,
        category,
        assetUrl,
        assetType: isVideoAssetUrl(assetUrl) ? 'video' : assetType,
        palette,
        price,
        isPublicInMarketplace,
      });
      if (!res.ok) {
        setFeedbackError(res.error || 'Could not submit accessory for review.');
        return;
      }
      setName('');
      setDescription('');
      setAssetUrl('');
      setAssetType('image');
      setFeedbackSuccess(
        'Submitted to Admins & Staff for review. Once approved, you will own it automatically.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleVisibility(item: CustomAccessoryRecord) {
    if (busyItemId) return;
    setBusyItemId(item.id);
    setFeedbackError('');
    try {
      const res = await updateCustomAccessoryVisibility(
        user,
        item,
        !item.isPublicInMarketplace,
        globalRanks,
      );
      if (!res.ok) {
        setFeedbackError(res.error || 'Could not update marketplace visibility.');
      }
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleEquipToggle(item: CustomAccessoryRecord) {
    if (busyItemId) return;
    setBusyItemId(item.id);
    setFeedbackError('');
    try {
      const equipped = isCustomAccessoryEquipped(user, item);
      if (equipped) {
        const res = await unequipCustomAccessorySlotForUser(user, item.kind);
        if (!res.ok || !res.user) {
          setFeedbackError(res.error || 'Could not unequip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, null);
        onUserUpdated(res.user);
      } else {
        const res = await equipCustomAccessoryForUser(user, item);
        if (!res.ok || !res.user) {
          setFeedbackError(res.error || 'Could not equip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, item.id);
        onUserUpdated(res.user);
      }
    } finally {
      setBusyItemId(null);
    }
  }

  async function handleDelete(item: CustomAccessoryRecord) {
    if (busyItemId) return;
    setBusyItemId(item.id);
    setFeedbackError('');
    try {
      if (isCustomAccessoryEquipped(user, item)) {
        const unequipRes = await unequipCustomAccessorySlotForUser(user, item.kind);
        if (unequipRes.ok && unequipRes.user) {
          onEquipInDraft?.(item.kind, null);
          onUserUpdated(unequipRes.user);
        }
      }
      const res = await deleteCustomAccessory(user, item, globalRanks);
      if (!res.ok) {
        setFeedbackError(res.error || 'Could not delete accessory.');
      }
    } finally {
      setBusyItemId(null);
    }
  }

  const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[20px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Profile Accessories
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Draw your own in the Art Studio or upload custom profile accessories. Staff or Admins review every submission before publishing.
          </p>
        </div>
        {onOpenArtStudio && (
          <button
            type="button"
            onClick={onOpenArtStudio}
            className="h-9 px-3.5 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Brush className="w-3.5 h-3.5" />
            <span>Open Art Studio</span>
          </button>
        )}
      </div>

      {/* Upload Form + Live Preview */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-6 items-start"
      >
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 space-y-5 sm:space-y-4">
          <div className="space-y-2.5">
            <span className="block text-xs font-medium text-white/70">
              Accessory Slot (Accessories Only)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CUSTOM_ACCESSORY_SLOTS.map((slot) => {
                const active = kind === slot.kind;
                return (
                  <button
                    key={slot.kind}
                    type="button"
                    onClick={() => setKind(slot.kind)}
                    className={`min-h-[52px] px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/[0.12] border-white/45 text-white'
                        : 'bg-black/30 border-white/10 text-white/65 hover:text-white hover:border-white/25'
                    }`}
                  >
                    <p className="text-xs font-semibold">{slot.label}</p>
                    <p className="text-[11px] text-white/45 mt-0.5 line-clamp-1">
                      {slot.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-3">
            <div className="space-y-1.5">
              <label htmlFor="acc-name" className="block text-xs font-medium text-white/70">
                Accessory Name
              </label>
              <input
                id="acc-name"
                type="text"
                maxLength={48}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Frost Halo"
                className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="acc-category" className="block text-xs font-medium text-white/70">
                Category
              </label>
              <input
                id="acc-category"
                type="text"
                maxLength={32}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Community"
                className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-desc" className="block text-xs font-medium text-white/70">
              Short Note (Optional)
            </label>
            <input
              id="acc-desc"
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe this accessory..."
              className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="acc-url" className="block text-xs font-medium text-white/70">
                Accessory Asset (PNG, WEBP, GIF, WebM, or MP4)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/gif,video/webm,video/mp4,.png,.webp,.gif,.webm,.mp4"
                className="hidden"
                onChange={(e) => {
                  void handlePickAssetFile(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg sm:rounded-md bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs sm:text-[11px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                <span>{uploading ? `Uploading ${uploadProgress}%` : 'Upload File'}</span>
              </button>
            </div>
            <input
              id="acc-url"
              type="url"
              value={assetUrl}
              onChange={(e) => {
                const next = e.target.value;
                setAssetUrl(next);
                setAssetType(isVideoAssetUrl(next) ? 'video' : 'image');
              }}
              placeholder="Upload a transparent PNG/GIF/WebM or paste an HTTPS URL..."
              className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>

          {kind === 'nameplate' && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-white/70">
                Nameplate Accent Tint
              </span>
              <div className="flex flex-wrap gap-2 sm:gap-1.5">
                {NAMEPLATE_PALETTES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPalette(p)}
                    className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-md border text-xs sm:text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      palette === p
                        ? 'bg-white/[0.14] border-white/45 text-white'
                        : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Visibility & Star Price */}
          <div className="rounded-lg border border-white/10 bg-black/30 px-3.5 py-3.5 sm:py-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">
                  Show in Store
                </p>
                <p className="text-[11px] text-white/45 mt-0.5">
                  {isPublicInMarketplace
                    ? 'Other people will see and buy this with Stars in the Store once approved.'
                    : 'Private to you — only you will own and see this after approval.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPublicInMarketplace((v) => !v)}
                className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  isPublicInMarketplace
                    ? 'bg-white text-black border-white'
                    : 'bg-white/[0.06] text-white/75 border-white/15 hover:text-white'
                }`}
              >
                {isPublicInMarketplace ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Public</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Private</span>
                  </>
                )}
              </button>
            </div>

            {isPublicInMarketplace && (
              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <label htmlFor="acc-price" className="text-xs font-medium text-white/75">
                  Store Price (Stars)
                </label>
                <div className="flex items-center gap-2">
                  <img
                    src="/stars.png"
                    alt=""
                    aria-hidden="true"
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <input
                    id="acc-price"
                    type="number"
                    min={0}
                    max={5000}
                    step={25}
                    value={price}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setPrice(
                        Number.isFinite(next) ? Math.max(0, Math.min(5000, Math.floor(next))) : 0,
                      );
                    }}
                    className="w-28 sm:w-24 h-10 sm:h-8 px-2.5 rounded-lg discord-glass-input border text-[16px] sm:text-xs font-semibold text-white tabular-nums focus:outline-none focus:border-white/40"
                  />
                </div>
              </div>
            )}
          </div>

          {feedbackError && (
            <p className="text-xs font-medium text-rose-300">{feedbackError}</p>
          )}
          {feedbackSuccess && (
            <p className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{feedbackSuccess}</span>
            </p>
          )}

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={uploading || submitting || !name.trim() || !assetUrl.trim()}
              className="h-11 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black transition-colors cursor-pointer disabled:opacity-45"
            >
              {submitting ? 'Submitting...' : 'Submit for Review'}
            </button>
          </div>
        </div>

        {/* Live Preview Panel */}
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">Live Preview</span>
            <span className="text-[11px] text-white/40">
              {getAccessorySlotLabel(kind)}
            </span>
          </div>

          {kind === 'avatar-decoration' && (
            <div className="aspect-square rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-4">
              <AvatarMedia
                avatarUrl={user.avatarUrl}
                avatarColor={user.avatarColor}
                avatarCrop={user.avatarCrop}
                sizeClass="w-24 h-24"
                logoClass="w-12 h-12"
                decorationAsset={previewRecord?.assetUrl ?? null}
                decorationAnimate
              />
            </div>
          )}

          {kind === 'profile-effect' && (
            <div className="relative aspect-[3/4] rounded-lg overflow-hidden bg-[#111214] border border-white/10">
              <div
                className="h-16"
                style={{ backgroundColor: user.bannerColor || '#262626' }}
              />
              <div className="px-3">
                <div className="-mt-6">
                  <AvatarMedia
                    avatarUrl={user.avatarUrl}
                    avatarColor={user.avatarColor}
                    avatarCrop={user.avatarCrop}
                    sizeClass="w-12 h-12"
                    logoClass="w-7 h-7"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold text-white truncate">
                  {user.displayName || user.username}
                </p>
                <p className="text-[10px] text-white/45 truncate">@{user.username}</p>
              </div>
              {previewRecord && (
                <ProfileEffectOverlay effect={customAccessoryToEffectProduct(previewRecord)} />
              )}
            </div>
          )}

          {kind === 'nameplate' && (
            <div className="rounded-lg bg-[#111214] border border-white/10 p-3">
              <div className="relative overflow-visible rounded-lg px-2.5 py-2 flex items-center gap-2.5 bg-white/[0.06] border border-white/15">
                {previewRecord && (
                  <NameplateBackdrop
                    nameplate={customAccessoryToNameplateProduct(previewRecord)}
                    animate
                    roundedClass="rounded-lg"
                  />
                )}
                <div className="relative z-10 shrink-0 overflow-visible">
                  <AvatarMedia
                    avatarUrl={user.avatarUrl}
                    avatarColor={user.avatarColor}
                    avatarCrop={user.avatarCrop}
                    sizeClass="w-8 h-8"
                    logoClass="w-5 h-5"
                  />
                  <PresenceDot
                    status={(() => {
                      const s = normalizeUserStatus(user.status);
                      return s === 'invisible' ? 'offline' : s;
                    })()}
                    size="xs"
                    ringColor="#111214"
                    className="absolute -bottom-0.5 -right-0.5 z-30"
                  />
                </div>
                <span
                  className={`relative z-10 text-xs font-semibold text-white truncate ${namePres.className}`}
                  style={namePres.style}
                >
                  {user.displayName || user.username}
                </span>
              </div>
            </div>
          )}

          {kind === 'profile-frame' && (
            <div className="aspect-[3/4] rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-4">
              <div className="relative w-[132px] h-[186px]">
                {previewRecord && (
                  <ProfileFrameOverlay
                    frame={customAccessoryToFrameProduct(previewRecord)}
                    order="back"
                    targetWidth={132}
                  />
                )}
                <div className="w-full h-full rounded-lg bg-[#111111] border border-white/15 relative z-10 overflow-hidden">
                  <div
                    className="h-11"
                    style={{ backgroundColor: user.bannerColor || '#262626' }}
                  />
                  <div className="px-2.5">
                    <div className="-mt-4">
                      <AvatarMedia
                        avatarUrl={user.avatarUrl}
                        avatarColor={user.avatarColor}
                        avatarCrop={user.avatarCrop}
                        sizeClass="w-8 h-8"
                        logoClass="w-5 h-5"
                      />
                    </div>
                    <p className="mt-2 text-[11px] font-semibold text-white truncate">
                      {user.displayName || user.username}
                    </p>
                    <p className="text-[10px] text-white/45 truncate">@{user.username}</p>
                  </div>
                </div>
                {previewRecord && (
                  <ProfileFrameOverlay
                    frame={customAccessoryToFrameProduct(previewRecord)}
                    order="front"
                    targetWidth={132}
                  />
                )}
              </div>
            </div>
          )}

          {kind === 'pet' && (
            <div className="space-y-2.5">
              <div className="aspect-square rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-4">
                {previewRecord ? (
                  <img
                    src={previewRecord.assetUrl}
                    alt={previewRecord.name}
                    referrerPolicy="no-referrer"
                    style={{ imageRendering: 'pixelated' }}
                    className="w-24 h-24 object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-white/35 text-center px-3">
                    Upload a pixel-art GIF/PNG or paste a URL to preview your pet
                  </span>
                )}
              </div>
              <div className="rounded-lg bg-[#111214] border border-white/10 px-2.5 py-2 flex items-center gap-2">
                <AvatarMedia
                  avatarUrl={user.avatarUrl}
                  avatarColor={user.avatarColor}
                  avatarCrop={user.avatarCrop}
                  sizeClass="w-7 h-7"
                  logoClass="w-4 h-4"
                />
                <div className="min-w-0 flex-1 flex items-center gap-1.5">
                  <span
                    className={`text-xs font-semibold text-white truncate ${namePres.className}`}
                    style={namePres.style}
                  >
                    {user.displayName || user.username}
                  </span>
                  <PetInline
                    pet={previewRecord ? customAccessoryToPetProduct(previewRecord) : null}
                    size="xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Creator Submissions List */}
      <section className="space-y-3 border-t border-white/10 pt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Your Submissions</h2>
          <span className="text-xs text-white/45 tabular-nums">{mySubmissions.length}</span>
        </div>

        {mySubmissions.length === 0 ? (
          <p className="text-xs text-white/45">
            You have not uploaded any custom accessories yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {mySubmissions.map((item) => {
              const equipped = isCustomAccessoryEquipped(user, item);
              const busy = busyItemId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-lg bg-black/55 border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                      {item.kind === 'avatar-decoration' ? (
                        <AvatarMedia
                          avatarUrl={user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={user.avatarCrop}
                          sizeClass="w-8 h-8"
                          logoClass="w-5 h-5"
                          decorationAsset={customAccessoryToDecorationProduct(item).items[0]?.asset ?? null}
                        />
                      ) : item.kind === 'pet' ? (
                        <img
                          src={item.assetUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          style={{ imageRendering: 'pixelated' }}
                          className="w-full h-full object-contain p-1.5"
                        />
                      ) : item.assetType === 'video' ? (
                        <video
                          src={item.assetUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={item.assetUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </p>
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            item.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                              : item.status === 'declined'
                                ? 'bg-rose-500/15 text-rose-300 border border-rose-400/25'
                                : 'bg-amber-500/15 text-amber-200 border border-amber-400/25'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="text-xs text-white/45 mt-0.5 truncate">
                        {getAccessorySlotLabel(item.kind)} ·{' '}
                        {item.isPublicInMarketplace
                          ? `Visible in Store (${item.price.toLocaleString()} Stars)`
                          : 'Private to you'}
                      </p>
                      {item.reviewNote && (
                        <p className="text-[11px] text-white/60 mt-1">
                          Review note: {item.reviewNote}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleVisibility(item)}
                      className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {item.isPublicInMarketplace ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Public</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Private</span>
                        </>
                      )}
                    </button>

                    {item.status === 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleEquipToggle(item)}
                        className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          equipped
                            ? 'bg-white/[0.14] text-white border border-white/30'
                            : 'bg-white text-black hover:bg-neutral-200'
                        }`}
                      >
                        {equipped ? 'Unequip' : 'Equip'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-white/55 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
