import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  KeyRound,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  adminUpdateUserPassword,
  fetchAllAdminUserRecords,
  updateEquippedBadges,
  type AdminUserFullRecord,
  type UserProfile,
} from '../lib/storage';
import {
  ADMIN_EMAIL,
  createGlobalBadge,
  deleteBadgeApplication,
  deleteGlobalBadge,
  isAdminUser,
  isSuperAdmin,
  MAX_EQUIPPED_BADGES,
  reviewBadgeApplication,
  subscribeToAllBadgeApplications,
  updateBadgeAssignments,
  updateBadgeDetails,
  type BadgeApplication,
  type BadgeApplicationStatus,
  type GlobalBadge,
} from '../lib/badges';
import {
  getCachedGlobalRanks,
  GLOBAL_RANK_PERMISSION_ITEMS,
  type GlobalRank,
} from '../lib/ranks';
import {
  deleteStaffApplication,
  STAFF_APPLICATION_QUESTIONS,
  STAFF_APPLICATION_SECTIONS,
  subscribeToAllStaffApplications,
  updateStaffApplicationReview,
  type StaffApplicationRecord,
  type StaffApplicationStatus,
} from '../lib/staffApplications';
import { compressBadgeImage, compressGifFromUrl } from '../lib/mediaCompression';
import { uploadMediaToCloudinary } from '../lib/cloudinary';
import { adminInstantDeleteAccountAndData } from '../lib/adminDelete';
import { BotBadgeInline, RankBadgeInline, VerifiedBadgeInline } from './BadgeStrip';
import { AvatarMedia } from './ProfileMedia';

interface AdminUsersTabProps {
  actingUser: UserProfile;
  globalBadges: GlobalBadge[];
  globalRanks?: GlobalRank[];
}

export function AdminUsersTab({
  actingUser,
  globalBadges,
  globalRanks,
}: AdminUsersTabProps) {
  const [records, setRecords] = useState<AdminUserFullRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [togglingBadgeKey, setTogglingBadgeKey] = useState<string | null>(null);

  const canManagePasswords = isSuperAdmin(actingUser);
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [passwordVisible, setPasswordVisible] = useState<Record<string, boolean>>({});
  const [updatingPasswordId, setUpdatingPasswordId] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [passwordFeedback, setPasswordFeedback] = useState<
    Record<string, { ok: boolean; msg: string }>
  >({});

  async function handleInstantDeleteUser(targetUser: UserProfile) {
    if (!isAdminUser(actingUser) || deletingUserId) return;
    if (targetUser.id === actingUser.id || isSuperAdmin(targetUser)) return;
    setError('');
    setDeletingUserId(targetUser.id);
    const res = await adminInstantDeleteAccountAndData(actingUser, targetUser);
    setDeletingUserId(null);
    if (!res.ok) {
      setError(res.error || 'Could not delete account and data.');
      return;
    }
    const wiped = new Set(res.wipedIds || [targetUser.id]);
    setRecords((prev) => prev.filter((r) => !wiped.has(r.user.id)));
  }

  async function handleUpdatePassword(targetUser: UserProfile) {
    if (!canManagePasswords || updatingPasswordId) return;
    const nextPassword = passwordDrafts[targetUser.id] ?? '';
    setUpdatingPasswordId(targetUser.id);
    setPasswordFeedback((prev) => {
      const copy = { ...prev };
      delete copy[targetUser.id];
      return copy;
    });

    const res = await adminUpdateUserPassword(actingUser, targetUser, nextPassword);
    setUpdatingPasswordId(null);

    if (!res.ok) {
      setPasswordFeedback((prev) => ({
        ...prev,
        [targetUser.id]: {
          ok: false,
          msg: res.error || 'Could not update password.',
        },
      }));
      return;
    }

    setPasswordDrafts((prev) => ({ ...prev, [targetUser.id]: '' }));
    setPasswordFeedback((prev) => ({
      ...prev,
      [targetUser.id]: {
        ok: true,
        msg: `Password updated for @${targetUser.username}.`,
      },
    }));
    setRecords((prev) =>
      prev.map((rec) =>
        rec.user.id === targetUser.id
          ? {
              ...rec,
              auth: {
                userId: targetUser.id,
                email: rec.auth?.email || targetUser.email,
                username: rec.auth?.username || targetUser.username,
                passwordHash: res.passwordHash || rec.auth?.passwordHash || '',
                passwordSalt: res.passwordSalt || rec.auth?.passwordSalt || '',
                createdAt: rec.auth?.createdAt || targetUser.createdAt,
              },
            }
          : rec,
      ),
    );
  }

  async function handleToggleUserBadge(targetUser: UserProfile, badge: GlobalBadge) {
    const key = `${targetUser.id}:${badge.id}`;
    if (togglingBadgeKey) return;
    setTogglingBadgeKey(key);
    const hasBadge = badge.assignedUserIds.includes(targetUser.id);
    const nextAssigned = hasBadge
      ? badge.assignedUserIds.filter((id) => id !== targetUser.id)
      : [...badge.assignedUserIds, targetUser.id];
    const res = await updateBadgeAssignments(
      actingUser,
      badge.id,
      nextAssigned,
      badge.name,
      badge.assignedUserIds,
    );
    setTogglingBadgeKey(null);
    if (!res.ok) {
      setError(res.error || 'Could not update badge assignment.');
    }
  }

  async function loadRecords() {
    setLoading(true);
    setError('');
    const res = await fetchAllAdminUserRecords(actingUser);
    setLoading(false);
    if (!res.ok || !res.records) {
      setError(res.error || 'Could not load users.');
      return;
    }
    setRecords(res.records);
  }

  useEffect(() => {
    loadRecords();
  }, [actingUser.id, actingUser.email]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(({ user, auth }) => {
      return (
        user.email.toLowerCase().includes(q) ||
        user.username.toLowerCase().includes(q) ||
        user.displayName.toLowerCase().includes(q) ||
        user.id.toLowerCase().includes(q) ||
        (auth?.email || '').toLowerCase().includes(q)
      );
    });
  }, [records, search]);

  function handleCopy(key: string, value: string) {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  }

  if (!isAdminUser(actingUser)) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-white/85" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              User Data
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            All registered accounts, profile fields, and stored authentication records. Passwords are stored securely as salted PBKDF2-SHA256 hashes.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRecords}
          disabled={loading}
          className="mac-glass-button px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email, username, display name, or ID..."
            className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
          />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
          {filteredRecords.length} of {records.length} Users
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && records.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/55">
          Loading user records...
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/55">
          No matching user records found.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecords.map(({ user, auth }) => {
            const revealed = Boolean(revealedIds[user.id]);
            const assignedBadges = globalBadges.filter((b) =>
              b.assignedUserIds.includes(user.id),
            );
            const equippedSet = new Set(user.equippedBadgeIds ?? []);

            return (
              <article
                key={user.id}
                className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4 select-text"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarMedia
                      avatarUrl={user.avatarUrl}
                      avatarColor={user.avatarColor}
                      avatarCrop={user.avatarCrop}
                      sizeClass="w-10 h-10"
                      logoClass="w-7 h-7"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-bold text-white truncate">
                          {user.displayName || user.username}
                        </h2>
                        <BotBadgeInline isBot={user.isBot} />
                        <VerifiedBadgeInline verified={user.verified} size="xs" />
                        <RankBadgeInline
                          rank={(globalRanks ?? getCachedGlobalRanks()).find(
                            (r) => r.id === user.staffRankId,
                          )}
                          compact
                        />
                        <span className="text-xs text-white/55">@{user.username}</span>
                        {isSuperAdmin(user) ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/35">
                            Super Admin
                          </span>
                        ) : isAdminUser(user) ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.15] text-white border border-white/30">
                            Full Admin
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-white/75 truncate">{user.email || '—'}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right text-[11px] text-white/45 space-y-0.5 tabular-nums">
                      <p>
                        Created:{' '}
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleString()
                          : auth?.createdAt
                            ? new Date(auth.createdAt).toLocaleString()
                            : '—'}
                      </p>
                      <p>
                        Updated:{' '}
                        {user.updatedAt
                          ? new Date(user.updatedAt).toLocaleString()
                          : '—'}
                      </p>
                    </div>
                    {isAdminUser(actingUser) &&
                      user.id !== actingUser.id &&
                      !isSuperAdmin(user) && (
                        <button
                          type="button"
                          disabled={Boolean(deletingUserId)}
                          onClick={() => void handleInstantDeleteUser(user)}
                          title="Instantly delete account, all database records, and owned bots"
                          className="h-8 px-3 rounded-lg bg-rose-600/90 hover:bg-rose-500 border border-rose-300/45 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            {deletingUserId === user.id ? 'Wiping...' : 'Delete'}
                          </span>
                        </button>
                      )}
                  </div>
                </div>

                {/* Core Account & Auth Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
                  <div className="rounded-lg bg-black/35 border border-white/[0.08] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                        Account & Auth Credentials
                      </span>
                      {auth?.passwordHash && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [user.id]: !prev[user.id],
                            }))
                          }
                          className="text-[11px] font-semibold text-white/70 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          {revealed ? (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Hide Hash</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>Show Hash</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <DataRow
                        label="User ID"
                        value={user.id}
                        copied={copiedKey === `${user.id}-id`}
                        onCopy={() => handleCopy(`${user.id}-id`, user.id)}
                      />
                      <DataRow
                        label="Email"
                        value={auth?.email || user.email || '—'}
                        copied={copiedKey === `${user.id}-email`}
                        onCopy={() =>
                          handleCopy(`${user.id}-email`, auth?.email || user.email)
                        }
                      />
                      <DataRow
                        label="Username"
                        value={auth?.username || user.username}
                        copied={copiedKey === `${user.id}-username`}
                        onCopy={() =>
                          handleCopy(`${user.id}-username`, auth?.username || user.username)
                        }
                      />
                      <DataRow
                        label="Password (PBKDF2 Hash)"
                        value={
                          auth?.passwordHash
                            ? revealed
                              ? auth.passwordHash
                              : `${auth.passwordHash.slice(0, 12)}••••••••••••••••${auth.passwordHash.slice(-6)}`
                            : 'No auth record'
                        }
                        mono
                        copied={copiedKey === `${user.id}-hash`}
                        onCopy={
                          auth?.passwordHash
                            ? () => handleCopy(`${user.id}-hash`, auth.passwordHash)
                            : undefined
                        }
                      />
                      <DataRow
                        label="Password Salt"
                        value={
                          auth?.passwordSalt
                            ? revealed
                              ? auth.passwordSalt
                              : `${auth.passwordSalt.slice(0, 8)}••••••••`
                            : '—'
                        }
                        mono
                        copied={copiedKey === `${user.id}-salt`}
                        onCopy={
                          auth?.passwordSalt
                            ? () => handleCopy(`${user.id}-salt`, auth.passwordSalt)
                            : undefined
                        }
                      />
                    </div>

                    {canManagePasswords && (
                      <div className="pt-2.5 mt-2.5 border-t border-white/[0.08] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/90 inline-flex items-center gap-1">
                            <KeyRound className="w-3 h-3" />
                            Set New Password (Developer Only)
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="relative flex-1 min-w-0">
                            <input
                              type={passwordVisible[user.id] ? 'text' : 'password'}
                              value={passwordDrafts[user.id] ?? ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPasswordDrafts((prev) => ({
                                  ...prev,
                                  [user.id]: val,
                                }));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleUpdatePassword(user);
                                }
                              }}
                              placeholder="Enter new password (min 4 chars)"
                              className="w-full h-10 sm:h-8 pl-3 sm:pl-2.5 pr-9 sm:pr-7 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPasswordVisible((prev) => ({
                                  ...prev,
                                  [user.id]: !prev[user.id],
                                }))
                              }
                              aria-label={
                                passwordVisible[user.id]
                                  ? 'Hide new password'
                                  : 'Show new password'
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                            >
                              {passwordVisible[user.id] ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={
                              updatingPasswordId === user.id ||
                              (passwordDrafts[user.id] ?? '').length < 4
                            }
                            onClick={() => void handleUpdatePassword(user)}
                            className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs sm:text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            {updatingPasswordId === user.id ? 'Saving...' : 'Update'}
                          </button>
                        </div>
                        {passwordFeedback[user.id] && (
                          <p
                            className={`text-[11px] font-medium ${
                              passwordFeedback[user.id].ok
                                ? 'text-emerald-300'
                                : 'text-rose-300'
                            }`}
                          >
                            {passwordFeedback[user.id].msg}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-lg bg-black/35 border border-white/[0.08] p-3 space-y-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                      Profile & Cosmetics
                    </span>
                    <div className="space-y-1.5">
                      <DataRow label="Display Name" value={user.displayName || '—'} />
                      <DataRow label="Pronouns" value={user.pronouns || '—'} />
                      <DataRow label="About Me" value={user.aboutMe || '—'} />
                      <DataRow
                        label="Avatar / Banner Colors"
                        value={`${user.avatarColor} / ${user.bannerColor}`}
                        mono
                      />
                      <DataRow
                        label="Avatar URL"
                        value={user.avatarUrl || 'None'}
                        mono
                        truncate
                      />
                      <DataRow
                        label="Banner URL"
                        value={user.bannerUrl || 'None'}
                        mono
                        truncate
                      />
                      <DataRow
                        label="Backdrop URL"
                        value={user.profileBgUrl || 'None'}
                        mono
                        truncate
                      />
                      <DataRow
                        label="Vitro Cosmetics"
                        value={[
                          user.avatarDecorationId
                            ? `Deco: ${user.avatarDecorationId}`
                            : null,
                          user.profileEffectId
                            ? `Effect: ${user.profileEffectId}`
                            : null,
                          user.profileFrameId
                            ? `Frame: ${user.profileFrameId}`
                            : null,
                          user.nameplateId
                            ? `Nameplate: ${user.nameplateId}`
                            : null,
                          user.petId
                            ? `Pet: ${user.petId}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'None'}
                      />
                    </div>
                  </div>
                </div>

                {/* Badges assign & summary */}
                <div className="pt-2.5 border-t border-white/[0.08] space-y-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold uppercase tracking-wider text-white/45">
                      Badges ({assignedBadges.length} assigned, {(user.equippedBadgeIds ?? []).length}/{MAX_EQUIPPED_BADGES} equipped)
                    </span>
                    {globalBadges.length > 0 && (
                      <span className="text-[10.5px] text-white/40">
                        Click a badge to grant or revoke
                      </span>
                    )}
                  </div>
                  {globalBadges.length === 0 ? (
                    <span className="text-white/40">No global badges created yet</span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {globalBadges.map((badge) => {
                        const isAssigned = badge.assignedUserIds.includes(user.id);
                        const isEquipped = equippedSet.has(badge.id);
                        const busy = togglingBadgeKey === `${user.id}:${badge.id}`;
                        return (
                          <button
                            key={badge.id}
                            type="button"
                            disabled={Boolean(togglingBadgeKey)}
                            onClick={() => handleToggleUserBadge(user, badge)}
                            title={
                              isAssigned
                                ? `Click to remove "${badge.name}" from @${user.username}`
                                : `Click to grant "${badge.name}" to @${user.username}`
                            }
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border transition-colors cursor-pointer disabled:opacity-50 ${
                              isAssigned
                                ? isEquipped
                                  ? 'bg-white/[0.15] border-white/40 text-white'
                                  : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100 hover:bg-emerald-500/25'
                                : 'bg-black/30 border-white/10 text-white/50 hover:text-white hover:border-white/30'
                            }`}
                          >
                            <img
                              src={badge.imageUrl}
                              alt={badge.name}
                              referrerPolicy="no-referrer"
                              className="w-3.5 h-3.5 object-contain"
                            />
                            <span>{badge.name}</span>
                            <span className="text-[9px] uppercase font-bold">
                              {busy ? '...' : isAssigned ? (isEquipped ? 'Equipped' : 'Owned') : '+ Give'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DataRow({
  label,
  value,
  mono = false,
  truncate = false,
  copied = false,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  truncate?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2 text-[11px]">
      <span className="text-white/45 shrink-0">{label}:</span>
      <div className="flex items-center gap-1.5 min-w-0 justify-end">
        <span
          className={`text-white/90 text-right ${mono ? 'font-mono text-[10.5px]' : ''} ${
            truncate ? 'truncate max-w-[140px] sm:max-w-[200px]' : 'break-all'
          }`}
          title={value}
        >
          {value}
        </span>
        {onCopy && (
          <button
            type="button"
            onClick={onCopy}
            title={`Copy ${label}`}
            className="text-white/40 hover:text-white shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3 h-3 text-white" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}

interface AdminBadgesTabProps {
  actingUser: UserProfile;
  globalBadges: GlobalBadge[];
  onUserUpdated: (updated: UserProfile) => void;
  onSyncDraftEquipped?: (badgeIds: string[]) => void;
}

export function AdminBadgesTab({
  actingUser,
  globalBadges,
  onUserUpdated,
  onSyncDraftEquipped,
}: AdminBadgesTabProps) {
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [badgeName, setBadgeName] = useState('');
  const [badgeImageUrl, setBadgeImageUrl] = useState('');
  const [allowApplications, setAllowApplications] = useState(false);
  const [applicationPrompt, setApplicationPrompt] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [editingBadgeId, setEditingBadgeId] = useState<string | null>(null);
  const [editingUserIds, setEditingUserIds] = useState<string[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [editingAllowApps, setEditingAllowApps] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState('');
  const [savingAssign, setSavingAssign] = useState(false);
  const [togglingEquipId, setTogglingEquipId] = useState<string | null>(null);

  const [badgeApps, setBadgeApps] = useState<BadgeApplication[]>([]);
  const [appStatusFilter, setAppStatusFilter] = useState<'all' | BadgeApplicationStatus>('pending');
  const [appSearch, setAppSearch] = useState('');
  const [appNotes, setAppNotes] = useState<Record<string, string>>({});
  const [busyAppId, setBusyAppId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setUsersLoading(true);
    fetchAllAdminUserRecords(actingUser)
      .then((res) => {
        if (!active) return;
        setUsersLoading(false);
        if (res.ok && res.records) {
          setAllUsers(res.records.map((r) => r.user));
        }
      })
      .catch(() => {
        if (active) setUsersLoading(false);
      });
    const unsubApps = subscribeToAllBadgeApplications(setBadgeApps);
    return () => {
      active = false;
      unsubApps();
    };
  }, [actingUser.id, actingUser.email]);

  const filteredUsers = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [allUsers, recipientSearch]);

  const filteredAssignUsers = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    if (!q) return allUsers;
    return allUsers.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [allUsers, assignSearch]);

  const badgeAppCounts = useMemo(
    () => ({
      all: badgeApps.length,
      pending: badgeApps.filter((a) => a.status === 'pending').length,
      accepted: badgeApps.filter((a) => a.status === 'accepted').length,
      declined: badgeApps.filter((a) => a.status === 'declined').length,
    }),
    [badgeApps],
  );

  const filteredBadgeApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return badgeApps.filter((a) => {
      if (appStatusFilter !== 'all' && a.status !== appStatusFilter) return false;
      if (!q) return true;
      return (
        a.badgeName.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        a.displayName.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    });
  }, [badgeApps, appStatusFilter, appSearch]);

  const equippedIds = actingUser.equippedBadgeIds ?? [];
  const equippedSet = useMemo(() => new Set(equippedIds), [equippedIds]);

  async function handlePickImage(file: File | undefined) {
    if (!file) return;
    const isGif =
      file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setError('Please pick a PNG, JPG, WEBP, or GIF badge image.');
      return;
    }

    setError('');
    setStatusMsg('');
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read file.'));
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });

      let blob: Blob;
      let removedBg: 'white' | 'green' | 'black' | null = null;
      if (isGif) {
        blob = await compressGifFromUrl(dataUrl, 'badge');
      } else {
        const processed = await compressBadgeImage(dataUrl);
        blob = processed.blob;
        removedBg = processed.removedBackground;
      }
      const url = await uploadMediaToCloudinary(blob, 'badge', isGif, file.name);
      setBadgeImageUrl(url);
      if (removedBg) {
        setStatusMsg(`Auto-removed ${removedBg} background while keeping interior colors.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload badge image.');
    } finally {
      setUploadingImage(false);
    }
  }

  function toggleRecipient(userId: string) {
    setSelectedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  async function handleCreateBadge(e: React.FormEvent) {
    e.preventDefault();
    if (creating || uploadingImage) return;
    setError('');
    setStatusMsg('');
    setCreating(true);

    const res = await createGlobalBadge(actingUser, {
      name: badgeName,
      imageUrl: badgeImageUrl,
      assignedUserIds: selectedUserIds,
      allowApplications,
      applicationPrompt,
    });
    setCreating(false);

    if (!res.ok || !res.badge) {
      setError(res.error || 'Could not create badge.');
      return;
    }

    setBadgeName('');
    setBadgeImageUrl('');
    setSelectedUserIds([]);
    setAllowApplications(false);
    setApplicationPrompt('');
    setStatusMsg(
      `Created badge "${res.badge.name}" (${res.badge.assignedUserIds.length} recipient${res.badge.assignedUserIds.length === 1 ? '' : 's'}).`,
    );
  }

  async function handleToggleEquip(badge: GlobalBadge) {
    if (togglingEquipId) return;
    setError('');
    setStatusMsg('');

    const isCurrentlyEquipped = equippedSet.has(badge.id);
    if (!isCurrentlyEquipped && equippedIds.length >= MAX_EQUIPPED_BADGES) {
      setError(
        `You can equip up to ${MAX_EQUIPPED_BADGES} badges. Unequip one first.`,
      );
      return;
    }

    const nextIds = isCurrentlyEquipped
      ? equippedIds.filter((id) => id !== badge.id)
      : [...equippedIds, badge.id];

    setTogglingEquipId(badge.id);
    const res = await updateEquippedBadges(actingUser, nextIds);
    setTogglingEquipId(null);

    if (!res.ok || !res.user) {
      setError(res.error || 'Could not update equipped badges.');
      return;
    }

    onUserUpdated(res.user);
    onSyncDraftEquipped?.(res.user.equippedBadgeIds ?? []);
  }

  async function handleSaveAssignments(badge: GlobalBadge) {
    if (savingAssign) return;
    setSavingAssign(true);
    setError('');
    const [assignRes, detailsRes] = await Promise.all([
      updateBadgeAssignments(
        actingUser,
        badge.id,
        editingUserIds,
        badge.name,
        badge.assignedUserIds,
      ),
      updateBadgeDetails(actingUser, badge, {
        allowApplications: editingAllowApps,
        applicationPrompt: editingPrompt,
      }),
    ]);
    setSavingAssign(false);
    if (!assignRes.ok) {
      setError(assignRes.error || 'Could not update recipients.');
      return;
    }
    if (!detailsRes.ok) {
      setError(detailsRes.error || 'Could not update application settings.');
      return;
    }
    setEditingBadgeId(null);
    setAssignSearch('');
    setStatusMsg(`Updated assignments & settings for "${badge.name}".`);
  }

  async function handleReviewBadgeApp(
    app: BadgeApplication,
    status: BadgeApplicationStatus,
  ) {
    if (busyAppId) return;
    setError('');
    setStatusMsg('');
    setBusyAppId(app.id);
    const badge = globalBadges.find((b) => b.id === app.badgeId);
    const note = appNotes[app.id] ?? app.adminNote ?? '';
    const res = await reviewBadgeApplication(actingUser, badge, app, status, note);
    setBusyAppId(null);
    if (!res.ok) {
      setError(res.error || 'Could not review badge application.');
      return;
    }
    setStatusMsg(
      status === 'accepted'
        ? `Accepted @${app.username}'s application and granted "${app.badgeName}"!`
        : `Updated @${app.username}'s "${app.badgeName}" application to ${status}.`,
    );
  }

  async function handleDeleteBadge(badge: GlobalBadge) {
    setError('');
    setStatusMsg('');
    const res = await deleteGlobalBadge(actingUser, badge);
    if (!res.ok) {
      setError(res.error || 'Could not delete badge.');
      return;
    }
    if (equippedSet.has(badge.id)) {
      const nextIds = equippedIds.filter((id) => id !== badge.id);
      const eqRes = await updateEquippedBadges(actingUser, nextIds);
      if (eqRes.ok && eqRes.user) {
        onUserUpdated(eqRes.user);
        onSyncDraftEquipped?.(eqRes.user.equippedBadgeIds ?? []);
      }
    }
    setStatusMsg(`Deleted badge "${badge.name}".`);
  }

  if (!isAdminUser(actingUser)) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Badges
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Create badges, assign them directly to users (newly granted badges auto-equip if under {MAX_EQUIPPED_BADGES}), or open applications so users can apply for the badges you made.
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-xs font-semibold text-white tabular-nums">
          {equippedIds.length} / {MAX_EQUIPPED_BADGES} Equipped
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl bg-white/[0.1] border border-white/30 px-4 py-3 text-xs text-white">
          {statusMsg}
        </div>
      )}

      {/* Badge Applications Review Queue */}
      <div className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>Badge Applications Inbox</span>
              {badgeAppCounts.pending > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-[10px] font-bold text-black tabular-nums">
                  {badgeAppCounts.pending}
                </span>
              )}
            </h2>
            <p className="text-[11px] text-white/50 mt-0.5">
              Accepting an application immediately grants and equips that badge on the user&apos;s profile.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={appSearch}
              onChange={(e) => setAppSearch(e.target.value)}
              placeholder="Search badge applications..."
              className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 sm:gap-1">
            {(
              [
                { key: 'pending', label: `Pending (${badgeAppCounts.pending})` },
                { key: 'accepted', label: `Accepted (${badgeAppCounts.accepted})` },
                { key: 'declined', label: `Declined (${badgeAppCounts.declined})` },
                { key: 'all', label: `All (${badgeAppCounts.all})` },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setAppStatusFilter(item.key)}
                className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer tabular-nums ${
                  appStatusFilter === item.key
                    ? 'bg-white/[0.15] border-white/35 text-white'
                    : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filteredBadgeApps.length === 0 ? (
          <div className="rounded-lg bg-black/30 border border-white/[0.08] p-5 text-center text-xs text-white/45">
            No badge applications match this filter. Enable &ldquo;Allow Users to Apply&rdquo; on any badge below to start receiving requests.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredBadgeApps.map((app) => {
              const liveBadge = globalBadges.find((b) => b.id === app.badgeId);
              const noteVal = appNotes[app.id] ?? app.adminNote ?? '';
              return (
                <div
                  key={app.id}
                  className="rounded-xl bg-black/35 border border-white/10 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AvatarMedia
                        avatarUrl={app.avatarUrl}
                        avatarColor={app.avatarColor}
                        avatarCrop={app.avatarCrop}
                        sizeClass="w-8 h-8"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-white truncate">
                            {app.displayName}
                          </span>
                          <span className="text-[11px] text-white/50">@{app.username}</span>
                          <span className="text-white/30">→</span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/15 text-[11px] font-semibold text-white">
                            {(liveBadge?.imageUrl || app.badgeImageUrl) && (
                              <img
                                src={liveBadge?.imageUrl || app.badgeImageUrl}
                                alt={app.badgeName}
                                referrerPolicy="no-referrer"
                                className="w-3.5 h-3.5 object-contain"
                              />
                            )}
                            <span>{liveBadge?.name || app.badgeName}</span>
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                              app.status === 'accepted'
                                ? 'text-emerald-300 border-emerald-400/30 bg-emerald-500/12'
                                : app.status === 'declined'
                                  ? 'text-rose-300 border-rose-400/30 bg-rose-500/12'
                                  : 'text-amber-300 border-amber-400/30 bg-amber-500/12'
                            }`}
                          >
                            {app.status}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-white/45 tabular-nums">
                          Submitted {new Date(app.submittedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => deleteBadgeApplication(actingUser, app.id)}
                      title="Delete application"
                      className="w-10 h-10 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-white/45 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>

                  <div className="rounded-lg bg-black/40 border border-white/[0.07] p-2.5 space-y-1.5 text-xs">
                    <p className="text-white/85 whitespace-pre-wrap break-words">{app.reason}</p>
                    {app.proofUrl && (
                      <div className="flex items-center gap-1.5 text-[11px] text-sky-300">
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{app.proofUrl}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) =>
                        setAppNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      placeholder="Optional note..."
                      className="w-full sm:flex-1 sm:min-w-[160px] h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />
                    <button
                      type="button"
                      disabled={busyAppId === app.id || !liveBadge}
                      onClick={() => handleReviewBadgeApp(app, 'accepted')}
                      className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{app.status === 'accepted' ? 'Granted' : 'Accept & Grant'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAppId === app.id}
                      onClick={() => handleReviewBadgeApp(app, 'declined')}
                      className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Badge Form */}
      <form
        onSubmit={handleCreateBadge}
        className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Create New Badge</h2>
          <span className="text-[11px] text-emerald-300 font-semibold">
            Full Assignment & Applications
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,.gif"
          className="hidden"
          onChange={(e) => {
            handlePickImage(e.target.files?.[0]);
            e.currentTarget.value = '';
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 items-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingImage}
            className="w-24 h-24 rounded-xl bg-black/45 border border-dashed border-white/25 hover:border-white/55 flex flex-col items-center justify-center gap-1.5 text-white/70 hover:text-white transition-colors cursor-pointer shrink-0 overflow-hidden"
          >
            {badgeImageUrl ? (
              <img
                src={badgeImageUrl}
                alt="Badge preview"
                referrerPolicy="no-referrer"
                className="w-14 h-14 object-contain"
              />
            ) : (
              <>
                <ImagePlus className="w-5 h-5" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  {uploadingImage ? 'Uploading...' : 'Upload Icon'}
                </span>
              </>
            )}
          </button>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-badge-name"
                className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
              >
                Badge Name
              </label>
              <input
                id="admin-badge-name"
                type="text"
                maxLength={40}
                value={badgeName}
                onChange={(e) => setBadgeName(e.target.value)}
                placeholder="e.g. Founder, Early Tester, Verified Dev"
                className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImage}
                className="mac-glass-button px-3 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {badgeImageUrl ? 'Change Image' : 'Choose Image'}
              </button>
              <span className="text-[11px] text-white/45">
                PNG, JPG, WEBP, or animated .GIF (auto-removes outer white, green, or black background)
              </span>
            </div>
          </div>
        </div>

        {/* Allow User Applications Toggle */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowApplications}
              onChange={(e) => setAllowApplications(e.target.checked)}
              className="mt-0.5 rounded border-white/30 bg-black/50 accent-white"
            />
            <div>
              <span className="text-xs font-semibold text-white block">
                Allow Users to Apply for This Badge
              </span>
              <span className="text-[11px] text-white/50">
                When enabled, users will see this badge under Badge Applications in Settings and can submit requests to earn it.
              </span>
            </div>
          </label>

          {allowApplications && (
            <input
              type="text"
              maxLength={240}
              value={applicationPrompt}
              onChange={(e) => setApplicationPrompt(e.target.value)}
              placeholder="Optional requirements / prompt shown to applicants (e.g. 'Share a bug you reported or project you shipped')..."
              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          )}
        </div>

        {/* Assign To People */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/70 inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" />
              Assign Badge To ({selectedUserIds.length} selected)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedUserIds(allUsers.map((u) => u.id))}
                className="text-[11px] text-white/65 hover:text-white cursor-pointer"
              >
                Select All
              </button>
              <span className="text-white/25">•</span>
              <button
                type="button"
                onClick={() => setSelectedUserIds([actingUser.id])}
                className="text-[11px] text-white/65 hover:text-white cursor-pointer"
              >
                Only Me
              </button>
              <span className="text-white/25">•</span>
              <button
                type="button"
                onClick={() => setSelectedUserIds([])}
                className="text-[11px] text-white/65 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
              placeholder="Filter users to assign..."
              className="w-full h-10 sm:h-8 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="max-h-44 overflow-y-auto rounded-lg bg-black/30 border border-white/[0.08] divide-y divide-white/[0.06]">
            {usersLoading ? (
              <p className="p-3 text-xs text-white/45">Loading users...</p>
            ) : filteredUsers.length === 0 ? (
              <p className="p-3 text-xs text-white/45">No matching users.</p>
            ) : (
              filteredUsers.map((u) => {
                const isSelf = u.id === actingUser.id;
                const checked = selectedUserIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-white/[0.05] cursor-pointer ${
                      checked ? 'bg-white/[0.06]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRecipient(u.id)}
                        className="rounded border-white/30 bg-black/50 accent-white"
                      />
                      <span className="font-semibold text-white truncate">
                        {u.displayName || u.username}
                      </span>
                      <span className="text-white/50 truncate">@{u.username}</span>
                      <span className="text-white/35 truncate hidden sm:inline">
                        {u.email}
                      </span>
                    </div>
                    {isSelf && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white/60 shrink-0">
                        You
                      </span>
                    )}
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={creating || uploadingImage || !badgeName.trim() || !badgeImageUrl}
            className="mac-glass-button glass-sheen-layer px-5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-45"
          >
            {creating ? 'Adding Badge...' : 'Add Badge'}
          </button>
        </div>
      </form>

      {/* Created Badges + Assign Users + Applications Settings */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            Your Badges & Global Catalog ({globalBadges.length})
          </h2>
          <span className="text-[11px] text-white/50">
            Click &ldquo;Assign Users&rdquo; on any badge to grant it to people or toggle applications
          </span>
        </div>

        {globalBadges.length === 0 ? (
          <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/50 border border-white/10">
            No badges created yet. Upload an icon above to add your first badge.
          </div>
        ) : (
          <div className="space-y-2.5">
            {globalBadges.map((badge) => {
              const isEquipped = equippedSet.has(badge.id);
              const isEditingRecipients = editingBadgeId === badge.id;
              const isAssignedToMe = badge.assignedUserIds.includes(actingUser.id);

              return (
                <div
                  key={badge.id}
                  className={`mac-glass-subtle rounded-xl p-3.5 border transition-colors space-y-3 ${
                    isEquipped
                      ? 'border-white/40 bg-white/[0.08]'
                      : 'border-white/12'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-lg bg-black/50 border border-white/12 flex items-center justify-center shrink-0 p-1.5">
                        <img
                          src={badge.imageUrl}
                          alt={badge.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-white truncate">
                            {badge.name}
                          </p>
                          {isEquipped && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.14] text-white border border-white/30">
                              Equipped
                            </span>
                          )}
                          {badge.allowApplications && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/35">
                              Applications Open
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-white/50">
                          Assigned to {badge.assignedUserIds.length}{' '}
                          {badge.assignedUserIds.length === 1 ? 'user' : 'users'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      {isAssignedToMe && (
                        <button
                          type="button"
                          disabled={togglingEquipId === badge.id}
                          onClick={() => handleToggleEquip(badge)}
                          className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            isEquipped
                              ? 'bg-white/[0.16] hover:bg-white/[0.22] text-white border border-white/30'
                              : 'mac-glass-button glass-sheen-layer text-white'
                          }`}
                        >
                          {togglingEquipId === badge.id
                            ? 'Saving...'
                            : isEquipped
                              ? 'Unequip'
                              : 'Equip'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          updateBadgeDetails(actingUser, badge, {
                            allowApplications: !badge.allowApplications,
                          })
                        }
                        className={`h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                          badge.allowApplications
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-200 hover:bg-amber-500/25'
                            : 'bg-white/[0.06] border-white/10 text-white/70 hover:text-white'
                        }`}
                      >
                        {badge.allowApplications ? 'Close Apps' : 'Open Apps'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingRecipients) {
                            setEditingBadgeId(null);
                            setAssignSearch('');
                          } else {
                            setEditingBadgeId(badge.id);
                            setEditingUserIds([...badge.assignedUserIds]);
                            setEditingAllowApps(Boolean(badge.allowApplications));
                            setEditingPrompt(badge.applicationPrompt ?? '');
                            setAssignSearch('');
                          }
                        }}
                        className="h-10 sm:h-8 px-3 rounded-lg text-xs font-semibold text-white bg-white/[0.1] hover:bg-white/[0.18] border border-white/20 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{isEditingRecipients ? 'Close' : 'Assign Users'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteBadge(badge)}
                        aria-label={`Delete ${badge.name}`}
                        title="Delete badge"
                        className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/55 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditingRecipients && (
                    <div className="pt-3 border-t border-white/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                          Assign &ldquo;{badge.name}&rdquo; ({editingUserIds.length} selected)
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingUserIds(allUsers.map((u) => u.id))}
                            className="text-[11px] text-white/65 hover:text-white cursor-pointer"
                          >
                            Select All
                          </button>
                          <span className="text-white/25">•</span>
                          <button
                            type="button"
                            onClick={() => setEditingUserIds([])}
                            className="text-[11px] text-white/65 hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={assignSearch}
                          onChange={(e) => setAssignSearch(e.target.value)}
                          placeholder="Search users by name, @username, or email..."
                          className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                        />
                      </div>

                      <div className="max-h-44 overflow-y-auto rounded-lg bg-black/35 border border-white/[0.08] divide-y divide-white/[0.06]">
                        {filteredAssignUsers.length === 0 ? (
                          <p className="p-3 text-xs text-white/45">No matching users.</p>
                        ) : (
                          filteredAssignUsers.map((u) => {
                            const isSelf = u.id === actingUser.id;
                            const checked = editingUserIds.includes(u.id);
                            return (
                              <label
                                key={u.id}
                                className={`flex items-center justify-between gap-3 px-3 py-2.5 sm:py-1.5 text-xs hover:bg-white/[0.05] cursor-pointer ${
                                  checked ? 'bg-white/[0.06]' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      setEditingUserIds((prev) =>
                                        prev.includes(u.id)
                                          ? prev.filter((id) => id !== u.id)
                                          : [...prev, u.id],
                                      );
                                    }}
                                    className="w-4 h-4 rounded border-white/30 bg-black/50 accent-white"
                                  />
                                  <span className="font-semibold text-white truncate">
                                    {u.displayName || u.username}
                                  </span>
                                  <span className="text-white/50 truncate">
                                    @{u.username}
                                  </span>
                                  <span className="text-white/35 truncate hidden sm:inline">
                                    {u.email}
                                  </span>
                                </div>
                                {isSelf && (
                                  <span className="text-[10px] font-bold uppercase text-white/60 shrink-0">
                                    You
                                  </span>
                                )}
                              </label>
                            );
                          })
                        )}
                      </div>

                      <div className="rounded-lg bg-black/30 border border-white/[0.08] p-3 space-y-2">
                        <label className="flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editingAllowApps}
                            onChange={(e) => setEditingAllowApps(e.target.checked)}
                            className="w-4 h-4 rounded border-white/30 bg-black/50 accent-white"
                          />
                          <span>Allow users to apply for this badge</span>
                        </label>
                        {editingAllowApps && (
                          <input
                            type="text"
                            maxLength={240}
                            value={editingPrompt}
                            onChange={(e) => setEditingPrompt(e.target.value)}
                            placeholder="Optional criteria / prompt for applicants..."
                            className="w-full h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35"
                          />
                        )}
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBadgeId(null);
                            setAssignSearch('');
                          }}
                          className="h-10 sm:h-8 px-3 rounded-lg text-xs text-white/65 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingAssign}
                          onClick={() => handleSaveAssignments(badge)}
                          className="mac-glass-button h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          {savingAssign ? 'Saving...' : 'Save Assignments'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface AdminStaffApplicationsTabProps {
  actingUser: UserProfile;
  globalRanks?: GlobalRank[];
  onOpenRanksTab?: () => void;
}

const APP_STATUS_OPTIONS: Array<{
  value: StaffApplicationStatus;
  label: string;
  badgeClass: string;
}> = [
  {
    value: 'pending',
    label: 'Pending',
    badgeClass: 'text-amber-300 border-amber-400/30 bg-amber-500/12',
  },
  {
    value: 'reviewed',
    label: 'Reviewed',
    badgeClass: 'text-white border-white/35 bg-white/10',
  },
  {
    value: 'accepted',
    label: 'Accepted',
    badgeClass: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/12',
  },
  {
    value: 'declined',
    label: 'Declined',
    badgeClass: 'text-rose-300 border-rose-400/30 bg-rose-500/12',
  },
];

export function AdminStaffApplicationsTab({
  actingUser,
  globalRanks,
  onOpenRanksTab,
}: AdminStaffApplicationsTabProps) {
  const resolvedRanks = globalRanks ?? getCachedGlobalRanks();
  const [applications, setApplications] = useState<StaffApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StaffApplicationStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, StaffApplicationStatus>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rankPromptApp, setRankPromptApp] = useState<StaffApplicationRecord | null>(null);
  const [selectedPromptRankId, setSelectedPromptRankId] = useState<string>('');

  useEffect(() => {
    if (!isAdminUser(actingUser)) {
      setLoading(false);
      return;
    }
    const unsub = subscribeToAllStaffApplications((list) => {
      setApplications(list);
      setLoading(false);
    });
    return unsub;
  }, [actingUser]);

  const counts = useMemo(() => {
    const map: Record<'all' | StaffApplicationStatus, number> = {
      all: applications.length,
      pending: 0,
      reviewed: 0,
      accepted: 0,
      declined: 0,
    };
    for (const app of applications) {
      map[app.status] = (map[app.status] || 0) + 1;
    }
    return map;
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.displayName.toLowerCase().includes(q) ||
        app.username.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q)
      );
    });
  }, [applications, search, statusFilter]);

  function openApplication(app: StaffApplicationRecord) {
    if (expandedId === app.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(app.id);
    setSectionFilter('ALL');
    setActionMsg(null);
    setDraftStatuses((prev) => ({ ...prev, [app.id]: app.status }));
    setDraftNotes((prev) => ({ ...prev, [app.id]: app.adminNote || '' }));
  }

  function openAcceptRankPrompt(app: StaffApplicationRecord) {
    setRankPromptApp(app);
    setSelectedPromptRankId(
      app.assignedRankId || resolvedRanks[0]?.id || '',
    );
  }

  async function commitReview(
    app: StaffApplicationRecord,
    nextStatus: StaffApplicationStatus,
    rankObj?: GlobalRank | null,
  ) {
    setActionMsg(null);
    setSavingId(app.id);
    const nextNote = draftNotes[app.id] ?? app.adminNote ?? '';
    const res = await updateStaffApplicationReview(actingUser, app.id, nextStatus, nextNote, {
      rankId: rankObj ? rankObj.id : undefined,
      rankName: rankObj ? rankObj.name : undefined,
      applicantUserId: app.userId,
      applicantUsername: app.username,
      applicantDisplayName: app.displayName,
    });
    setSavingId(null);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error || 'Failed to update review.' });
      return;
    }
    setDraftStatuses((prev) => ({ ...prev, [app.id]: nextStatus }));
    setActionMsg({
      type: 'ok',
      text:
        nextStatus === 'accepted' && rankObj
          ? `Accepted @${app.username} and granted global rank "${rankObj.name}" across all servers!`
          : `Updated @${app.username}'s application to "${nextStatus}".`,
    });
  }

  async function handleSaveReview(app: StaffApplicationRecord) {
    const nextStatus = draftStatuses[app.id] ?? app.status;
    if (nextStatus === 'accepted') {
      openAcceptRankPrompt(app);
      return;
    }
    await commitReview(app, nextStatus);
  }

  async function handleDelete(app: StaffApplicationRecord) {
    setActionMsg(null);
    const res = await deleteStaffApplication(actingUser, app.id);
    if (!res.ok) {
      setActionMsg({ type: 'err', text: res.error || 'Could not delete application.' });
      return;
    }
    if (expandedId === app.id) setExpandedId(null);
    setActionMsg({
      type: 'ok',
      text: `Removed @${app.username}'s application.`,
    });
  }

  if (!isAdminUser(actingUser)) {
    return (
      <div className="mac-glass-subtle rounded-xl p-6 border border-rose-400/20 text-xs text-rose-200">
        Access denied. Staff Applications inbox is restricted to admins.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white flex items-center gap-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <ClipboardList className="w-4 h-4 text-white/85" />
            <span>Staff Applications</span>
          </h1>
          <p className="mt-1 text-xs text-white/60">
            Developer inbox ({ADMIN_EMAIL}) for incoming 50-question staff applications.
          </p>
        </div>

        <div className="text-right text-xs text-white/65 tabular-nums">
          <span className="font-semibold text-white">{counts.pending}</span> pending •{' '}
          <span className="font-semibold text-white">{counts.all}</span> total
        </div>
      </div>

      {/* Filters & Search */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by applicant name, @username, or email..."
            className="w-full h-11 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] md:text-sm text-white placeholder-white/40 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'reviewed', label: `Reviewed (${counts.reviewed})` },
              { key: 'accepted', label: `Accepted (${counts.accepted})` },
              { key: 'declined', label: `Declined (${counts.declined})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                statusFilter === item.key
                  ? 'bg-white/[0.15] border-white/35 text-white'
                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {actionMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            actionMsg.type === 'ok'
              ? 'bg-white/[0.1] border-white/35 text-white'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      {loading ? (
        <div className="mac-glass-subtle rounded-xl p-8 border border-white/10 text-center text-xs text-white/55">
          Loading incoming staff applications...
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 border border-white/10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-white">No staff applications found</p>
          <p className="text-xs text-white/55">
            {applications.length === 0
              ? 'When users submit their 50-question staff application in Settings, it will appear here.'
              : 'No applications match your current search or status filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredApps.map((app) => {
            const isExpanded = expandedId === app.id;
            const statusCfg =
              APP_STATUS_OPTIONS.find((s) => s.value === app.status) || APP_STATUS_OPTIONS[0];
            const StatusIcon =
              app.status === 'accepted'
                ? CheckCircle2
                : app.status === 'declined'
                  ? XCircle
                  : app.status === 'reviewed'
                    ? ShieldCheck
                    : Clock;
            const currentDraftStatus = draftStatuses[app.id] ?? app.status;
            const currentDraftNote = draftNotes[app.id] ?? app.adminNote ?? '';
            const visibleQuestions =
              sectionFilter === 'ALL'
                ? STAFF_APPLICATION_QUESTIONS
                : STAFF_APPLICATION_QUESTIONS.filter((q) => q.section === sectionFilter);

            return (
              <div
                key={app.id}
                className="mac-glass-subtle rounded-xl border border-white/12 overflow-hidden"
              >
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openApplication(app)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <AvatarMedia
                      avatarUrl={app.avatarUrl}
                      avatarColor={app.avatarColor}
                      avatarCrop={app.avatarCrop}
                      sizeClass="w-10 h-10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white truncate">
                          {app.displayName}
                        </span>
                        <span className="text-xs text-white/55 truncate">@{app.username}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${statusCfg.badgeClass}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          <span>{statusCfg.label}</span>
                        </span>
                        {app.status === 'accepted' && (() => {
                          const liveRank = resolvedRanks.find((r) => r.id === app.assignedRankId);
                          if (liveRank) return <RankBadgeInline rank={liveRank} compact />;
                          if (app.assignedRankName) {
                            return (
                              <span className="px-2 py-0.5 rounded border border-sky-400/35 bg-sky-500/15 text-[10px] font-bold uppercase text-sky-200">
                                {app.assignedRankName}
                              </span>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/50">
                        <span>{app.email || 'No email'}</span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {app.answeredCount}/{STAFF_APPLICATION_QUESTIONS.length} answered
                        </span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {new Date(app.submittedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openApplication(app)}
                      className="h-10 sm:h-9 px-3.5 sm:px-3 rounded-lg text-xs font-medium text-white/85 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Answers' : 'Inspect (50)'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(app)}
                      title="Delete application"
                      aria-label={`Delete application from ${app.username}`}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-white/55 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-white/10 bg-black/25 p-4 space-y-4">
                    {/* Review Action Panel */}
                    <div className="rounded-xl bg-black/40 border border-white/12 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
                          Developer Review Decision
                        </span>
                        {app.reviewedAt && (
                          <span className="text-[11px] text-white/45 tabular-nums">
                            Last updated {new Date(app.reviewedAt).toLocaleString()}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {APP_STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setDraftStatuses((prev) => ({ ...prev, [app.id]: opt.value }))
                            }
                            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                              currentDraftStatus === opt.value
                                ? opt.badgeClass
                                : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/55">
                          Reviewer Note (shown to applicant)
                        </label>
                        <textarea
                          rows={2}
                          value={currentDraftNote}
                          onChange={(e) =>
                            setDraftNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                          }
                          placeholder="Optional feedback or next steps for this applicant..."
                          className="w-full rounded-lg discord-glass-input px-3 py-2 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/40 resize-y"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingId === app.id}
                          onClick={() => openAcceptRankPrompt(app)}
                          className="flex-1 sm:flex-initial justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accept &amp; Assign Rank</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingId === app.id}
                          onClick={() => handleSaveReview(app)}
                          className="mac-glass-button flex-1 sm:flex-initial justify-center h-10 sm:h-9 px-4 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                        >
                          {savingId === app.id
                            ? 'Saving...'
                            : currentDraftStatus === 'accepted'
                              ? 'Choose Rank & Accept'
                              : 'Save Review'}
                        </button>
                      </div>
                    </div>

                    {/* Section Filter for Answers */}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSectionFilter('ALL')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                          sectionFilter === 'ALL'
                            ? 'bg-white/[0.15] border-white/35 text-white'
                            : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        All 50 Questions
                      </button>
                      {STAFF_APPLICATION_SECTIONS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setSectionFilter(sec)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                            sectionFilter === sec
                              ? 'bg-white/[0.15] border-white/35 text-white'
                              : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {sec}
                        </button>
                      ))}
                    </div>

                    {/* 50 Questions & Answers List */}
                    <div className="max-h-[480px] overflow-y-auto space-y-2 pr-1">
                      {visibleQuestions.map((q) => {
                        const rawVal = app.answers[q.id];
                        const isMulti = Array.isArray(rawVal);
                        const answerDisplay = isMulti
                          ? rawVal.length > 0
                            ? rawVal
                            : ['—']
                          : [typeof rawVal === 'string' && rawVal.trim() ? rawVal : '—'];

                        return (
                          <div
                            key={q.id}
                            className="rounded-lg bg-black/35 border border-white/[0.08] p-3 space-y-1"
                          >
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/45">
                              <span className="font-bold text-white/75 tabular-nums">
                                Q{q.number}
                              </span>
                              <span>•</span>
                              <span>{q.section}</span>
                              <span>•</span>
                              <span>
                                {q.type === 'tick' || q.type === 'multi-tick'
                                  ? 'Tick'
                                  : 'Fill Out'}
                              </span>
                            </div>
                            <p className="text-xs text-white/75">{q.prompt}</p>
                            {isMulti ? (
                              <div className="pt-1 flex flex-wrap gap-1.5">
                                {answerDisplay.map((item) => (
                                  <span
                                    key={item}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.1] border border-white/25 text-xs font-medium text-white"
                                  >
                                    <Check className="w-3 h-3" />
                                    <span>{item}</span>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="pt-0.5 text-xs sm:text-[13px] font-medium text-white whitespace-pre-wrap break-words">
                                {answerDisplay[0]}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Accept Staff Application -> Select Global Rank Modal */}
      {rankPromptApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Assign staff rank to ${rankPromptApp.username}`}
          onClick={() => setRankPromptApp(null)}
          className="fixed inset-0 z-[90] bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="discord-glass-popover w-full max-w-lg rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="space-y-1 border-b border-white/10 pb-3">
              <h2 className="text-base font-bold text-white">
                Assign Global Staff Rank to @{rankPromptApp.username}
              </h2>
              <p className="text-xs text-white/60">
                Choose the platform-wide rank {rankPromptApp.displayName} will receive across every server immediately upon acceptance.
              </p>
            </div>

            {resolvedRanks.length === 0 ? (
              <div className="rounded-xl bg-black/35 border border-white/10 p-4 space-y-2.5 text-center">
                <p className="text-xs font-semibold text-white">
                  No Global Staff Ranks created yet
                </p>
                <p className="text-[11px] text-white/55">
                  Create a custom rank with permissions in the Staff Ranks tab first, or accept without assigning a rank yet.
                </p>
                {onOpenRanksTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setRankPromptApp(null);
                      onOpenRanksTab();
                    }}
                    className="mac-glass-button px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                  >
                    Go Create a Staff Rank
                  </button>
                )}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {resolvedRanks.map((rank) => {
                  const isSelected = selectedPromptRankId === rank.id;
                  const permLabels = GLOBAL_RANK_PERMISSION_ITEMS.filter(
                    (i) => rank.permissions[i.key],
                  ).map((i) => i.label);
                  return (
                    <button
                      key={rank.id}
                      type="button"
                      onClick={() => setSelectedPromptRankId(rank.id)}
                      className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'bg-white/[0.12] border-white/45'
                          : 'bg-black/35 border-white/10 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <RankBadgeInline rank={rank} />
                          <span className="text-[11px] text-white/55 tabular-nums">
                            Power {rank.hierarchyLevel}
                          </span>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? 'bg-white border-white text-black'
                              : 'border-white/30'
                          }`}
                        >
                          {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                      </div>
                      {permLabels.length > 0 && (
                        <p className="text-[11px] text-white/60 leading-snug">
                          {permLabels.slice(0, 4).join(' • ')}
                          {permLabels.length > 4 ? ` +${permLabels.length - 4} more` : ''}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setRankPromptApp(null)}
                className="h-10 sm:h-9 px-3.5 rounded-lg text-xs text-white/65 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingId === rankPromptApp.id || (resolvedRanks.length > 0 && !selectedPromptRankId)}
                onClick={async () => {
                  const targetApp = rankPromptApp;
                  const chosenRank =
                    resolvedRanks.find((r) => r.id === selectedPromptRankId) ?? null;
                  setRankPromptApp(null);
                  await commitReview(targetApp, 'accepted', chosenRank);
                }}
                className="h-10 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/45 text-xs font-semibold text-emerald-100 cursor-pointer disabled:opacity-50"
              >
                {resolvedRanks.length > 0
                  ? 'Accept & Grant Rank'
                  : 'Accept Without Rank'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

