import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  LogOut,
  Mail,
  Palette,
  UserCog,
  X,
} from 'lucide-react';
import {
  USER_STATUS_OPTIONS,
  changeUserEmail,
  changeUserPassword,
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
  onUserUpdated: (updated: UserProfile) => void;
  onEditProfile: (subTab?: 'identity' | 'appearance' | 'links-widgets' | 'gallery' | 'status-badges') => void;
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
  onUserUpdated,
  onEditProfile,
  onOpenNameStyles,
  onOpenDecorations,
  onOpenSwitchAccounts,
  onRequestLogout,
}: MyAccountSettingsTabProps) {
  const [showEmail, setShowEmail] = useState(false);

  // Change Email dialog state
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [showEmailPw, setShowEmailPw] = useState(false);
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState('');

  // Change Password dialog state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [showPwCurrent, setShowPwCurrent] = useState(false);
  const [showPwNew, setShowPwNew] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState('');

  const [accountToast, setAccountToast] = useState<string | null>(null);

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

  function showSuccessToast(message: string) {
    setAccountToast(message);
    window.setTimeout(() => {
      setAccountToast((prev) => (prev === message ? null : prev));
    }, 3600);
  }

  function openEmailModal() {
    setNewEmailInput(user.email || '');
    setEmailCurrentPassword('');
    setShowEmailPw(false);
    setEmailError('');
    setEmailModalOpen(true);
  }

  function openPasswordModal() {
    setPwCurrent('');
    setPwNew('');
    setPwConfirm('');
    setShowPwCurrent(false);
    setShowPwNew(false);
    setPwError('');
    setPasswordModalOpen(true);
  }

  async function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault();
    if (emailSaving) return;
    setEmailSaving(true);
    setEmailError('');
    const res = await changeUserEmail(user, {
      newEmail: newEmailInput,
      currentPassword: emailCurrentPassword,
    });
    setEmailSaving(false);
    if (!res.ok || !res.user) {
      setEmailError(res.error || 'Could not update email.');
      return;
    }
    onUserUpdated(res.user);
    setEmailModalOpen(false);
    showSuccessToast('Email address updated.');
  }

  async function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pwSaving) return;
    setPwSaving(true);
    setPwError('');
    const res = await changeUserPassword(user, {
      currentPassword: pwCurrent,
      newPassword: pwNew,
      confirmPassword: pwConfirm,
    });
    setPwSaving(false);
    if (!res.ok) {
      setPwError(res.error || 'Could not update password.');
      return;
    }
    setPasswordModalOpen(false);
    showSuccessToast('Password updated successfully.');
  }

  return (
    <div className="space-y-7 max-w-[680px]">
      <div className="border-b border-white/10 pb-4 flex items-center justify-between gap-3">
        <h1
          className="text-[20px] font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          My Account
        </h1>
        {accountToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{accountToast}</span>
          </div>
        )}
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
              className="h-10 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Edit Profile
            </button>
          </div>

          <div className="divide-y divide-white/[0.07]">
            <div className="py-4 sm:py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Display Name</p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  {displayName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEditProfile('identity')}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="py-4 sm:py-3 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-white/45">Username</p>
                <p className="text-sm font-medium text-white truncate mt-0.5">
                  @{draft.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onEditProfile('identity')}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>

            <div className="py-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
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
              <div className="flex items-center gap-2 shrink-0">
                {user.email && (
                  <button
                    type="button"
                    onClick={() => setShowEmail((prev) => !prev)}
                    className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                <button
                  type="button"
                  onClick={openEmailModal}
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>

            <div className="pt-4 sm:pt-3 flex items-center justify-between gap-4">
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
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/85 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Password & Security */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-medium text-white/55">Password &amp; Security</h2>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] divide-y divide-white/[0.07]">
          <div className="px-4 py-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <KeyRound className="w-4 h-4 text-white/65 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">Password</p>
                <p className="text-xs text-white/45">
                  Verify your current password to set a new one
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openPasswordModal}
              className="h-10 sm:h-8 w-full sm:w-auto px-4 sm:px-3.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Change Password
            </button>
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
            className="w-full min-h-[56px] px-4 py-3.5 sm:py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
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
            className="w-full min-h-[56px] px-4 py-3.5 sm:py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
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
            className="w-full min-h-[56px] px-4 py-3.5 sm:py-3 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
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
      <section className="border-t border-white/[0.08] pt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpenSwitchAccounts}
          className="h-11 sm:h-9 flex-1 sm:flex-initial px-4 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-white inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Switch Accounts ({savedAccountsCount})</span>
        </button>

        <button
          type="button"
          onClick={onRequestLogout}
          className="h-11 sm:h-9 flex-1 sm:flex-initial px-4 rounded-lg border border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Log Out</span>
        </button>
      </section>

      {/* Change Email Modal */}
      {emailModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => !emailSaving && setEmailModalOpen(false)}
          >
            <form
              onSubmit={handleSaveEmail}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0e1015] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center">
                    <Mail className="w-4 h-4 text-white/85" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Change Email</h2>
                    <p className="text-xs text-white/50">
                      Enter your new email and confirm with your password
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={emailSaving}
                  onClick={() => setEmailModalOpen(false)}
                  aria-label="Close modal"
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/75">New Email</span>
                  <input
                    type="email"
                    required
                    value={newEmailInput}
                    onChange={(e) => setNewEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/50 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/75">
                    Current Password
                  </span>
                  <div className="relative">
                    <input
                      type={showEmailPw ? 'text' : 'password'}
                      required
                      value={emailCurrentPassword}
                      onChange={(e) => setEmailCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full h-11 sm:h-10 pl-3 pr-11 rounded-lg bg-black/50 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmailPw((v) => !v)}
                      aria-label={showEmailPw ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                    >
                      {showEmailPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>
              </div>

              {emailError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
                  {emailError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={emailSaving}
                  onClick={() => setEmailModalOpen(false)}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={emailSaving}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                >
                  {emailSaving ? 'Saving...' : 'Save Email'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Change Password Modal */}
      {passwordModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => !pwSaving && setPasswordModalOpen(false)}
          >
            <form
              onSubmit={handleSavePassword}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0e1015] p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center">
                    <KeyRound className="w-4 h-4 text-white/85" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Change Password</h2>
                    <p className="text-xs text-white/50">
                      Update your login password anytime
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pwSaving}
                  onClick={() => setPasswordModalOpen(false)}
                  aria-label="Close modal"
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/75">
                    Current Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPwCurrent ? 'text' : 'password'}
                      required
                      value={pwCurrent}
                      onChange={(e) => setPwCurrent(e.target.value)}
                      placeholder="Enter current password"
                      className="w-full h-11 sm:h-10 pl-3 pr-11 rounded-lg bg-black/50 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwCurrent((v) => !v)}
                      aria-label={showPwCurrent ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                    >
                      {showPwCurrent ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/75">
                    New Password
                  </span>
                  <div className="relative">
                    <input
                      type={showPwNew ? 'text' : 'password'}
                      required
                      minLength={4}
                      value={pwNew}
                      onChange={(e) => setPwNew(e.target.value)}
                      placeholder="At least 4 characters"
                      className="w-full h-11 sm:h-10 pl-3 pr-11 rounded-lg bg-black/50 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwNew((v) => !v)}
                      aria-label={showPwNew ? 'Hide password' : 'Show password'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                    >
                      {showPwNew ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-white/75">
                    Confirm New Password
                  </span>
                  <input
                    type={showPwNew ? 'text' : 'password'}
                    required
                    minLength={4}
                    value={pwConfirm}
                    onChange={(e) => setPwConfirm(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full h-11 sm:h-10 px-3 rounded-lg bg-black/50 border border-white/15 text-[16px] sm:text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/40"
                  />
                </label>
              </div>

              {pwError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
                  {pwError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={pwSaving}
                  onClick={() => setPasswordModalOpen(false)}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                >
                  {pwSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
