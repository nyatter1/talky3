import { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Trash2, X } from 'lucide-react';
import type { GlobalRank } from '../lib/ranks';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import {
  deleteCustomAccessory,
  getAccessorySlotLabel,
  reviewCustomAccessorySubmission,
  type CustomAccessoryRecord,
  type CustomAccessoryStatus,
} from '../lib/customAccessories';
import {
  customAccessoryToDecorationProduct,
  customAccessoryToFrameProduct,
} from '../lib/vitroCatalog';
import { customAccessoryToEffectProduct } from '../lib/profileEffects';
import { customAccessoryToNameplateProduct } from '../lib/nameplates';
import { AvatarMedia } from './ProfileMedia';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { NameplateBackdrop } from './NameplateBackdrop';

interface AdminAccessoryApprovalsTabProps {
  actingUser: UserProfile;
  customAccessories: CustomAccessoryRecord[];
  globalRanks?: GlobalRank[];
}

export function AdminAccessoryApprovalsTab({
  actingUser,
  customAccessories,
  globalRanks,
}: AdminAccessoryApprovalsTabProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | CustomAccessoryStatus>('pending');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let declined = 0;
    for (const item of customAccessories) {
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'approved') approved += 1;
      else declined += 1;
    }
    return { pending, approved, declined, all: customAccessories.length };
  }, [customAccessories]);

  const visibleItems = useMemo(
    () =>
      statusFilter === 'all'
        ? customAccessories
        : customAccessories.filter((item) => item.status === statusFilter),
    [customAccessories, statusFilter],
  );

  async function handleReview(
    item: CustomAccessoryRecord,
    decision: 'approved' | 'declined',
  ) {
    if (busyId) return;
    setBusyId(item.id);
    setErrorMsg('');
    try {
      const res = await reviewCustomAccessorySubmission({
        actingUser,
        globalRanks,
        accessory: item,
        decision,
        note: notesById[item.id] ?? '',
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not review submission.');
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: CustomAccessoryRecord) {
    if (busyId) return;
    setBusyId(item.id);
    setErrorMsg('');
    try {
      const res = await deleteCustomAccessory(actingUser, item, globalRanks);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not remove accessory.');
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4">
        <h1
          className="text-[20px] font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Accessory Approvals
        </h1>
        <p className="mt-1 text-xs text-white/55">
          Review custom profile accessory uploads from users. Approving grants ownership to the creator and publishes public items to the DM Store.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10 w-full sm:w-fit">
        {(
          [
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'approved', label: `Approved (${counts.approved})` },
            { id: 'declined', label: `Declined (${counts.declined})` },
            { id: 'all', label: `All (${counts.all})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors cursor-pointer tabular-nums ${
              statusFilter === tab.id
                ? 'bg-white/[0.15] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && <p className="text-xs font-medium text-rose-300">{errorMsg}</p>}

      {visibleItems.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] py-12 px-6 text-center">
          <p className="text-sm font-medium text-white/75">
            No {statusFilter === 'all' ? '' : statusFilter} accessory submissions.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const busy = busyId === item.id;
            const noteVal = notesById[item.id] ?? item.reviewNote ?? '';

            return (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-4 flex flex-col md:flex-row gap-4"
              >
                {/* Visual Preview */}
                <div className="w-full md:w-36 h-32 rounded-lg bg-black/55 border border-white/10 overflow-hidden flex items-center justify-center shrink-0 relative">
                  {item.kind === 'avatar-decoration' && (
                    <AvatarMedia
                      avatarUrl={item.creatorAvatarUrl}
                      avatarColor="#262626"
                      avatarCrop={DEFAULT_CROP}
                      sizeClass="w-16 h-16"
                      logoClass="w-9 h-9"
                      decorationAsset={customAccessoryToDecorationProduct(item).items[0]?.asset ?? null}
                      decorationAnimate
                    />
                  )}
                  {item.kind === 'profile-effect' && (
                    <ProfileEffectOverlay effect={customAccessoryToEffectProduct(item)} />
                  )}
                  {item.kind === 'nameplate' && (
                    <div className="w-full px-2">
                      <div className="relative h-12 rounded-lg overflow-hidden border border-white/15 bg-black/50 flex items-center px-2 gap-2">
                        <NameplateBackdrop
                          nameplate={customAccessoryToNameplateProduct(item)}
                          animate
                          roundedClass="rounded-lg"
                        />
                        <span className="relative z-10 text-xs font-semibold text-white truncate">
                          {item.creatorDisplayName}
                        </span>
                      </div>
                    </div>
                  )}
                  {item.kind === 'profile-frame' && (
                    <div className="relative w-[68px] h-[92px]">
                      <ProfileFrameOverlay
                        frame={customAccessoryToFrameProduct(item)}
                        order="back"
                        targetWidth={68}
                      />
                      <div className="w-full h-full rounded-lg bg-[#111111] border border-white/15 relative z-10" />
                      <ProfileFrameOverlay
                        frame={customAccessoryToFrameProduct(item)}
                        order="front"
                        targetWidth={68}
                      />
                    </div>
                  )}
                  {item.kind === 'pet' && (
                    <div className="flex flex-col items-center justify-center gap-1.5 p-2">
                      <img
                        src={item.assetUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        style={{ imageRendering: 'pixelated' }}
                        className="w-16 h-16 object-contain"
                      />
                      <span className="text-[10px] text-white/60 truncate max-w-[120px]">
                        @{item.creatorUsername}
                      </span>
                    </div>
                  )}
                </div>

                {/* Details + Actions */}
                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </h2>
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
                      <p className="text-xs text-white/55 mt-0.5">
                        {getAccessorySlotLabel(item.kind)} · Submitted by{' '}
                        <span className="text-white/85 font-medium">
                          {item.creatorDisplayName}
                        </span>{' '}
                        (@{item.creatorUsername})
                      </p>
                      <p className="text-[11px] text-white/45 mt-0.5 inline-flex items-center gap-1.5 flex-wrap">
                        {item.isPublicInMarketplace ? (
                          <>
                            <Eye className="w-3 h-3" />
                            <span>Public in Store on approval</span>
                            <span className="inline-flex items-center gap-1 text-amber-200/90 font-semibold tabular-nums">
                              · <img src="/stars.png" alt="" className="w-3 h-3 object-contain" />
                              {item.price.toLocaleString()}
                            </span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>Private to creator only</span>
                          </>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(item)}
                      aria-label={`Delete ${item.name}`}
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-white/55 hover:text-rose-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>

                  {item.description && (
                    <p className="text-xs text-white/70">{item.description}</p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-2">
                    <input
                      type="text"
                      maxLength={200}
                      value={noteVal}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional review note..."
                      className="flex-1 min-w-0 h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReview(item, 'approved')}
                        className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-black inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleReview(item, 'declined')}
                        className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-rose-500/25 border border-white/15 hover:border-rose-400/40 text-xs font-semibold text-white inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
