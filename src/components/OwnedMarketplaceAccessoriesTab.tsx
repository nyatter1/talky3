import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Search, ShoppingBag, X } from 'lucide-react';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { normalizeUserStatus, type UserProfile } from '../lib/storage';
import {
  CUSTOM_ACCESSORY_SLOTS,
  equipCustomAccessoryForUser,
  getAccessorySlotLabel,
  isCustomAccessoryEquipped,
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
import { buildUserNamePresentation } from '../lib/userStyles';
import { AvatarMedia } from './ProfileMedia';
import { ProfileCard } from './ProfileCard';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { NameplateBackdrop } from './NameplateBackdrop';
import { PresenceDot } from './StatusIndicator';

interface OwnedMarketplaceAccessoriesTabProps {
  user: UserProfile;
  customAccessories: CustomAccessoryRecord[];
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  onUserUpdated: (updated: UserProfile) => void;
  onEquipInDraft?: (kind: CustomAccessoryKind, id: string | null) => void;
  onOpenMarketplace?: () => void;
}

export function OwnedMarketplaceAccessoriesTab({
  user,
  customAccessories,
  globalBadges = [],
  globalRanks,
  guildTag,
  onUserUpdated,
  onEquipInDraft,
  onOpenMarketplace,
}: OwnedMarketplaceAccessoriesTabProps) {
  const [slotFilter, setSlotFilter] = useState<'all' | CustomAccessoryKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const ownedItems = useMemo(
    () => customAccessories.filter((item) => userOwnsCustomAccessory(user, item)),
    [customAccessories, user],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ownedItems.filter((item) => {
      if (slotFilter !== 'all' && item.kind !== slotFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.creatorUsername.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [ownedItems, slotFilter, searchQuery]);

  const previewItem = useMemo(
    () => ownedItems.find((item) => item.id === previewId) ?? null,
    [ownedItems, previewId],
  );

  async function handleEquipToggle(item: CustomAccessoryRecord) {
    if (busyId) return;
    setBusyId(item.id);
    setErrorMsg('');
    try {
      const equipped = isCustomAccessoryEquipped(user, item);
      if (equipped) {
        const res = await unequipCustomAccessorySlotForUser(user, item.kind);
        if (!res.ok || !res.user) {
          setErrorMsg(res.error || 'Could not unequip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, null);
        onUserUpdated(res.user);
      } else {
        const res = await equipCustomAccessoryForUser(user, item);
        if (!res.ok || !res.user) {
          setErrorMsg(res.error || 'Could not equip accessory.');
          return;
        }
        onEquipInDraft?.(item.kind, item.id);
        onUserUpdated(res.user);
      }
    } finally {
      setBusyId(null);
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
            Owned Marketplace Accessories
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Vitro accessories you have created or acquired from the Store.
          </p>
        </div>

        {onOpenMarketplace && (
          <button
            type="button"
            onClick={onOpenMarketplace}
            className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-white/75" />
            <span>Browse Store</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-black/40 border border-white/10">
          <button
            type="button"
            onClick={() => setSlotFilter('all')}
            className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-center transition-colors cursor-pointer ${
              slotFilter === 'all'
                ? 'bg-white/[0.15] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            All ({ownedItems.length})
          </button>
          {CUSTOM_ACCESSORY_SLOTS.map((slot) => (
            <button
              key={slot.kind}
              type="button"
              onClick={() => setSlotFilter(slot.kind)}
              className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-center transition-colors cursor-pointer ${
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
            placeholder="Filter owned..."
            className="w-full h-11 sm:h-9 pl-8 pr-8 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && <p className="text-xs font-medium text-rose-300">{errorMsg}</p>}

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] py-14 px-6 text-center space-y-2">
          <p className="text-sm font-medium text-white/80">
            {ownedItems.length === 0
              ? 'No owned marketplace accessories yet'
              : 'No owned accessories match this filter'}
          </p>
          <p className="text-xs text-white/45 max-w-sm mx-auto">
            {ownedItems.length === 0
              ? 'Buy accessories with Stars in the Store or submit your own for approval.'
              : 'Try clearing your filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => {
            const equipped = isCustomAccessoryEquipped(user, item);
            const hovered = hoveredId === item.id;
            const busy = busyId === item.id;
            const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });

            return (
              <div
                key={item.id}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId((curr) => (curr === item.id ? null : curr))}
                className={`mac-glass-subtle rounded-xl p-3 flex flex-col gap-3 transition-colors ${
                  equipped
                    ? 'border-white/65 bg-white/[0.09]'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewId(item.id)}
                  className="w-full text-left cursor-pointer"
                >
                  {item.kind === 'avatar-decoration' && (
                    <div className="w-full h-28 rounded-lg bg-black/55 border border-white/10 flex items-center justify-center">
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
                  )}

                  {item.kind === 'profile-effect' && (
                    <div className="relative w-full h-28 rounded-lg overflow-hidden bg-black/60 border border-white/10">
                      {item.assetType === 'video' ? (
                        hovered ? (
                          <ProfileEffectOverlay effect={customAccessoryToEffectProduct(item)} />
                        ) : (
                          <video
                            src={item.assetUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        )
                      ) : (
                        <img
                          src={item.assetUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                  )}

                  {item.kind === 'nameplate' && (
                    <div className="w-full h-28 rounded-lg bg-[#0d0e12] border border-white/10 px-3 flex items-center justify-center">
                      <div className="relative w-full h-12 rounded-lg overflow-hidden bg-black/50 border border-white/15 px-2.5 flex items-center gap-2">
                        <NameplateBackdrop
                          nameplate={customAccessoryToNameplateProduct(item)}
                          animate={hovered}
                          roundedClass="rounded-lg"
                        />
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
                  )}

                  {item.kind === 'profile-frame' && (
                    <div className="w-full h-28 rounded-lg bg-black/55 border border-white/10 flex items-center justify-center">
                      <div className="relative w-[72px] h-[94px]">
                        <ProfileFrameOverlay
                          frame={customAccessoryToFrameProduct(item)}
                          order="back"
                          targetWidth={72}
                        />
                        <div className="w-full h-full rounded-lg bg-[#111111] border border-white/15 relative z-10 overflow-hidden">
                          <div className="h-5 bg-white/10" />
                          <div className="px-1.5">
                            <div className="-mt-2.5 w-5 h-5 rounded-full bg-neutral-700 border-2 border-[#111111]" />
                          </div>
                        </div>
                        <ProfileFrameOverlay
                          frame={customAccessoryToFrameProduct(item)}
                          order="front"
                          targetWidth={72}
                        />
                      </div>
                    </div>
                  )}

                  {item.kind === 'pet' && (
                    <div className="w-full h-28 rounded-lg bg-black/55 border border-white/10 flex items-center justify-center p-3">
                      <img
                        src={item.assetUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        style={{ imageRendering: 'pixelated' }}
                        className="w-16 h-16 object-contain pointer-events-none select-none"
                      />
                    </div>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">{item.name}</p>
                    <p className="text-[11px] text-white/45 truncate">
                      {getAccessorySlotLabel(item.kind)} · @{item.creatorUsername}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleEquipToggle(item)}
                    className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                      equipped
                        ? 'bg-white/[0.12] hover:bg-white/[0.2] text-white border border-white/25'
                        : 'bg-white hover:bg-neutral-200 text-black'
                    }`}
                  >
                    {busy ? '...' : equipped ? 'Unequip' : 'Equip'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {previewItem && (() => {
              const equipped = isCustomAccessoryEquipped(user, previewItem);
              const previewDeco =
                previewItem.kind === 'avatar-decoration'
                  ? customAccessoryToDecorationProduct(previewItem).items[0]?.asset ?? null
                  : getAvatarDecorationById(user.avatarDecorationId)?.items[0]?.asset ?? null;
              const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });

              return (
                <motion.div
                  key="owned-accessory-preview"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
                  onClick={() => setPreviewId(null)}
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: 6 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    onClick={(e) => e.stopPropagation()}
                    className="mac-glass w-full max-w-[400px] rounded-2xl border border-white/15 p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                          {getAccessorySlotLabel(previewItem.kind)}
                        </p>
                        <h2
                          className="text-lg font-bold text-white truncate"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {previewItem.name}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewId(null)}
                        aria-label="Close preview"
                        className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex justify-center">
                      {previewItem.kind === 'nameplate' ? (
                        <div className="w-full rounded-xl bg-[#111214] border border-white/12 p-3">
                          <div className="relative overflow-visible rounded-lg px-3 py-2 flex items-center gap-2.5 bg-white/[0.06] border border-white/15">
                            <NameplateBackdrop
                              nameplate={customAccessoryToNameplateProduct(previewItem)}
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
                            <span
                              className={`relative z-10 text-sm font-semibold text-white truncate ${namePres.className}`}
                              style={namePres.style}
                            >
                              {user.displayName || user.username}
                            </span>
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
                              previewItem.kind === 'avatar-decoration'
                                ? previewItem.id
                                : undefined
                            }
                            effectIdOverride={
                              previewItem.kind === 'profile-effect'
                                ? previewItem.id
                                : undefined
                            }
                            frameIdOverride={
                              previewItem.kind === 'profile-frame'
                                ? previewItem.id
                                : undefined
                            }
                            petIdOverride={
                              previewItem.kind === 'pet'
                                ? previewItem.id
                                : undefined
                            }
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setPreviewId(null)}
                        className="h-9 px-3.5 rounded-lg text-xs font-medium text-white/65 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        disabled={busyId === previewItem.id}
                        onClick={() => handleEquipToggle(previewItem)}
                        className={`h-9 px-5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          equipped
                            ? 'bg-white/[0.12] hover:bg-white/[0.2] text-white border border-white/25'
                            : 'bg-white hover:bg-neutral-200 text-black'
                        }`}
                      >
                        {equipped ? 'Unequip' : 'Equip'}
                      </button>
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
