import { useState } from 'react';
import {
  ArrowLeftRight,
  ChevronRight,
  Eye,
  EyeOff,
  Layers,
  LogOut,
  Palette,
  UserCog,
} from 'lucide-react';
import {
  USER_STATUS_OPTIONS,
  normalizeUserStatus,
  type UserProfile,
} from '../lib/storage';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import {
  getCachedGlobalRanks,
  getUserGlobalRank,
  type GlobalRank,
} from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { buildUserNamePresentation } from '../lib/userStyles';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { PresenceDot } from './StatusIndicator';
import {
  GuildTagInline,
  RankBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';

interface MyAccountSettingsTabProps {
  user: UserProfile;
  draft: UserProfile;
  savedAccountsCount: number;
  globalBadges: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag: ResolvedGuildTag | null;
  onEditProfile: (subTab?: 'identity' | 'appearance' | 'links-widgets' | 'status-badges') => void;
  onOpenNameStyles: () => void;
  onOpenDecorations: () => void;
  onOpenSwitchAccounts: () => void;
  onRequestLogout: () => void;
}

function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, Math.max(3, local.length - 2)))}@${domain}`;
}

export function MyAccountSettingsTab({
  user,
  draft,
  savedAccountsCount,
  globalBadges,
  globalRanks,
  guildTag,
  onEditProfile,
  onOpenNameStyles,
  onOpenDecorations,
  onOpenSwitchAccounts,
  onRequestLogout,
}: MyAccountSettingsTabProps) {
  const [showEmail, setShowEmail] = useState(false);

  const normalizedStatus = normalizeUserStatus(draft.status);
  const statusMeta =
    USER_STATUS_OPTIONS.find((opt) => opt.id === normalizedStatus) ??
    USER_STATUS_OPTIONS[0];
  const namePresentation = buildUserNamePresentation(draft.nameStyle);
  const deco = getAvatarDecorationById(draft.avatarDecorationId);
  const decoAsset = deco?.items?.[0]?.asset ?? null;
  const equippedBadges = getUserEquippedBadges(globalBadges, draft);
  const resolvedRanks = globalRanks ?? getCachedGlobalRanks();
  const globalRank = getUserGlobalRank(draft, resolvedRanks);
  const displayName = draft.displayName.trim() || draft.username || 'User';

  return (
    <div className="space-y-7 max-w-[680px]">
      <div className="border-b border-white/10 pb-4">
        <h1
          className="text-[20px] font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          My Account
        </h1>
      </div>

      {/* Account Overview */}
      <section className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <div className="relative h-20 sm:h-24 w-full overflow-hidden">
          <BannerMedia
            bannerUrl={draft.bannerUrl}
            bannerColor={draft.bannerColor}
            bannerCrop={draft.bannerCrop}
            heightClass="h-20 sm:h-24"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"
            aria-hidden="true"
          />
        </div>

        <div className="px-4 sm:px-5 pb-4">
          <div className="flex flex-wrap items-end justify-between gap-3 -mt-8 relative z-10 pb-4 border-b border-white/[0.08]">
            <div className="flex items-end gap-3 min-w-0">
              <div className="relative rounded-full p-1 bg-[#0c0c0c] shrink-0">
                <AvatarMedia
                  avatarUrl={draft.avatarUrl}
                  avatarColor={draft.avatarColor}
                  avatarCrop={draft.avatarCrop}
                  sizeClass="w-16 h-16"
                  logoClass="w-9 h-9"
                  decorationAsset={decoAsset}
                />
                <span className="absolute bottom-1 right-1 z-20">
                  <PresenceDot
                    status={normalizedStatus === 'invisible' ? 'offline' : normalizedStatus}
                    size="md"
                    ringColor="#0c0c0c"
                  />
                </span>
              </div>

              <div className="pb-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-base sm:text-lg font-bold text-white truncate ${namePresentation.className}`}
                    style={namePresentation.style}
                  >
                    {displayName}
                  </span>
                  <VerifiedBadgeInline verified={draft.verified} size="sm" />
                  <GuildTagInline guildTag={guildTag} compact />
                  <RankBadgeInline rank={globalRank} compact />
                  <UserBadgesInline badges={equippedBadges} size="sm" />
                </div>
                <p className="text-xs text-white/50 truncate mt-0.5">
                  @{draft.username} · {statusMeta.label}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onEditProfile('identity')}
              className="h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Profile
            </button>
          </div>

          <div className="divide-y divide-white/[0.07]">
            <div className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Display Name</p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  {displayName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEditProfile('identity')}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Username</p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  @{draft.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEditProfile('identity')}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Email</p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  {user.email
                    ? showEmail
                      ? user.email
                      : maskEmail(user.email)
                    : 'No email on file'}
                </p>
              </div>
              {user.email && (
                <button
                  type="button"
                  onClick={() => setShowEmail((prev) => !prev)}
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {showEmail ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="pt-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Status</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <PresenceDot
                    status={normalizedStatus === 'invisible' ? 'offline' : normalizedStatus}
                    size="sm"
                    ringColor="#0a0a0a"
                  />
                  <span className="text-sm font-medium text-white truncate">
                    {statusMeta.label}
                    {draft.customStatusText ? ` — ${draft.customStatusText}` : ''}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEditProfile('status-badges')}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Personalization */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-medium text-white/55">Customize</h2>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] divide-y divide-white/[0.07]">
          <button
            type="button"
            onClick={onOpenNameStyles}
            className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Palette className="w-4 h-4 text-white/65 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">Name Styles</p>
                <p className="text-xs text-white/45 truncate">
                  Font, gradient, and text effect
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onEditProfile('appearance')}
            className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <UserCog className="w-4 h-4 text-white/65 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">Appearance &amp; Media</p>
                <p className="text-xs text-white/45 truncate">
                  Avatar, banner, backdrop, and theme colors
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenDecorations}
            className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Layers className="w-4 h-4 text-white/65 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">Collectibles</p>
                <p className="text-xs text-white/45 truncate">
                  Avatar decorations, effects, and frames
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-white/35 shrink-0" />
          </button>
        </div>
      </section>

      {/* Session */}
      <section className="border-t border-white/[0.08] pt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpenSwitchAccounts}
          className="h-9 px-4 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Switch Accounts ({savedAccountsCount})</span>
        </button>

        <button
          type="button"
          onClick={onRequestLogout}
          className="h-9 px-4 rounded-lg border border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log Out</span>
        </button>
      </section>
    </div>
  );
}
