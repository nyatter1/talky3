import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Brush, Check, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import {
  DEFAULT_STARTING_STARS,
  normalizeUserStatus,
  type UserProfile,
} from '../lib/storage';
import { buildUserNamePresentation } from '../lib/userStyles';
import {
  CUSTOM_ACCESSORY_SLOTS,
  equipCustomAccessoryForUser,
  getAccessorySlotLabel,
  isCustomAccessoryEquipped,
  purchaseCustomAccessory,
  unequipCustomAccessorySlotForUser,
  userOwnsCustomAccessory,
  type CustomAccessoryKind,
  type CustomAccessoryRecord,
} from '../lib/customAccessories';
import {
  customAccessoryToDecorationProduct,
  customAccessoryToFrameProduct,
  getAvatarDecorationById,
} from '../lib/vitroCatalog';
import { customAccessoryToEffectProduct } from '../lib/profileEffects';
import { customAccessoryToNameplateProduct } from '../lib/nameplates';
import { AvatarMedia } from './ProfileMedia';
import { ProfileCard } from './ProfileCard';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { NameplateBackdrop } from './NameplateBackdrop';
import { PresenceDot } from './StatusIndicator';

interface VitroMarketplaceViewProps {
  user: UserProfile;
  customAccessories: CustomAccessoryRecord[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  onUserUpdated: (updated: UserProfile) => void;
  onEquipInDraft?: (kind: CustomAccessoryKind, id: string | null) => void;
  onOpenMyAccessories?: () => void;
  onOpenArtStudio?: () => void;
}

function AccessoryThumbnail({
  item,
  user,
  hovered,
}: {
  item: CustomAccessoryRecord;
  user: UserProfile;
  hovered: boolean;
}) {
  if (item.kind === 'avatar-decoration') {
    return (
      <div className="w-full aspect-[4/3] rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
        <AvatarMedia
          avatarUrl={user.avatarUrl}
          avatarColor={user.avatarColor}
          avatarCrop={user.avatarCrop}
          sizeClass="w-16 h-16"
          logoClass="w-9 h-9"
          decorationAsset={item.assetUrl}
          decorationAnimate={hovered}
        />
      </div>
    );
  }

  if (item.kind === 'profile-effect') {
    const effect = customAccessoryToEffectProduct(item);
    return (
      <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden bg-black/60 border border-white/10">
        {item.assetType === 'video' ? (
          hovered ? (
            <ProfileEffectOverlay effect={effect} />
          ) : (
            <video
              src={item.assetUrl}
              muted
              playsInline
              preload="metadata"
              className="w-full h-full object-cover pointer-events-none"
            />
          )
        ) : (
          <img
            src={item.assetUrl}
            alt={item.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover pointer-events-none"
          />
        )}
      </div>
    );
  }

  if (item.kind === 'nameplate') {
    const nameplate = customAccessoryToNameplateProduct(item);
    const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });
    return (
      <div className="w-full aspect-[4/3] rounded-lg bg-[#0d0e12] border border-white/10 px-2.5 flex items-center justify-center">
        <div className="relative w-full h-12 rounded-lg overflow-hidden bg-black/50 border border-white/15 px-2.5 flex items-center gap-2">
          <NameplateBackdrop nameplate={nameplate} animate={hovered} roundedClass="rounded-lg" />
          <div className="relative z-10 shrink-0">
            <AvatarMedia
              avatarUrl={user.avatarUrl}
              avatarColor={user.avatarColor}
              avatarCrop={user.avatarCrop}
              sizeClass="w-7 h-7"
              logoClass="w-4 h-4"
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
    );
  }

  if (item.kind === 'pet') {
    return (
      <div className="w-full aspect-[4/3] rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
        <img
          src={item.assetUrl}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          style={{ imageRendering: 'pixelated' }}
          className="w-16 h-16 object-contain pointer-events-none select-none"
        />
      </div>
    );
  }

  const frame = customAccessoryToFrameProduct(item);
  return (
    <div className="w-full aspect-[4/3] rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
      <div className="relative w-[86px] h-[112px]">
        <ProfileFrameOverlay frame={frame} order="back" targetWidth={86} />
        <div className="w-full h-full rounded-lg bg-[#111111] border border-white/15 relative z-10 overflow-hidden">
          <div className="h-6 bg-white/10" />
          <div className="px-2">
            <div className="-mt-3 w-6 h-6 rounded-full bg-neutral-700 border-2 border-[#111111]" />
            <div className="mt-2 h-1.5 w-10 rounded bg-white/15" />
            <div className="mt-1 h-1.5 w-14 rounded bg-white/10" />
          </div>
        </div>
        <ProfileFrameOverlay frame={frame} order="front" targetWidth={86} />
      </div>
    </div>
  );
}

export function VitroMarketplaceView({
  user,
  customAccessories,
  globalBadges = [],
  globalRanks,
  guildTag,
  onUserUpdated,
  onEquipInDraft,
  onOpenMyAccessories,
  onOpenArtStudio,
}: VitroMarketplaceViewProps) {
  const [slotFilter, setSlotFilter] = useState<'all' | CustomAccessoryKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'buy' | 'equip' | null>(null);
  const [actionError, setActionError] = useState('');
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);
  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  const marketplaceItems = useMemo(
    () =>
      customAccessories.filter(
        (item) => item.status === 'approved' && item.isPublicInMarketplace,
      ),
    [customAccessories],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return marketplaceItems.filter((item) => {
      if (slotFilter !== 'all' && item.kind !== slotFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.creatorUsername.toLowerCase().includes(q) ||
        item.creatorDisplayName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [marketplaceItems, slotFilter, searchQuery]);

  const selectedItem = useMemo(
    () => marketplaceItems.find((item) => item.id === selectedId) ?? null,
    [marketplaceItems, selectedId],
  );

  async function handleBuy(item: CustomAccessoryRecord) {
    if (busyAction) return;
    setBusyAction('buy');
    setActionError('');
    try {
      const res = await purchaseCustomAccessory(user, item);
      if (!res.ok || !res.user) {
        setActionError(res.error || 'Could not acquire accessory.');
        return;
      }
      setJustBoughtId(item.id);
      onUserUpdated(res.user);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleEquipToggle(item: CustomAccessoryRecord) {
    if (busyAction) return;
    setBusyAction('equip');
    setActionError('');
    try {
      const equipped = isCustomAccessoryEquipped(user, item);
      if (equipped) {
        const res = await unequipCustomAccessorySlotForUser(user, item.kind);
        if (!res.ok || !res.user) {
          setActionError(res.error || 'Could not unequip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, null);
        onUserUpdated(res.user);
      } else {
        const res = await equipCustomAccessoryForUser(user, item);
        if (!res.ok || !res.user) {
          setActionError(res.error || 'Could not equip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, item.id);
        onUserUpdated(res.user);
      }
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <h1
            className="text-[20px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Store
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Community-made Vitro profile accessories. Spend Stars to preview, buy, and equip.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            className="h-8 px-3 rounded-lg bg-white/[0.08] border border-white/15 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200 tabular-nums"
            title="Your Stars balance"
          >
            <img
              src="/stars.png"
              alt="Stars"
              className="w-4 h-4 object-contain shrink-0"
            />
            <span>{userStars.toLocaleString()}</span>
            <span className="text-[11px] font-medium text-white/60">Stars</span>
          </div>

          {onOpenArtStudio && (
            <button
              type="button"
              onClick={onOpenArtStudio}
              className="h-8 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Brush className="w-3.5 h-3.5" />
              <span>Art Studio</span>
            </button>
          )}

          {onOpenMyAccessories && (
            <button
              type="button"
              onClick={onOpenMyAccessories}
              className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-white/75" />
              <span>Upload Accessory</span>
            </button>
          )}
        </div>
      </div>

      {/* Minimalist Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSlotFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              slotFilter === 'all'
                ? 'bg-white/[0.15] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            All
          </button>
          {CUSTOM_ACCESSORY_SLOTS.map((slot) => (
            <button
              key={slot.kind}
              type="button"
              onClick={() => setSlotFilter(slot.kind)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                slotFilter === slot.kind
                  ? 'bg-white/[0.15] text-white'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              {slot.shortLabel}s
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search store..."
            className="w-full h-9 pl-8 pr-8 rounded-lg discord-glass-input border text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Minimalist Gallery Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] py-14 px-6 text-center space-y-2">
          <ShoppingBag className="w-6 h-6 text-white/35 mx-auto" />
          <p className="text-sm font-medium text-white/80">
            {marketplaceItems.length === 0
              ? 'No community accessories published yet'
              : 'No accessories match your search'}
          </p>
          <p className="text-xs text-white/45 max-w-sm mx-auto">
            {marketplaceItems.length === 0
              ? 'Upload a custom decoration, effect, nameplate, frame, or pixel pet in Profile Accessories to share it here once approved.'
              : 'Try a different filter or search term.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {filteredItems.map((item) => {
            const owned = userOwnsCustomAccessory(user, item);
            const equipped = isCustomAccessoryEquipped(user, item);
            const hovered = hoveredId === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId((curr) => (curr === item.id ? null : curr))}
                onClick={() => {
                  setActionError('');
                  setJustBoughtId(null);
                  setSelectedId(item.id);
                }}
                className={`group mac-glass-subtle rounded-xl p-2.5 text-left flex flex-col gap-2.5 transition-colors cursor-pointer ${
                  equipped
                    ? 'border-white/70 bg-white/[0.1]'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <AccessoryThumbnail item={item} user={user} hovered={hovered} />

                <div className="px-0.5 space-y-0.5 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="text-xs font-semibold text-white truncate">{item.name}</p>
                    {equipped ? (
                      <span className="text-[10px] font-semibold text-white shrink-0">
                        Equipped
                      </span>
                    ) : owned ? (
                      <span className="text-[10px] font-medium text-white/60 shrink-0">
                        Owned
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 tabular-nums shrink-0">
                        <img
                          src="/stars.png"
                          alt=""
                          aria-hidden="true"
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                        <span>{item.price.toLocaleString()}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/45 truncate">
                    {getAccessorySlotLabel(item.kind)} · @{item.creatorUsername}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimalist Live Preview -> Buy -> Equip Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {selectedItem && (() => {
              const owned = userOwnsCustomAccessory(user, selectedItem);
              const equipped = isCustomAccessoryEquipped(user, selectedItem);
              const previewDeco =
                selectedItem.kind === 'avatar-decoration'
                  ? customAccessoryToDecorationProduct(selectedItem).items[0]?.asset ?? null
                  : getAvatarDecorationById(user.avatarDecorationId)?.items[0]?.asset ?? null;
              const nameplateObj =
                selectedItem.kind === 'nameplate'
                  ? customAccessoryToNameplateProduct(selectedItem)
                  : null;
              const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });

              return (
                <motion.div
                  key="marketplace-preview-modal"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
                  onClick={() => setSelectedId(null)}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    className="mac-glass w-full max-w-[420px] rounded-2xl border border-white/15 p-5 space-y-5 shadow-2xl max-h-[90dvh] overflow-y-auto"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                          {getAccessorySlotLabel(selectedItem.kind)}
                        </p>
                        <h2
                          className="text-lg font-bold text-white truncate mt-0.5"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {selectedItem.name}
                        </h2>
                        <p className="text-xs text-white/55 mt-0.5">
                          by @{selectedItem.creatorUsername}
                          {selectedItem.salesCount > 0 && (
                            <span className="text-white/40 tabular-nums">
                              {' '}· {selectedItem.salesCount} owned
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close preview"
                        className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Live Preview */}
                    <div className="flex justify-center">
                      {selectedItem.kind === 'nameplate' && nameplateObj ? (
                        <div className="w-full rounded-xl bg-[#111214] border border-white/12 p-3 space-y-1.5">
                          <div className="relative overflow-visible rounded-lg px-3 py-2 flex items-center gap-2.5 bg-white/[0.06] border border-white/15">
                            <NameplateBackdrop
                              nameplate={nameplateObj}
                              animate
                              roundedClass="rounded-lg"
                            />
                            <div className="relative z-10 shrink-0 overflow-visible">
                              <AvatarMedia
                                avatarUrl={user.avatarUrl}
                                avatarColor={user.avatarColor}
                                avatarCrop={user.avatarCrop}
                                sizeClass="w-9 h-9"
                                logoClass="w-6 h-6"
                                decorationAsset={previewDeco}
                                decorationAnimate
                              />
                              <PresenceDot
                                status={(() => {
                                  const s = normalizeUserStatus(user.status);
                                  return s === 'invisible' ? 'offline' : s;
                                })()}
                                size="sm"
                                ringColor="#111214"
                                className="absolute -bottom-0.5 -right-0.5 z-30"
                              />
                            </div>
                            <div className="relative z-10 min-w-0 flex-1">
                              <span
                                className={`block text-sm font-semibold text-white truncate ${namePres.className}`}
                                style={namePres.style}
                              >
                                {user.displayName || user.username}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="w-full max-w-[292px]">
                          <ProfileCard
                            profile={user}
                            globalBadges={globalBadges}
                            globalRanks={globalRanks}
                            guildTag={guildTag}
                            disableMusicAutoplay
                            decorationIdOverride={
                              selectedItem.kind === 'avatar-decoration'
                                ? selectedItem.id
                                : undefined
                            }
                            effectIdOverride={
                              selectedItem.kind === 'profile-effect'
                                ? selectedItem.id
                                : undefined
                            }
                            frameIdOverride={
                              selectedItem.kind === 'profile-frame'
                                ? selectedItem.id
                                : undefined
                            }
                            petIdOverride={
                              selectedItem.kind === 'pet'
                                ? selectedItem.id
                                : undefined
                            }
                          />
                        </div>
                      )}
                    </div>

                    {selectedItem.description && (
                      <p className="text-xs text-white/65 leading-relaxed">
                        {selectedItem.description}
                      </p>
                    )}

                    {actionError && (
                      <p className="text-xs font-medium text-rose-300">{actionError}</p>
                    )}

                    {justBoughtId === selectedItem.id && !equipped && (
                      <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Added to your owned accessories. Click Equip to wear it now.</span>
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2.5 pt-3 border-t border-white/10">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 tabular-nums">
                        {!owned && (
                          <>
                            <img
                              src="/stars.png"
                              alt=""
                              aria-hidden="true"
                              className="w-4 h-4 object-contain shrink-0"
                            />
                            <span>{selectedItem.price.toLocaleString()} Stars</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedId(null)}
                          className="h-9 px-3.5 rounded-lg text-xs font-medium text-white/65 hover:text-white cursor-pointer"
                        >
                          Close
                        </button>

                        {!owned ? (
                          <button
                            type="button"
                            disabled={busyAction !== null || userStars < selectedItem.price}
                            onClick={() => handleBuy(selectedItem)}
                            className="h-9 px-4 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                          >
                            {busyAction === 'buy' ? (
                              <span>Buying...</span>
                            ) : userStars < selectedItem.price ? (
                              <span>Not enough Stars</span>
                            ) : (
                              <>
                                <span>Buy</span>
                                <span className="inline-flex items-center gap-1 text-black/80 tabular-nums">
                                  ·{' '}
                                  <img
                                    src="/stars.png"
                                    alt=""
                                    aria-hidden="true"
                                    className="w-3.5 h-3.5 object-contain shrink-0"
                                  />
                                  {selectedItem.price.toLocaleString()}
                                </span>
                              </>
                            )}
                          </button>
                        ) : (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleEquipToggle(selectedItem)}
                          className={`h-9 px-5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            equipped
                              ? 'bg-white/[0.12] hover:bg-white/[0.2] text-white border border-white/25'
                              : 'bg-white hover:bg-neutral-200 text-black'
                          }`}
                        >
                          {busyAction === 'equip'
                            ? 'Updating...'
                            : equipped
                              ? 'Unequip'
                              : 'Equip'}
                        </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })()}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
