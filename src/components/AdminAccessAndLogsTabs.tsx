import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Edit3,
  ExternalLink,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  clearAllAdminLogs,
  subscribeToAdminLogs,
  type AdminLogCategory,
  type AdminLogEntry,
} from '../lib/adminLogs';
import {
  isAdminUser,
  isSuperAdmin,
  setUserPlatformAdmin,
  SUPER_ADMIN_EMAIL,
} from '../lib/badges';
import {
  assignUserGlobalRank,
  createGlobalRank,
  DEFAULT_GLOBAL_RANK_PERMISSIONS,
  deleteGlobalRank,
  GLOBAL_RANK_PERMISSION_ITEMS,
  updateGlobalRank,
  type GlobalRank,
  type GlobalRankPermissions,
} from '../lib/ranks';
import { ROLE_ICONS, type RoleIconId } from '../lib/roles';
import {
  fetchAllAdminUserRecords,
  type AdminUserFullRecord,
  type UserProfile,
} from '../lib/storage';
import {
  deleteVerificationApplication,
  reviewVerificationApplication,
  setUserVerifiedStatus,
  subscribeToAllVerificationApps,
  type VerificationApplication,
  type VerificationStatus,
} from '../lib/verification';
import { RankBadgeInline, VerifiedBadgeInline } from './BadgeStrip';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import { AvatarMedia } from './ProfileMedia';
import { RoleIconGlyph } from './StatusIndicator';

const LOG_CATEGORY_META: Record<
  AdminLogCategory,
  { label: string; badgeClass: string }
> = {
  admin: {
    label: 'Admin',
    badgeClass: 'text-white border-white/35 bg-white/12',
  },
  moderation: {
    label: 'Moderation',
    badgeClass: 'text-amber-300 border-amber-400/35 bg-amber-500/12',
  },
  ranks: {
    label: 'Staff Ranks',
    badgeClass: 'text-sky-300 border-sky-400/35 bg-sky-500/12',
  },
  applications: {
    label: 'Staff Apps',
    badgeClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/12',
  },
  verification: {
    label: 'Verification',
    badgeClass: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/12',
  },
  badges: {
    label: 'Badges',
    badgeClass: 'text-purple-300 border-purple-400/35 bg-purple-500/12',
  },
  feedback: {
    label: 'Bugs & Ideas',
    badgeClass: 'text-rose-300 border-rose-400/35 bg-rose-500/12',
  },
  accessories: {
    label: 'Accessories',
    badgeClass: 'text-indigo-300 border-indigo-400/35 bg-indigo-500/12',
  },
};

export function AdminLogsTab({ actingUser }: { actingUser: UserProfile }) {
  const [logs, setLogs] = useState<AdminLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | AdminLogCategory>('all');
  const [search, setSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!isAdminUser(actingUser)) {
      setLoading(false);
      return;
    }
    return subscribeToAdminLogs((entries) => {
      setLogs(entries);
      setLoading(false);
    }, 250);
  }, [actingUser]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.action.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        entry.actorUsername.toLowerCase().includes(q) ||
        (entry.targetName || '').toLowerCase().includes(q) ||
        (entry.serverName || '').toLowerCase().includes(q) ||
        (entry.details || '').toLowerCase().includes(q)
      );
    });
  }, [logs, categoryFilter, search]);

  async function handleClearLogs() {
    if (clearing) return;
    setClearing(true);
    const res = await clearAllAdminLogs();
    setClearing(false);
    setConfirmClear(false);
    if (res.ok) {
      setStatusMsg('Admin logs cleared.');
    } else {
      setStatusMsg(res.error || 'Could not clear logs.');
    }
  }

  if (!isAdminUser(actingUser)) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ScrollText className="w-4 h-4 text-white/85" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Admin Logs
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Live audit trail of moderation actions, admin promotions, rank changes, verification approvals, and badge edits across all servers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {confirmClear ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-white/70 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={clearing}
                onClick={handleClearLogs}
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer disabled:opacity-50"
              >
                {clearing ? 'Clearing...' : 'Confirm Clear'}
              </button>
            </>
          ) : (
            logs.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-rose-500/15 border border-white/12 hover:border-rose-400/35 text-xs font-semibold text-white/75 hover:text-rose-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Logs</span>
              </button>
            )
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-white/[0.09] border border-white/25 px-4 py-2.5 text-xs text-white">
          {statusMsg}
        </div>
      )}

      <div className="space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs by user, action, server, or details..."
            className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer tabular-nums ${
              categoryFilter === 'all'
                ? 'bg-white/[0.15] border-white/35 text-white'
                : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
            }`}
          >
            All ({logs.length})
          </button>
          {(Object.keys(LOG_CATEGORY_META) as AdminLogCategory[]).map((cat) => {
            const count = logs.filter((l) => l.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer tabular-nums ${
                  categoryFilter === cat
                    ? 'bg-white/[0.15] border-white/35 text-white'
                    : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {LOG_CATEGORY_META[cat].label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/55">
          Loading admin logs...
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center space-y-1.5 border border-white/10">
          <p className="text-sm font-semibold text-white">No logs recorded yet</p>
          <p className="text-xs text-white/50">
            Moderation actions, admin assignments, badge updates, and rank approvals will stream here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredLogs.map((entry) => {
            const meta = LOG_CATEGORY_META[entry.category] || LOG_CATEGORY_META.admin;
            return (
              <div
                key={entry.id}
                className="mac-glass-subtle rounded-xl px-4 py-3 border border-white/10 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-xs sm:text-[13px] font-semibold text-white break-words">
                      {entry.action}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-white/55">
                    <span>
                      By <strong className="text-white/85">@{entry.actorUsername}</strong>
                    </span>
                    {entry.targetName && (
                      <>
                        <span>•</span>
                        <span>
                          Target: <strong className="text-white/85">{entry.targetName}</strong>
                        </span>
                      </>
                    )}
                    {entry.serverName && (
                      <>
                        <span>•</span>
                        <span>
                          Server: <strong className="text-white/85">{entry.serverName}</strong>
                        </span>
                      </>
                    )}
                  </div>
                  {entry.details && (
                    <p className="text-[11px] text-white/60 bg-black/30 border border-white/[0.06] rounded-md px-2.5 py-1 inline-block max-w-full break-words">
                      {entry.details}
                    </p>
                  )}
                </div>

                <span className="text-[11px] text-white/45 tabular-nums shrink-0">
                  {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminAccessTab({
  actingUser,
  globalRanks = [],
}: {
  actingUser: UserProfile;
  globalRanks?: GlobalRank[];
}) {
  const [records, setRecords] = useState<AdminUserFullRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadUsers() {
    setLoading(true);
    const res = await fetchAllAdminUserRecords(actingUser);
    setLoading(false);
    if (res.ok && res.records) {
      setRecords(res.records);
    } else if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    }
  }

  useEffect(() => {
    void loadUsers();
  }, [actingUser.id, actingUser.isPlatformAdmin]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? records.filter(
          ({ user }) =>
            user.username.toLowerCase().includes(q) ||
            user.displayName.toLowerCase().includes(q) ||
            user.email.toLowerCase().includes(q) ||
            user.id.toLowerCase().includes(q),
        )
      : records;

    return [...list].sort((a, b) => {
      const aSuper = isSuperAdmin(a.user) ? 2 : isAdminUser(a.user) ? 1 : 0;
      const bSuper = isSuperAdmin(b.user) ? 2 : isAdminUser(b.user) ? 1 : 0;
      return bSuper - aSuper;
    });
  }, [records, search]);

  async function handleToggleFullAdmin(target: UserProfile, makeAdmin: boolean) {
    if (busyUserId) return;
    setFeedback(null);
    setBusyUserId(target.id);
    const res = await setUserPlatformAdmin(actingUser, target, makeAdmin);
    setBusyUserId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Failed to update admin access.' });
      return;
    }
    setRecords((prev) =>
      prev.map((rec) =>
        rec.user.id === target.id
          ? { ...rec, user: { ...rec.user, isPlatformAdmin: makeAdmin } }
          : rec,
      ),
    );
    setFeedback({
      type: 'ok',
      text: makeAdmin
        ? `@${target.username} is now a Full Admin.`
        : `Revoked Full Admin from @${target.username}.`,
    });
  }

  if (!isAdminUser(actingUser)) return null;

  const adminCount = records.filter((r) => isAdminUser(r.user)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-white/90" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Admin Access
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Promote trusted users to Full Admin with complete platform and Admin panel control. {SUPER_ADMIN_EMAIL} remains permanent Super Admin.
          </p>
        </div>

        <button
          type="button"
          onClick={loadUsers}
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
            placeholder="Search accounts to promote or manage..."
            className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-white/55 tabular-nums">
          {adminCount} Full Admin{adminCount === 1 ? '' : 's'}
        </span>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-white/[0.1] border-white/30 text-white'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading && records.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/55">
          Loading accounts...
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(({ user: target }) => {
            const targetIsSuper = isSuperAdmin(target);
            const targetIsAdmin = isAdminUser(target);
            const targetRank = globalRanks.find((r) => r.id === target.staffRankId) ?? null;
            const busy = busyUserId === target.id;

            return (
              <div
                key={target.id}
                className={`mac-glass-subtle rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
                  targetIsAdmin ? 'border-white/30 bg-white/[0.06]' : 'border-white/10'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarMedia
                    avatarUrl={target.avatarUrl}
                    avatarColor={target.avatarColor}
                    avatarCrop={target.avatarCrop}
                    sizeClass="w-10 h-10"
                    logoClass="w-7 h-7"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-white truncate">
                        {target.displayName || target.username}
                      </span>
                      <VerifiedBadgeInline verified={target.verified} size="xs" />
                      <RankBadgeInline rank={targetRank} compact />
                      {targetIsSuper ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                          <Crown className="w-3 h-3" />
                          <span>Super Admin</span>
                        </span>
                      ) : targetIsAdmin ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.15] border border-white/35 text-[10px] font-bold uppercase tracking-wider text-white">
                          <ShieldCheck className="w-3 h-3" />
                          <span>Full Admin</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-white/55 truncate">
                      @{target.username} • {target.email}
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-auto shrink-0 flex sm:block justify-end">
                  {targetIsSuper ? (
                    <span className="text-[11px] font-semibold text-white/50 px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 inline-block">
                      Permanent Owner
                    </span>
                  ) : targetIsAdmin ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleFullAdmin(target, false)}
                      className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>{busy ? 'Updating...' : 'Revoke Full Admin'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleFullAdmin(target, true)}
                      className="mac-glass-button glass-sheen-layer h-10 sm:h-8 px-3.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{busy ? 'Promoting...' : 'Make Full Admin'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminRanksTab({
  actingUser,
  globalRanks,
}: {
  actingUser: UserProfile;
  globalRanks: GlobalRank[];
}) {
  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<RoleIconId>('shield');
  const [color, setColor] = useState('#38bdf8');
  const [colorEnd, setColorEnd] = useState('');
  const [glowEnabled, setGlowEnabled] = useState(true);
  const [hierarchyLevel, setHierarchyLevel] = useState(50);
  const [permissions, setPermissions] = useState<GlobalRankPermissions>({
    ...DEFAULT_GLOBAL_RANK_PERMISSIONS,
    muteAnyServer: true,
    deleteAnyMessage: true,
    pinAnyMessage: true,
  });

  const [savingRank, setSavingRank] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Direct member rank assignment
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setUsersLoading(true);
    fetchAllAdminUserRecords(actingUser)
      .then((res) => {
        if (!active) return;
        setUsersLoading(false);
        if (res.ok && res.records) {
          setUsers(res.records.map((r) => r.user));
        }
      })
      .catch(() => {
        if (active) setUsersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actingUser.id, actingUser.isPlatformAdmin]);

  function resetForm() {
    setEditingRankId(null);
    setName('');
    setIcon('shield');
    setColor('#38bdf8');
    setColorEnd('');
    setGlowEnabled(true);
    setHierarchyLevel(50);
    setPermissions({
      ...DEFAULT_GLOBAL_RANK_PERMISSIONS,
      muteAnyServer: true,
      deleteAnyMessage: true,
      pinAnyMessage: true,
    });
  }

  function startEditing(rank: GlobalRank) {
    setFeedback(null);
    setEditingRankId(rank.id);
    setName(rank.name);
    setIcon(rank.icon);
    setColor(rank.color);
    setColorEnd(rank.colorEnd || '');
    setGlowEnabled(Boolean(rank.glowEnabled));
    setHierarchyLevel(rank.hierarchyLevel);
    setPermissions({ ...rank.permissions });
  }

  function applyPreset(preset: 'mod' | 'senior' | 'power') {
    if (preset === 'mod') {
      setPermissions({
        ...DEFAULT_GLOBAL_RANK_PERMISSIONS,
        muteAnyServer: true,
        deleteAnyMessage: true,
        pinAnyMessage: true,
        bypassAutoModAnyServer: true,
        bypassSlowmodeAnyServer: true,
        speakInLockedAnyServer: true,
      });
    } else if (preset === 'senior') {
      setPermissions({
        ...DEFAULT_GLOBAL_RANK_PERMISSIONS,
        muteAnyServer: true,
        deleteAnyMessage: true,
        pinAnyMessage: true,
        kickAnyServer: true,
        manageChannelsAnyServer: true,
        manageRolesAnyServer: true,
        manageAutoModAnyServer: true,
        speakInLockedAnyServer: true,
        bypassSlowmodeAnyServer: true,
        bypassAutoModAnyServer: true,
        viewPrivateChannelsAnyServer: true,
      });
    } else {
      setPermissions({
        muteAnyServer: true,
        deleteAnyMessage: true,
        pinAnyMessage: true,
        kickAnyServer: true,
        manageChannelsAnyServer: true,
        manageServerAnyServer: true,
        manageRolesAnyServer: true,
        manageAutoModAnyServer: true,
        speakInLockedAnyServer: true,
        bypassSlowmodeAnyServer: true,
        bypassAutoModAnyServer: true,
        viewPrivateChannelsAnyServer: true,
        fullAccessAnyServer: true,
      });
    }
  }

  async function handleSaveRank(e: React.FormEvent) {
    e.preventDefault();
    if (savingRank) return;
    setFeedback(null);
    setSavingRank(true);

    const payload = {
      name,
      icon,
      color,
      colorEnd: colorEnd.trim() || undefined,
      glowEnabled,
      hierarchyLevel,
      permissions,
    };

    const res = editingRankId
      ? await updateGlobalRank(actingUser, editingRankId, payload)
      : await createGlobalRank(actingUser, payload);

    setSavingRank(false);
    if (!res.ok || !res.rank) {
      setFeedback({ type: 'err', text: res.error || 'Could not save rank.' });
      return;
    }

    setFeedback({
      type: 'ok',
      text: editingRankId
        ? `Updated global rank "${res.rank.name}".`
        : `Created global rank "${res.rank.name}".`,
    });
    resetForm();
  }

  async function handleDeleteRank(rank: GlobalRank) {
    setFeedback(null);
    const res = await deleteGlobalRank(actingUser, rank);
    setConfirmDeleteId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not delete rank.' });
      return;
    }
    if (editingRankId === rank.id) resetForm();
    setFeedback({ type: 'ok', text: `Deleted rank "${rank.name}".` });
  }

  async function handleAssignRank(target: UserProfile, nextRankId: string) {
    if (assigningUserId) return;
    setFeedback(null);
    const chosen = nextRankId
      ? globalRanks.find((r) => r.id === nextRankId) ?? null
      : null;
    setAssigningUserId(target.id);
    const res = await assignUserGlobalRank(actingUser, target, chosen);
    setAssigningUserId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not assign rank.' });
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, staffRankId: chosen ? chosen.id : null } : u,
      ),
    );
    setFeedback({
      type: 'ok',
      text: chosen
        ? `Assigned "${chosen.name}" to @${target.username}.`
        : `Removed staff rank from @${target.username}.`,
    });
  }

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  if (!isAdminUser(actingUser)) return null;

  const previewRank: GlobalRank = {
    id: editingRankId || 'preview',
    name: name.trim() || 'Moderator',
    icon,
    color,
    colorEnd: colorEnd.trim() || undefined,
    glowEnabled,
    hierarchyLevel,
    permissions,
    createdAt: Date.now(),
    createdBy: actingUser.id,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Global Staff Ranks
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Create custom platform-wide Staff Ranks with per-rank cross-server permissions and a badge shown on every server.
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/12 text-xs font-semibold text-white tabular-nums">
          {globalRanks.length} Rank{globalRanks.length === 1 ? '' : 's'}
        </span>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-white/[0.1] border-white/30 text-white'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Create / Edit Rank Form */}
      <form
        onSubmit={handleSaveRank}
        className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            {editingRankId ? 'Edit Global Rank' : 'Create Custom Staff Rank'}
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-white/50">Badge Preview:</span>
            <RankBadgeInline rank={previewRank} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="global-rank-name"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Rank Name
            </label>
            <input
              id="global-rank-name"
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Trial Mod, Moderator, Head Staff"
              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                Authority Power Level
              </label>
              <span className="text-xs font-bold text-white tabular-nums">
                {hierarchyLevel}
              </span>
            </div>
            <CustomSlider
              min={1}
              max={999}
              step={1}
              value={hierarchyLevel}
              onChange={setHierarchyLevel}
            />
            <p className="text-[10.5px] text-white/45">
              Higher power lets staff mute or kick lower-ranked users in any server.
            </p>
          </div>
        </div>

        {/* Icon & Colors */}
        <div className="space-y-3 pt-2 border-t border-white/10">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
              Rank Badge Icon
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_ICONS.map((ic) => (
                <button
                  key={ic.id}
                  type="button"
                  onClick={() => setIcon(ic.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    icon === ic.id
                      ? 'bg-white/[0.16] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  {ic.id !== 'none' && <RoleIconGlyph icon={ic.id} className="w-3.5 h-3.5" />}
                  <span>{ic.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                Primary Color
              </span>
              <CustomColorPicker value={color} onChange={setColor} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                  Gradient End (Optional)
                </span>
                {colorEnd && (
                  <button
                    type="button"
                    onClick={() => setColorEnd('')}
                    className="text-[10px] text-white/55 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <CustomColorPicker
                value={colorEnd || color}
                onChange={setColorEnd}
              />
            </div>

            <label className="h-9 px-3 rounded-lg bg-black/30 border border-white/10 flex items-center justify-between cursor-pointer">
              <span className="text-xs font-medium text-white/80">Badge Glow</span>
              <input
                type="checkbox"
                checked={glowEnabled}
                onChange={(e) => setGlowEnabled(e.target.checked)}
                className="accent-white"
              />
            </label>
          </div>
        </div>

        {/* Permissions */}
        <div className="space-y-3 pt-3 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
              Cross-Server Rank Permissions
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('mod')}
                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-[11px] font-medium text-white/80 cursor-pointer"
              >
                Preset: Chat Mod
              </button>
              <button
                type="button"
                onClick={() => applyPreset('senior')}
                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-[11px] font-medium text-white/80 cursor-pointer"
              >
                Preset: Senior Staff
              </button>
              <button
                type="button"
                onClick={() => applyPreset('power')}
                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-[11px] font-medium text-white/80 cursor-pointer"
              >
                Preset: Do Anything
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-2">
            {GLOBAL_RANK_PERMISSION_ITEMS.map((item) => {
              const checked = permissions[item.key];
              return (
                <label
                  key={item.key}
                  className={`rounded-lg border p-3 sm:p-2.5 flex items-start gap-3 sm:gap-2.5 cursor-pointer transition-colors ${
                    checked
                      ? 'bg-white/[0.1] border-white/35'
                      : 'bg-black/30 border-white/10 hover:bg-white/[0.05]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setPermissions((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className="mt-0.5 w-4 h-4 rounded accent-white shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[11px] text-white/50 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          {editingRankId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-white/70 hover:text-white cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={savingRank || !name.trim()}
            className="mac-glass-button glass-sheen-layer px-5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {savingRank
                ? 'Saving...'
                : editingRankId
                  ? 'Save Rank Changes'
                  : 'Create Global Rank'}
            </span>
          </button>
        </div>
      </form>

      {/* Created Ranks List */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-bold text-white">
          Created Global Ranks ({globalRanks.length})
        </h2>
        {globalRanks.length === 0 ? (
          <div className="mac-glass-subtle rounded-xl p-6 text-center text-xs text-white/50 border border-white/10">
            No global staff ranks created yet. Create your first rank above so you can assign it when accepting staff applications.
          </div>
        ) : (
          <div className="space-y-2.5">
            {globalRanks.map((rank) => {
              const activePerms = GLOBAL_RANK_PERMISSION_ITEMS.filter(
                (i) => rank.permissions[i.key],
              );
              const holdersCount = users.filter((u) => u.staffRankId === rank.id).length;

              return (
                <div
                  key={rank.id}
                  className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <RankBadgeInline rank={rank} />
                      <span className="text-xs font-semibold text-white/70 tabular-nums">
                        Power {rank.hierarchyLevel}
                      </span>
                      <span className="text-xs text-white/45 tabular-nums">
                        • {holdersCount} member{holdersCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditing(rank)}
                        className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      {confirmDeleteId === rank.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-10 sm:h-8 px-2.5 rounded text-[11px] text-white/60 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRank(rank)}
                            className="h-10 sm:h-8 px-2.5 rounded bg-rose-500/20 border border-rose-400/40 text-[11px] font-semibold text-rose-200 cursor-pointer"
                          >
                            Confirm
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rank.id)}
                          aria-label={`Delete ${rank.name}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/55 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {activePerms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activePerms.map((p) => (
                        <span
                          key={p.key}
                          className="px-2 py-0.5 rounded bg-black/35 border border-white/10 text-[10.5px] text-white/75"
                        >
                          {p.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assign Ranks Directly */}
      <div className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-white/80" />
              <span>Assign Ranks to Members</span>
            </h2>
            <p className="text-[11px] text-white/50">
              Directly grant, switch, or remove a Global Staff Rank for any member across all servers.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search user to assign or change rank..."
            className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-white/[0.06] rounded-lg bg-black/30 border border-white/[0.08]">
          {usersLoading ? (
            <p className="p-4 text-xs text-white/50">Loading users...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="p-4 text-xs text-white/50">No matching users found.</p>
          ) : (
            filteredUsers.map((target) => {
              const currentRank =
                globalRanks.find((r) => r.id === target.staffRankId) ?? null;
              return (
                <div
                  key={target.id}
                  className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMedia
                      avatarUrl={target.avatarUrl}
                      avatarColor={target.avatarColor}
                      avatarCrop={target.avatarCrop}
                      sizeClass="w-8 h-8"
                      logoClass="w-5 h-5"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-white truncate">
                          {target.displayName || target.username}
                        </span>
                        <RankBadgeInline rank={currentRank} compact />
                      </div>
                      <p className="text-[11px] text-white/50 truncate">
                        @{target.username}
                      </p>
                    </div>
                  </div>

                  <select
                    value={target.staffRankId || ''}
                    disabled={assigningUserId === target.id}
                    onChange={(e) => handleAssignRank(target, e.target.value)}
                    className="w-full sm:w-auto h-10 sm:h-8 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45 cursor-pointer"
                  >
                    <option value="" className="bg-neutral-900 text-white">
                      No Global Rank
                    </option>
                    {globalRanks.map((rank) => (
                      <option
                        key={rank.id}
                        value={rank.id}
                        className="bg-neutral-900 text-white"
                      >
                        {rank.name} (Power {rank.hierarchyLevel})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminVerificationTab({ actingUser }: { actingUser: UserProfile }) {
  const [apps, setApps] = useState<VerificationApplication[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('pending');
  const [search, setSearch] = useState('');
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [userSearch, setUserSearch] = useState('');

  useEffect(() => {
    if (!isAdminUser(actingUser)) {
      setLoading(false);
      return;
    }
    const unsub = subscribeToAllVerificationApps((list) => {
      setApps(list);
      setLoading(false);
    });
    fetchAllAdminUserRecords(actingUser).then((res) => {
      if (res.ok && res.records) {
        setUsers(res.records.map((r) => r.user));
      }
    });
    return unsub;
  }, [actingUser]);

  const counts = useMemo(
    () => ({
      all: apps.length,
      pending: apps.filter((a) => a.status === 'pending').length,
      accepted: apps.filter((a) => a.status === 'accepted').length,
      declined: apps.filter((a) => a.status === 'declined').length,
    }),
    [apps],
  );

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.username.toLowerCase().includes(q) ||
        a.displayName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.reason.toLowerCase().includes(q)
      );
    });
  }, [apps, statusFilter, search]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const list = q
      ? users.filter(
          (u) =>
            u.username.toLowerCase().includes(q) ||
            u.displayName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q),
        )
      : users;
    return [...list].sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)));
  }, [users, userSearch]);

  async function handleReview(app: VerificationApplication, status: VerificationStatus) {
    if (busyId) return;
    setFeedback(null);
    setBusyId(app.id);
    const note = draftNotes[app.id] ?? app.adminNote ?? '';
    const res = await reviewVerificationApplication(actingUser, app, status, note);
    setBusyId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not update application.' });
      return;
    }
    if (status === 'accepted' || status === 'declined') {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === app.userId ? { ...u, verified: status === 'accepted' } : u,
        ),
      );
    }
    setFeedback({
      type: 'ok',
      text:
        status === 'accepted'
          ? `@${app.username} is now Verified!`
          : `Updated @${app.username}'s verification request to ${status}.`,
    });
  }

  async function handleToggleUserVerified(target: UserProfile, verified: boolean) {
    if (busyId) return;
    setFeedback(null);
    setBusyId(target.id);
    const res = await setUserVerifiedStatus(actingUser, target, verified);
    setBusyId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not update verification.' });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, verified } : u)),
    );
    setFeedback({
      type: 'ok',
      text: verified
        ? `Verified @${target.username}.`
        : `Removed verification from @${target.username}.`,
    });
  }

  async function handleDeleteApp(app: VerificationApplication) {
    const res = await deleteVerificationApplication(actingUser, app.id);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not delete request.' });
    }
  }

  if (!isAdminUser(actingUser)) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-sky-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Verification Inbox
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Review verification applications. Accepting immediately grants the Verified checkmark across every chat, server, and profile card.
          </p>
        </div>

        <div className="text-xs text-white/65 tabular-nums">
          <strong className="text-white">{counts.pending}</strong> pending •{' '}
          <strong className="text-white">{counts.accepted}</strong> verified apps
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-white/[0.1] border-white/30 text-white'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search verification applications..."
            className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'accepted', label: `Accepted (${counts.accepted})` },
              { key: 'declined', label: `Declined (${counts.declined})` },
              { key: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer tabular-nums ${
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

      {loading ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/55">
          Loading verification requests...
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/50 border border-white/10">
          No verification requests match this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredApps.map((app) => {
            const liveUser = users.find((u) => u.id === app.userId);
            const isVerifiedNow = Boolean(liveUser?.verified);
            const noteVal = draftNotes[app.id] ?? app.adminNote ?? '';
            return (
              <div
                key={app.id}
                className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarMedia
                      avatarUrl={app.avatarUrl}
                      avatarColor={app.avatarColor}
                      avatarCrop={app.avatarCrop}
                      sizeClass="w-10 h-10"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-white truncate">
                          {app.displayName}
                        </span>
                        <VerifiedBadgeInline verified={isVerifiedNow} size="sm" />
                        <span className="text-xs text-white/55">@{app.username}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
                            app.status === 'accepted'
                              ? 'text-emerald-300 border-emerald-400/30 bg-emerald-500/12'
                              : app.status === 'declined'
                                ? 'text-rose-300 border-rose-400/30 bg-rose-500/12'
                                : 'text-amber-300 border-amber-400/30 bg-amber-500/12'
                          }`}
                        >
                          {app.status === 'accepted' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : app.status === 'declined' ? (
                            <XCircle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          <span className="capitalize">{app.status}</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-white/45 tabular-nums">
                        {app.email} • Submitted {new Date(app.submittedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteApp(app)}
                    title="Delete application"
                    className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/50 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-lg bg-black/35 border border-white/[0.08] p-3 space-y-2 text-xs">
                  <div>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/45 block">
                      Why Verified
                    </span>
                    <p className="text-white/90 whitespace-pre-wrap break-words mt-0.5">
                      {app.reason}
                    </p>
                  </div>
                  {app.highlights && (
                    <div>
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/45 block">
                        Community Contributions / Highlights
                      </span>
                      <p className="text-white/80 whitespace-pre-wrap break-words mt-0.5">
                        {app.highlights}
                      </p>
                    </div>
                  )}
                  {app.portfolioUrl && (
                    <div className="flex items-center gap-1.5 text-sky-300">
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{app.portfolioUrl}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setDraftNotes((prev) => ({ ...prev, [app.id]: e.target.value }))
                    }
                    placeholder="Optional note to applicant..."
                    className="w-full sm:flex-1 sm:min-w-[180px] h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                  />

                  <button
                    type="button"
                    disabled={busyId === app.id}
                    onClick={() => handleReview(app, 'accepted')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{app.status === 'accepted' ? 'Verified' : 'Accept & Verify'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId === app.id}
                    onClick={() => handleReview(app, 'declined')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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

      {/* Manual Direct Verify / Unverify */}
      <div className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-sky-300" />
            <span>Direct Verification Manager</span>
          </h2>
          <p className="text-[11px] text-white/50">
            Instantly verify or unverify any account directly.
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Search user to verify or unverify..."
            className="w-full h-10 sm:h-9 pl-9 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
        </div>

        <div className="max-h-64 overflow-y-auto divide-y divide-white/[0.06] rounded-lg bg-black/30 border border-white/[0.08]">
          {filteredUsers.map((target) => (
            <div
              key={target.id}
              className="px-3 py-2 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarMedia
                  avatarUrl={target.avatarUrl}
                  avatarColor={target.avatarColor}
                  avatarCrop={target.avatarCrop}
                  sizeClass="w-8 h-8"
                  logoClass="w-5 h-5"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-white truncate">
                      {target.displayName || target.username}
                    </span>
                    <VerifiedBadgeInline verified={target.verified} size="xs" />
                  </div>
                  <p className="text-[11px] text-white/50 truncate">@{target.username}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={busyId === target.id}
                onClick={() => handleToggleUserVerified(target, !target.verified)}
                className={`h-9 sm:h-auto px-3 py-1.5 sm:py-1 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                  target.verified
                    ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-400/35 text-rose-200'
                    : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/35 text-sky-200'
                }`}
              >
                {target.verified ? 'Remove Verified' : 'Verify Account'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
