import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  exportStudioToBlob,
  getStudioPreset,
  type StudioFrameData,
  type StudioPresetId,
} from '../lib/artStudio';
import { uploadCustomAccessoryMediaToCloudinary } from '../lib/cloudinary';
import {
  CUSTOM_ACCESSORY_SLOTS,
  DEFAULT_CUSTOM_ACCESSORY_PRICE,
  equipCustomAccessoryForUser,
  isStaffOrAdminForAccessories,
  reviewCustomAccessorySubmission,
  submitCustomAccessory,
  type CustomAccessoryKind,
} from '../lib/customAccessories';
import type { GlobalRank } from '../lib/ranks';
import {
  isServerOwner,
  saveServerCustomEmojis,
  type ServerProfile,
} from '../lib/servers';
import { updateUserProfile, type UserProfile } from '../lib/storage';
import type { ServerCustomEmoji } from '../lib/emojis';

type PublishDestination =
  | 'accessory'
  | 'profile-avatar'
  | 'profile-banner'
  | 'profile-gallery'
  | 'server-emoji';

const NAMEPLATE_PALETTES = [
  'white',
  'crimson',
  'sky',
  'violet',
  'emerald',
  'amber',
  'cobalt',
] as const;

interface ArtStudioPublishModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
  servers: ServerProfile[];
  globalRanks?: GlobalRank[];
  presetId: StudioPresetId;
  projectTitle: string;
  frames: StudioFrameData[];
  activeFrameIndex: number;
  fps: number;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore?: () => void;
  onOpenMyAccessories?: () => void;
}

export function ArtStudioPublishModal({
  open,
  onClose,
  user,
  servers,
  globalRanks,
  presetId,
  projectTitle,
  frames,
  activeFrameIndex,
  fps,
  onUserUpdated,
  onOpenStore,
  onOpenMyAccessories,
}: ArtStudioPublishModalProps) {
  const preset = getStudioPreset(presetId);
  const ownedServers = useMemo(
    () => servers.filter((srv) => isServerOwner(user, srv)),
    [servers, user],
  );
  const isStaff = isStaffOrAdminForAccessories(user, globalRanks);

  const defaultDestination: PublishDestination = preset.accessoryKind
    ? 'accessory'
    : presetId === 'avatar'
      ? 'profile-avatar'
      : presetId === 'banner'
        ? 'profile-banner'
        : presetId === 'server-emoji'
          ? 'server-emoji'
          : 'profile-gallery';

  const [destination, setDestination] = useState<PublishDestination>(defaultDestination);
  const [accessoryKind, setAccessoryKind] = useState<CustomAccessoryKind>(
    preset.accessoryKind ?? 'profile-effect',
  );
  const [name, setName] = useState(projectTitle || 'Custom Creation');
  const [category, setCategory] = useState('Studio Originals');
  const [description, setDescription] = useState('');
  const [palette, setPalette] = useState<string>('white');
  const [price, setPrice] = useState<number>(DEFAULT_CUSTOM_ACCESSORY_PRICE);
  const [isPublicInMarketplace, setIsPublicInMarketplace] = useState(true);
  const [autoApproveAndEquip, setAutoApproveAndEquip] = useState(isStaff);
  const [selectedServerId, setSelectedServerId] = useState(ownedServers[0]?.id ?? '');
  const [emojiShortcode, setEmojiShortcode] = useState(
    (projectTitle || 'studio_art').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 28) ||
      'studio_art',
  );
  const [galleryCaption, setGalleryCaption] = useState(projectTitle || '');
  const [forceStaticPng, setForceStaticPng] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewInfo, setPreviewInfo] = useState<{
    format: 'png' | 'gif';
    bytes: number;
  } | null>(null);
  const [encodingPreview, setEncodingPreview] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setDestination(
      preset.accessoryKind
        ? 'accessory'
        : presetId === 'avatar'
          ? 'profile-avatar'
          : presetId === 'banner'
            ? 'profile-banner'
            : presetId === 'server-emoji'
              ? 'server-emoji'
              : 'profile-gallery',
    );
    if (preset.accessoryKind) {
      setAccessoryKind(preset.accessoryKind);
    }
    setName(projectTitle.trim() || `${preset.label} Art`);
    setGalleryCaption(projectTitle.trim() || '');
    setSelectedServerId((prev) => prev || ownedServers[0]?.id || '');
    setErrorMsg('');
    setSuccessMsg('');
  }, [open, presetId, preset.accessoryKind, preset.label, projectTitle, ownedServers]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let objectUrl: string | null = null;

    setEncodingPreview(true);
    exportStudioToBlob({
      frames,
      width: preset.width,
      height: preset.height,
      fps,
      forceFormat: forceStaticPng ? 'png' : 'auto',
      activeFrameIndex,
    })
      .then(({ blob, format }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
        setPreviewInfo({ format, bytes: blob.size });
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewUrl(null);
          setPreviewInfo(null);
        }
      })
      .finally(() => {
        if (!cancelled) setEncodingPreview(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, frames, preset.width, preset.height, fps, forceStaticPng, activeFrameIndex]);

  if (!open || typeof document === 'undefined') return null;

  async function handleDownloadLocal(kind: 'png' | 'gif' | 'spritesheet') {
    setErrorMsg('');
    try {
      const { blob, format } = await exportStudioToBlob({
        frames,
        width: preset.width,
        height: preset.height,
        fps,
        forceFormat: kind,
        activeFrameIndex,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (name || 'talky-studio-art')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-');
      a.href = url;
      a.download = `${slug}${kind === 'spritesheet' ? '-sheet' : ''}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || encodingPreview) return;
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    setUploadProgress(5);

    try {
      const { blob, format } = await exportStudioToBlob({
        frames,
        width: preset.width,
        height: preset.height,
        fps,
        forceFormat: forceStaticPng ? 'png' : 'auto',
        activeFrameIndex,
      });
      const slug = (name || 'studio_creation')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '_');
      const file = new File([blob], `${slug}.${format}`, {
        type: format === 'gif' ? 'image/gif' : 'image/png',
      });

      const uploaded = await uploadCustomAccessoryMediaToCloudinary(
        file,
        (pct) => setUploadProgress(pct),
      );

      if (destination === 'accessory') {
        const sub = await submitCustomAccessory(user, {
          kind: accessoryKind,
          name: name.trim() || 'Studio Accessory',
          description: description.trim(),
          category: category.trim() || 'Studio Originals',
          assetUrl: uploaded.url,
          assetType: uploaded.assetType,
          palette,
          price,
          isPublicInMarketplace,
        });

        if (!sub.ok || !sub.accessory) {
          setErrorMsg(sub.error || 'Could not publish accessory.');
          return;
        }

        if (isStaff && autoApproveAndEquip) {
          const rev = await reviewCustomAccessorySubmission({
            actingUser: user,
            globalRanks,
            accessory: sub.accessory,
            decision: 'approved',
            note: 'Published from Art Studio',
          });
          if (rev.ok) {
            const eq = await equipCustomAccessoryForUser(
              {
                ...user,
                ownedAccessoryIds: Array.from(
                  new Set([...(user.ownedAccessoryIds ?? []), sub.accessory.id]),
                ),
              },
              { ...sub.accessory, status: 'approved' },
            );
            if (eq.ok && eq.user) {
              onUserUpdated(eq.user);
            }
            setSuccessMsg(
              `Published, approved, and equipped "${sub.accessory.name}"${isPublicInMarketplace ? ' in the Talky Store' : ''}!`,
            );
            return;
          }
        }

        setSuccessMsg(
          `Submitted "${sub.accessory.name}" for review! Once approved, you own it automatically${isPublicInMarketplace ? ' and it appears in the Talky Store' : ''}.`,
        );
        return;
      }

      if (destination === 'profile-avatar') {
        const res = await updateUserProfile(user, {
          ...user,
          avatarUrl: uploaded.url,
          avatarCrop: { x: 0, y: 0, scale: 1 },
        });
        if (!res.ok || !res.user) {
          setErrorMsg(res.error || 'Could not update profile avatar.');
          return;
        }
        onUserUpdated(res.user);
        setSuccessMsg('Applied artwork as your live Profile Avatar!');
        return;
      }

      if (destination === 'profile-banner') {
        const res = await updateUserProfile(user, {
          ...user,
          bannerUrl: uploaded.url,
          bannerCrop: { x: 0, y: 0, scale: 1 },
        });
        if (!res.ok || !res.user) {
          setErrorMsg(res.error || 'Could not update profile banner.');
          return;
        }
        onUserUpdated(res.user);
        setSuccessMsg('Applied artwork as your live Profile Banner!');
        return;
      }

      if (destination === 'profile-gallery') {
        const existing = user.profileGallery ?? [];
        const nextGallery = [
          {
            id: `gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            url: uploaded.url,
            caption: galleryCaption.trim().slice(0, 80) || name.trim() || undefined,
            createdAt: Date.now(),
          },
          ...existing,
        ].slice(0, 12);
        const res = await updateUserProfile(user, {
          ...user,
          profileGallery: nextGallery,
        });
        if (!res.ok || !res.user) {
          setErrorMsg(res.error || 'Could not add artwork to Profile Gallery.');
          return;
        }
        onUserUpdated(res.user);
        setSuccessMsg('Added artwork to your Profile Gallery!');
        return;
      }

      if (destination === 'server-emoji') {
        const srv = ownedServers.find((s) => s.id === selectedServerId);
        if (!srv) {
          setErrorMsg('Select a server you own to publish this emoji.');
          return;
        }
        const cleanCode =
          emojiShortcode
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '_')
            .slice(0, 32) || 'studio_emoji';
        const newEmoji: ServerCustomEmoji = {
          id: `ce_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: cleanCode,
          url: uploaded.url,
          animated: format === 'gif',
          createdBy: user.id,
          createdAt: Date.now(),
          serverId: srv.id,
          serverName: srv.name,
          serverIconUrl: srv.iconUrl,
        };
        const res = await saveServerCustomEmojis(user, srv, [
          ...(srv.customEmojis || []),
          newEmoji,
        ]);
        if (!res.ok) {
          setErrorMsg(res.error || 'Could not save server emoji.');
          return;
        }
        setSuccessMsg(`Added :${cleanCode}: to "${srv.name}"!`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Publishing failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-2xl bg-[#111216] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2
              className="text-base font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Export &amp; Publish Creation
            </h2>
            <p className="text-xs text-white/50 mt-0.5 tabular-nums">
              {preset.width} × {preset.height} px · {frames.length} frame
              {frames.length === 1 ? '' : 's'} · {fps} FPS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close publish dialog"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/70 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handlePublish}
          className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5"
        >
          {/* Left: Rendered Preview + Direct File Downloads */}
          <div className="space-y-3">
            <div className="aspect-square rounded-xl border border-white/12 bg-[repeating-conic-gradient(#1a1b20_0%_25%,#121318_0%_50%)] [background-size:16px_16px] flex items-center justify-center p-4 relative overflow-hidden">
              {encodingPreview ? (
                <span className="text-xs text-white/60">Rendering preview...</span>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Export preview"
                  style={
                    preset.pixelArt ? { imageRendering: 'pixelated' } : undefined
                  }
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-xs text-white/40">No preview</span>
              )}
            </div>

            {previewInfo && (
              <div className="text-[11px] text-white/55 flex items-center justify-between tabular-nums px-0.5">
                <span>
                  {previewInfo.format === 'gif' ? 'Animated GIF' : 'Transparent PNG'}
                </span>
                <span>{(previewInfo.bytes / 1024).toFixed(1)} KB</span>
              </div>
            )}

            {frames.length > 1 && (
              <label className="flex items-center justify-between gap-2 text-xs text-white/75 px-1 py-1 cursor-pointer select-none">
                <span>Export current frame only (PNG)</span>
                <input
                  type="checkbox"
                  checked={forceStaticPng}
                  onChange={(e) => setForceStaticPng(e.target.checked)}
                  className="accent-white"
                />
              </label>
            )}

            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <p className="text-[11px] font-semibold text-white/60">
                Download Files
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleDownloadLocal('png')}
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-white/70" />
                  <span>Download PNG (Frame {activeFrameIndex + 1})</span>
                </button>
                {frames.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDownloadLocal('gif')}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-white/70" />
                      <span>Download Animated GIF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadLocal('spritesheet')}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-white/70" />
                      <span>Download Sprite Sheet</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Publish Destination & Metadata */}
          <div className="space-y-4 min-w-0">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-white/75">
                Publish Destination
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: 'accessory',
                      label: 'Store Accessory',
                      icon: Sparkles,
                    },
                    {
                      id: 'profile-avatar',
                      label: 'My Avatar',
                      icon: UserCheck,
                    },
                    {
                      id: 'profile-banner',
                      label: 'My Banner',
                      icon: ImageIcon,
                    },
                    {
                      id: 'profile-gallery',
                      label: 'Profile Gallery',
                      icon: Layers,
                    },
                    {
                      id: 'server-emoji',
                      label: 'Server Emoji',
                      icon: Send,
                    },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = destination === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDestination(opt.id);
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                      className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap truncate ${
                        active
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-white/[0.04] border-white/10 text-white/70 hover:text-white hover:bg-white/[0.09]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {destination === 'accessory' && (
              <div className="space-y-3.5 pt-1">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-white/70">
                    Accessory Slot
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CUSTOM_ACCESSORY_SLOTS.map((slot) => (
                      <button
                        key={slot.kind}
                        type="button"
                        onClick={() => setAccessoryKind(slot.kind)}
                        className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          accessoryKind === slot.kind
                            ? 'bg-white/[0.16] border-white/50 text-white'
                            : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="pub-acc-name"
                      className="block text-xs font-medium text-white/70"
                    >
                      Accessory Name
                    </label>
                    <input
                      id="pub-acc-name"
                      type="text"
                      required
                      maxLength={48}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pub-acc-cat"
                      className="block text-xs font-medium text-white/70"
                    >
                      Category
                    </label>
                    <input
                      id="pub-acc-cat"
                      type="text"
                      maxLength={32}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="pub-acc-desc"
                    className="block text-xs font-medium text-white/70"
                  >
                    Description
                  </label>
                  <input
                    id="pub-acc-desc"
                    type="text"
                    maxLength={160}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Hand-animated in Talky Art Studio..."
                    className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                  />
                </div>

                {accessoryKind === 'nameplate' && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-white/70">
                      Nameplate Accent Tint
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {NAMEPLATE_PALETTES.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPalette(p)}
                          className={`h-7 px-2.5 rounded-md border text-[11px] font-medium capitalize cursor-pointer ${
                            palette === p
                              ? 'bg-white/[0.15] border-white/50 text-white'
                              : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-white/10 bg-black/35 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">
                        Publish to Talky Store
                      </p>
                      <p className="text-[11px] text-white/45">
                        {isPublicInMarketplace
                          ? 'Anyone can preview and unlock with Stars after approval.'
                          : 'Private to your profile only.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPublicInMarketplace((v) => !v)}
                      className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        isPublicInMarketplace
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.06] text-white/75 border-white/15'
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
                    <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-3">
                      <label
                        htmlFor="pub-acc-price"
                        className="text-xs font-medium text-white/75"
                      >
                        Store Price (Stars)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <img
                          src="/stars.png"
                          alt=""
                          aria-hidden="true"
                          className="w-4 h-4 object-contain"
                        />
                        <input
                          id="pub-acc-price"
                          type="number"
                          min={0}
                          max={5000}
                          step={25}
                          value={price}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            setPrice(
                              Number.isFinite(n)
                                ? Math.max(0, Math.min(5000, Math.floor(n)))
                                : 0,
                            );
                          }}
                          className="w-24 h-8 px-2.5 rounded-lg discord-glass-input border text-xs font-semibold text-white tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  {isStaff && (
                    <label className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-emerald-200 cursor-pointer select-none">
                      <span>Staff: Auto-approve &amp; equip immediately</span>
                      <input
                        type="checkbox"
                        checked={autoApproveAndEquip}
                        onChange={(e) => setAutoApproveAndEquip(e.target.checked)}
                        className="accent-emerald-400"
                      />
                    </label>
                  )}
                </div>
              </div>
            )}

            {destination === 'profile-gallery' && (
              <div className="space-y-1.5 pt-1">
                <label
                  htmlFor="pub-gal-cap"
                  className="block text-xs font-medium text-white/70"
                >
                  Gallery Caption (Optional)
                </label>
                <input
                  id="pub-gal-cap"
                  type="text"
                  maxLength={80}
                  value={galleryCaption}
                  onChange={(e) => setGalleryCaption(e.target.value)}
                  placeholder="Title or caption shown on your profile gallery..."
                  className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs text-white"
                />
              </div>
            )}

            {destination === 'server-emoji' && (
              <div className="space-y-3 pt-1">
                {ownedServers.length === 0 ? (
                  <p className="text-xs text-amber-200">
                    You do not own any servers yet. Create a server first to upload custom server emojis.
                  </p>
                ) : (
                  <>
                    <div className="space-y-1">
                      <label
                        htmlFor="pub-srv-select"
                        className="block text-xs font-medium text-white/70"
                      >
                        Target Server
                      </label>
                      <select
                        id="pub-srv-select"
                        value={selectedServerId}
                        onChange={(e) => setSelectedServerId(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        {ownedServers.map((srv) => (
                          <option key={srv.id} value={srv.id}>
                            {srv.name} ({(srv.customEmojis || []).length} emojis)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="pub-emoji-code"
                        className="block text-xs font-medium text-white/70"
                      >
                        Emoji Shortcode
                      </label>
                      <input
                        id="pub-emoji-code"
                        type="text"
                        maxLength={32}
                        value={emojiShortcode}
                        onChange={(e) => setEmojiShortcode(e.target.value)}
                        placeholder="custom_art"
                        className="w-full h-9 px-3 rounded-lg discord-glass-input border text-xs font-mono text-white"
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {(destination === 'profile-avatar' || destination === 'profile-banner') && (
              <p className="text-xs text-white/60 leading-relaxed pt-1">
                This renders your {frames.length > 1 ? 'animated GIF' : 'transparent PNG'} and sets it directly on your profile.
              </p>
            )}

            {errorMsg && (
              <p className="text-xs font-medium text-rose-300">{errorMsg}</p>
            )}
            {successMsg && (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2.5 space-y-2">
                <p className="text-xs font-medium text-emerald-200 flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </p>
                {destination === 'accessory' && (onOpenStore || onOpenMyAccessories) && (
                  <div className="flex flex-wrap gap-2">
                    {onOpenMyAccessories && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenMyAccessories();
                        }}
                        className="h-7 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-[11px] font-medium text-white cursor-pointer"
                      >
                        View My Accessories
                      </button>
                    )}
                    {onOpenStore && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenStore();
                        }}
                        className="h-7 px-2.5 rounded-md bg-white text-black text-[11px] font-semibold cursor-pointer"
                      >
                        Open Store
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg text-xs font-medium text-white/65 hover:text-white cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={
                  submitting ||
                  encodingPreview ||
                  (destination === 'server-emoji' && ownedServers.length === 0)
                }
                className="h-9 px-5 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? `Publishing ${uploadProgress}%`
                    : destination === 'accessory'
                      ? isStaff && autoApproveAndEquip
                        ? 'Publish & Equip'
                        : 'Publish to Talky'
                      : destination === 'profile-avatar'
                        ? 'Set as Avatar'
                        : destination === 'profile-banner'
                          ? 'Set as Banner'
                          : destination === 'server-emoji'
                            ? 'Add Server Emoji'
                            : 'Add to Gallery'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
