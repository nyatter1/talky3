import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Ban,
  Check,
  ChevronLeft,
  Clock,
  Gamepad2,
  Lock,
  MessageSquare,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  STATUS_SORT_RANK,
  resolveMemberPresence,
  type GlobalServerEntry,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  acceptFriendRequest,
  blockUser,
  buildSocialPermissionContext,
  cancelFriendRequest,
  computeDmPermission,
  computeFriendRequestPermission,
  declineFriendRequest,
  removeFriend,
  sendFriendRequest,
  unblockUser,
  type SocialState,
} from '../lib/social';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { getNameplateById } from '../lib/nameplates';
import { buildUserNamePresentation } from '../lib/userStyles';
import { AvatarMedia } from './ProfileMedia';
import { NameplateBackdrop } from './NameplateBackdrop';
import { PresenceDot, STATUS_LABELS } from './StatusIndicator';

export type FriendsTab = 'online' | 'all' | 'pending' | 'blocked' | 'add';

interface FriendsViewProps {
  user: UserProfile;
  allUsers: UserProfile[];
  presence: Record<string, PresenceRecord>;
  social: SocialState;
  globalServers: GlobalServerEntry[];
  ownServers: ServerProfile[];
  onOpenMobileNav?: () => void;
  onOpenDm: (peer: UserProfile) => void;
  onOpenCreateGroupDm?: () => void;
  onInspectProfile: (peerId: string) => void;
  onOpenRecap2026?: () => void;
  openPendingNonce?: number;
  headerRight?: ReactNode;
  mobileBadgeCount?: number;
}

export function FriendsView({
  user,
  allUsers,
  presence,
  social,
  globalServers,
  ownServers,
  onOpenMobileNav,
  onOpenDm,
  onOpenCreateGroupDm,
  onInspectProfile,
  onOpenRecap2026,
  openPendingNonce,
  headerRight,
  mobileBadgeCount = 0,
}: FriendsViewProps) {
  const [activeTab, setActiveTab] = useState<FriendsTab>(() =>
    social.friends.length === 0 && social.incomingRequests.length === 0
      ? 'add'
      : 'online',
  );
  useEffect(() => {
    if (openPendingNonce && openPendingNonce > 0) {
      setActiveTab('pending');
      setRowError('');
    }
  }, [openPendingNonce]);
  const [filterQuery, setFilterQuery] = useState('');
  const [addUsername, setAddUsername] = useState('');
  const [addFeedback, setAddFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [rowError, setRowError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);

  const userMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) map.set(u.id, u);
    map.set(user.id, user);
    return map;
  }, [allUsers, user]);

  const friendProfiles = useMemo(() => {
    const list = social.friends
      .map((f) => userMap.get(f.userId))
      .filter((u): u is UserProfile => Boolean(u && u.id !== user.id));

    return list
      .map((u) => ({
        profile: u,
        resolved: resolveMemberPresence(u, presence, user.id, {
          friendIds: social.friendIds,
        }),
      }))
      .sort((a, b) => {
        const rankDiff =
          STATUS_SORT_RANK[a.resolved.status] - STATUS_SORT_RANK[b.resolved.status];
        if (rankDiff !== 0) return rankDiff;
        return (a.profile.displayName || a.profile.username).localeCompare(
          b.profile.displayName || b.profile.username,
        );
      });
  }, [social.friends, social.friendIds, userMap, presence, user.id]);

  const onlineFriends = useMemo(
    () => friendProfiles.filter((entry) => entry.resolved.isActive),
    [friendProfiles],
  );

  const q = filterQuery.trim().toLowerCase();

  const filteredFriends = useMemo(() => {
    const base = activeTab === 'online' ? onlineFriends : friendProfiles;
    if (!q) return base;
    return base.filter(({ profile }) => {
      const name = (profile.displayName || '').toLowerCase();
      const uname = (profile.username || '').toLowerCase();
      return name.includes(q) || uname.includes(q);
    });
  }, [activeTab, onlineFriends, friendProfiles, q]);

  const incomingEntries = useMemo(
    () =>
      social.incomingRequests
        .map((req) => ({ req, profile: userMap.get(req.fromId) }))
        .filter((item): item is { req: typeof item.req; profile: UserProfile } =>
          Boolean(item.profile),
        ),
    [social.incomingRequests, userMap],
  );

  const outgoingEntries = useMemo(
    () =>
      social.outgoingRequests
        .map((req) => ({ req, profile: userMap.get(req.toId) }))
        .filter((item): item is { req: typeof item.req; profile: UserProfile } =>
          Boolean(item.profile),
        ),
    [social.outgoingRequests, userMap],
  );

  const blockedProfiles = useMemo(() => {
    return Array.from(social.blockedIds)
      .map((id) => userMap.get(id))
      .filter((u): u is UserProfile => Boolean(u))
      .sort((a, b) =>
        (a.displayName || a.username).localeCompare(b.displayName || b.username),
      );
  }, [social.blockedIds, userMap]);

  const directoryUsers = useMemo(() => {
    const searchQ = addUsername.trim().replace(/^@+/, '').toLowerCase();
    return allUsers
      .filter((u) => u.id !== user.id && !social.blockedIds.has(u.id))
      .filter((u) => {
        if (!searchQ) return true;
        return (
          String(u.username ?? '').toLowerCase().includes(searchQ) ||
          String(u.displayName ?? '').toLowerCase().includes(searchQ)
        );
      })
      .sort((a, b) =>
        String(a.displayName || a.username || '').localeCompare(
          String(b.displayName || b.username || ''),
        ),
      );
  }, [allUsers, user.id, social.blockedIds, addUsername]);

  async function handleSendRequestByTarget(target: UserProfile) {
    if (busyId) return;
    setBusyId(target.id);
    setRowError('');
    setAddFeedback(null);
    const ctx = buildSocialPermissionContext(
      user.id,
      target.id,
      social,
      globalServers,
      ownServers,
    );
    const res = await sendFriendRequest(user, target, ctx);
    setBusyId(null);
    if (!res.ok) {
      const msg = res.error || 'Could not send friend request.';
      setAddFeedback({ type: 'error', text: msg });
      setRowError(msg);
      return;
    }
    setAddFeedback({
      type: 'success',
      text: res.autoAccepted
        ? `You and @${target.username} are now friends!`
        : `Success! Your friend request to @${target.username} was sent.`,
    });
  }

  async function handleSubmitAddForm(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = addUsername.trim().replace(/^@+/, '').toLowerCase();
    if (!cleaned) {
      setAddFeedback({ type: 'error', text: 'Enter a username to add as a friend.' });
      return;
    }
    if (cleaned === String(user.username ?? '').trim().toLowerCase()) {
      setAddFeedback({ type: 'error', text: 'You cannot add yourself as a friend.' });
      return;
    }
    const exactMatch = allUsers.find(
      (u) => u.id !== user.id && String(u.username ?? '').trim().toLowerCase() === cleaned,
    );
    if (!exactMatch) {
      setAddFeedback({
        type: 'error',
        text: `Could not find a Talky user named "@${cleaned}". Double-check the spelling.`,
      });
      return;
    }
    await handleSendRequestByTarget(exactMatch);
    setAddUsername('');
  }

  async function runRowAction(id: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    if (busyId) return;
    setBusyId(id);
    setRowError('');
    const res = await fn();
    setBusyId(null);
    if (!res.ok && res.error) {
      setRowError(res.error);
    }
  }

  const pendingCount = incomingEntries.length;

  return (
    <div className="h-full w-full flex flex-col min-w-0 overflow-hidden overflow-x-hidden">
      {/* Minimalist Friends Top Bar */}
      <div className="shrink-0 pt-[env(safe-area-inset-top)] discord-glass-header">
        <div className="min-h-12 px-3 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            {onOpenMobileNav && (
              <button
                type="button"
                onClick={onOpenMobileNav}
                aria-label={
                  mobileBadgeCount > 0
                    ? `Open Direct Messages sidebar (${mobileBadgeCount} unread)`
                    : 'Open Direct Messages sidebar'
                }
                className="relative md:hidden w-9 h-9 -ml-1 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
                {mobileBadgeCount > 0 && (
                  <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {mobileBadgeCount > 9 ? '9+' : mobileBadgeCount}
                  </span>
                )}
              </button>
            )}

            <div className="flex items-center gap-2 shrink-0">
              <Users className="w-4 h-4 text-white/75" />
              <span className="text-[15px] font-semibold text-white whitespace-nowrap">
                Friends
              </span>
            </div>
          </div>

          {/* Desktop Animated Segmented Tabs */}
          <div className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] shrink-0">
            {(
              [
                { id: 'online' as FriendsTab, label: 'Online' },
                { id: 'all' as FriendsTab, label: 'All' },
                { id: 'pending' as FriendsTab, label: 'Pending', count: pendingCount },
                { id: 'blocked' as FriendsTab, label: 'Blocked' },
              ]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setRowError('');
                  }}
                  className={`relative h-7 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-black font-semibold' : 'text-white/60 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="friends-tab-indicator"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 rounded-lg bg-white"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className={`relative z-10 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                        active ? 'bg-rose-600 text-white' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('add');
                setRowError('');
                setAddFeedback(null);
              }}
              className={`h-8 px-2.5 sm:px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'add'
                  ? 'bg-white text-black'
                  : 'bg-white/[0.1] hover:bg-white text-white hover:text-black'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Add Friend</span>
            </button>
            {onOpenCreateGroupDm && (
              <button
                type="button"
                onClick={onOpenCreateGroupDm}
                title="Create Group DM"
                aria-label="Create Group DM"
                className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-white/70 hover:text-white inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenRecap2026 && (
              <button
                type="button"
                onClick={onOpenRecap2026}
                title="Your Talky 2026"
                aria-label="Your Talky 2026"
                className="h-8 px-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[11px] font-medium text-white/65 hover:text-white inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline tabular-nums">2026</span>
              </button>
            )}
            {headerRight}
          </div>
        </div>

        {/* Mobile Single-Line Scrollable Tabs */}
        <div className="md:hidden px-3 pb-2 pt-2 border-t border-white/[0.05] flex items-center gap-1 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'online' as FriendsTab, label: 'Online' },
              { id: 'all' as FriendsTab, label: 'All' },
              { id: 'pending' as FriendsTab, label: 'Pending', count: pendingCount },
              { id: 'blocked' as FriendsTab, label: 'Blocked' },
              { id: 'add' as FriendsTab, label: 'Add' },
            ]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setRowError('');
                  if (tab.id === 'add') setAddFeedback(null);
                }}
                className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-black font-semibold'
                    : 'bg-white/[0.04] text-white/65 hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Friends Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-5 space-y-5">
        {rowError && (
          <div className="rounded-xl bg-rose-500/12 border border-rose-400/25 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span>{rowError}</span>
            <button
              type="button"
              onClick={() => setRowError('')}
              aria-label="Dismiss error"
              className="text-rose-200/70 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {(activeTab === 'online' || activeTab === 'all') && (
          <div className="space-y-4 max-w-[820px]">
            <div className="flex items-center gap-2 rounded-xl discord-glass-input border px-3 h-11 sm:h-9">
              <Search className="w-4 h-4 text-white/45 shrink-0" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search friends"
                className="flex-1 bg-transparent text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
              />
              {filterQuery && (
                <button
                  type="button"
                  onClick={() => setFilterQuery('')}
                  aria-label="Clear search"
                  className="w-8 h-8 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
              {activeTab === 'online' ? 'Online' : 'All Friends'} — {filteredFriends.length}
            </p>

            {filteredFriends.length === 0 ? (
              <div className="mac-glass-subtle rounded-2xl border border-white/10 py-14 px-6 text-center space-y-3">
                <Users className="w-8 h-8 text-white/25 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white/85">
                    {filterQuery.trim()
                      ? 'No friends match your search'
                      : activeTab === 'online'
                        ? 'No friends online right now'
                        : 'No friends yet'}
                  </p>
                  <p className="text-xs text-white/45 max-w-sm mx-auto">
                    {activeTab === 'online' && friendProfiles.length > 0
                      ? 'Check the All tab to message offline friends.'
                      : 'Add people by username or browse the Talky directory to connect.'}
                  </p>
                </div>
                {friendProfiles.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('add')}
                    className="px-4 py-2 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
                  >
                    Add a Friend
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {filteredFriends.map(({ profile, resolved }) => {
                  const deco = getAvatarDecorationById(profile.avatarDecorationId);
                  const decoAsset = deco?.items?.[0]?.asset ?? null;
                  const nameplate = getNameplateById(profile.nameplateId);
                  const namePres = buildUserNamePresentation(profile.nameStyle, {
                    compact: true,
                  });
                  const permCtx = buildSocialPermissionContext(
                    user.id,
                    profile.id,
                    social,
                    globalServers,
                    ownServers,
                  );
                  const dmPerm = computeDmPermission(user, profile, permCtx);
                  return (
                    <div
                      key={profile.id}
                      onMouseEnter={() => setHoveredRowId(profile.id)}
                      onMouseLeave={() =>
                        setHoveredRowId((curr) => (curr === profile.id ? null : curr))
                      }
                      className="relative py-3 sm:py-2.5 px-2.5 -mx-2.5 rounded-xl hover:bg-white/[0.05] flex items-center justify-between gap-3 transition-colors group"
                    >
                      {hoveredRowId === profile.id && (
                        <NameplateBackdrop
                          nameplate={nameplate}
                          animate
                          roundedClass="rounded-xl"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectProfile(profile.id)}
                        className="relative z-10 flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="relative shrink-0 overflow-visible">
                          <AvatarMedia
                            avatarUrl={profile.avatarUrl}
                            avatarColor={profile.avatarColor}
                            avatarCrop={profile.avatarCrop}
                            sizeClass="w-10 h-10 sm:w-9 sm:h-9"
                            logoClass="w-6 h-6"
                            decorationAsset={decoAsset}
                          />
                          <PresenceDot
                            status={resolved.status}
                            size="sm"
                            ringColor="#121212"
                            className="absolute -bottom-0.5 -right-0.5 z-30"
                          />
                        </div>
                        <div className="min-w-0">
                          <span
                            className={`block text-sm font-semibold text-white truncate ${
                              nameplate ? 'drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]' : ''
                            } ${namePres.className}`}
                            style={namePres.style}
                          >
                            {profile.displayName || profile.username}
                          </span>
                          {resolved.activity ? (
                            <p className="text-xs text-white/75 truncate flex items-center gap-1">
                              <Gamepad2 className="w-3 h-3 shrink-0 text-white/60" />
                              <span className="truncate">
                                Playing {resolved.activity.gameName}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs text-white/55 truncate">
                              {STATUS_LABELS[resolved.status]}
                            </p>
                          )}
                        </div>
                      </button>

                      <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenDm(profile)}
                          title={dmPerm.allowed ? 'Message' : dmPerm.reason}
                          aria-label={`Message ${profile.displayName || profile.username}`}
                          className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          {dmPerm.allowed ? (
                            <MessageSquare className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4 text-white/50" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === profile.id}
                          onClick={() =>
                            runRowAction(profile.id, () =>
                              removeFriend(user, profile.id),
                            )
                          }
                          title="Remove Friend"
                          aria-label={`Remove ${profile.displayName || profile.username}`}
                          className="w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 text-white/45 hover:text-rose-200 flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-[opacity,color,background-color] duration-150 cursor-pointer disabled:opacity-50"
                        >
                          <UserMinus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'pending' && (
          <div className="space-y-6 max-w-[820px]">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
                Incoming Requests — {incomingEntries.length}
              </p>
              {incomingEntries.length === 0 ? (
                <p className="text-xs text-white/45 py-4 border-t border-white/[0.07]">
                  No incoming friend requests.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {incomingEntries.map(({ req, profile }) => {
                    const resolved = resolveMemberPresence(profile, presence, user.id, {
                      friendIds: social.friendIds,
                    });
                    return (
                      <div
                        key={req.fromId}
                        className="py-3 sm:py-2.5 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => onInspectProfile(profile.id)}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="relative shrink-0 overflow-visible">
                            <AvatarMedia
                              avatarUrl={profile.avatarUrl}
                              avatarColor={profile.avatarColor}
                              avatarCrop={profile.avatarCrop}
                              sizeClass="w-10 h-10 sm:w-9 sm:h-9"
                              logoClass="w-6 h-6"
                            />
                            <PresenceDot
                              status={resolved.status}
                              size="sm"
                              ringColor="#121212"
                              className="absolute -bottom-0.5 -right-0.5 z-30"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {profile.displayName || profile.username}
                            </p>
                            <p className="text-xs text-white/50 truncate">
                              @{profile.username} · Incoming Friend Request
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === profile.id}
                            onClick={() =>
                              runRowAction(profile.id, () =>
                                acceptFriendRequest(user, profile.id),
                              )
                            }
                            title="Accept"
                            aria-label={`Accept friend request from ${profile.username}`}
                            className="w-9 h-9 rounded-lg bg-white text-black hover:bg-neutral-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === profile.id}
                            onClick={() =>
                              runRowAction(profile.id, () =>
                                declineFriendRequest(user, profile.id),
                              )
                            }
                            title="Ignore"
                            aria-label={`Ignore friend request from ${profile.username}`}
                            className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-rose-500/20 text-white/70 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
                Outgoing Requests — {outgoingEntries.length}
              </p>
              {outgoingEntries.length === 0 ? (
                <p className="text-xs text-white/45 py-4 border-t border-white/[0.07]">
                  No pending outgoing requests.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {outgoingEntries.map(({ req, profile }) => (
                    <div
                      key={req.toId}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectProfile(profile.id)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <AvatarMedia
                          avatarUrl={profile.avatarUrl}
                          avatarColor={profile.avatarColor}
                          avatarCrop={profile.avatarCrop}
                          sizeClass="w-9 h-9 shrink-0"
                          logoClass="w-6 h-6"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {profile.displayName || profile.username}
                          </p>
                          <p className="text-xs text-white/50 truncate">
                            @{profile.username} · Outgoing Friend Request
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === profile.id}
                        onClick={() =>
                          runRowAction(profile.id, () =>
                            cancelFriendRequest(user, profile.id),
                          )
                        }
                        title="Cancel Request"
                        aria-label={`Cancel friend request to ${profile.username}`}
                        className="h-9 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs font-semibold text-white/80 hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'blocked' && (
          <div className="space-y-4 max-w-[820px]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
              Blocked Users — {blockedProfiles.length}
            </p>
            {blockedProfiles.length === 0 ? (
              <div className="mac-glass-subtle rounded-2xl border border-white/10 py-14 px-6 text-center space-y-2">
                <Ban className="w-8 h-8 text-white/25 mx-auto" />
                <p className="text-sm font-semibold text-white/85">
                  No blocked users
                </p>
                <p className="text-xs text-white/45">
                  Users you block cannot send you direct messages or friend requests.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {blockedProfiles.map((profile) => (
                  <div
                    key={profile.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarMedia
                        avatarUrl={profile.avatarUrl}
                        avatarColor={profile.avatarColor}
                        avatarCrop={profile.avatarCrop}
                        sizeClass="w-9 h-9 shrink-0"
                        logoClass="w-6 h-6"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {profile.displayName || profile.username}
                        </p>
                        <p className="text-xs text-white/45 truncate">
                          @{profile.username} · Blocked
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === profile.id}
                      onClick={() =>
                        runRowAction(profile.id, () => unblockUser(user, profile.id))
                      }
                      className="h-9 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white text-xs font-semibold text-white hover:text-black border border-white/15 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {busyId === profile.id ? 'Unblocking...' : 'Unblock'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'add' && (
          <div className="space-y-6 max-w-[820px]">
            <div className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-3">
              <div className="space-y-1">
                <h2
                  className="text-sm font-bold uppercase tracking-wider text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Add Friend
                </h2>
                <p className="text-xs text-white/55">
                  You can add friends with their Talky username, or pick someone below.
                </p>
              </div>

              <form onSubmit={handleSubmitAddForm} className="flex flex-col sm:flex-row gap-2.5 sm:gap-2">
                <input
                  type="text"
                  value={addUsername}
                  onChange={(e) => {
                    setAddUsername(e.target.value);
                    if (addFeedback) setAddFeedback(null);
                  }}
                  placeholder="Enter a username (e.g. alice)"
                  className="flex-1 h-11 sm:h-10 px-3.5 rounded-xl discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/50"
                />
                <button
                  type="submit"
                  disabled={!addUsername.trim() || Boolean(busyId)}
                  className="h-11 sm:h-10 px-4 rounded-xl bg-white hover:bg-neutral-200 disabled:opacity-45 text-xs font-semibold text-black whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  Send Friend Request
                </button>
              </form>

              {addFeedback && (
                <p
                  className={`text-xs font-medium ${
                    addFeedback.type === 'success' ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {addFeedback.text}
                </p>
              )}
            </div>

            {/* Live Talky Directory */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/50 tabular-nums">
                People on Talky — {directoryUsers.length}
              </p>

              {directoryUsers.length === 0 ? (
                <p className="text-xs text-white/45 py-6 text-center border-t border-white/[0.07]">
                  No matching Talky accounts found.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {directoryUsers.map((target) => {
                    const ctx = buildSocialPermissionContext(
                      user.id,
                      target.id,
                      social,
                      globalServers,
                      ownServers,
                    );
                    const dmPerm = computeDmPermission(user, target, ctx);
                    const friendPerm = computeFriendRequestPermission(
                      user,
                      target,
                      ctx,
                    );
                    const resolved = resolveMemberPresence(target, presence, user.id, {
                      friendIds: social.friendIds,
                    });
                    const deco = getAvatarDecorationById(target.avatarDecorationId);
                    const decoAsset = deco?.items?.[0]?.asset ?? null;
                    const nameplate = getNameplateById(target.nameplateId);

                    return (
                      <div
                        key={target.id}
                        onMouseEnter={() => setHoveredRowId(target.id)}
                        onMouseLeave={() =>
                          setHoveredRowId((curr) => (curr === target.id ? null : curr))
                        }
                        className="relative py-2.5 px-2 -mx-2 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-3 transition-colors"
                      >
                        {hoveredRowId === target.id && (
                          <NameplateBackdrop
                            nameplate={nameplate}
                            animate
                            roundedClass="rounded-xl"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectProfile(target.id)}
                          className="relative z-10 flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="relative shrink-0 overflow-visible">
                            <AvatarMedia
                              avatarUrl={target.avatarUrl}
                              avatarColor={target.avatarColor}
                              avatarCrop={target.avatarCrop}
                              sizeClass="w-9 h-9"
                              logoClass="w-6 h-6"
                              decorationAsset={decoAsset}
                            />
                            <PresenceDot
                              status={resolved.status}
                              size="sm"
                              ringColor="#121212"
                              className="absolute -bottom-0.5 -right-0.5 z-30"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {target.displayName || target.username}
                            </p>
                            <p className="text-xs text-white/50 truncate">
                              @{target.username}
                              {!ctx.areFriends &&
                                !ctx.hasIncomingRequest &&
                                !ctx.hasOutgoingRequest &&
                                !friendPerm.allowed &&
                                friendPerm.reason && (
                                  <span className="text-white/35">
                                    {' '}
                                    · Requests restricted
                                  </span>
                                )}
                            </p>
                          </div>
                        </button>

                        <div className="relative z-10 flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenDm(target)}
                            title={dmPerm.allowed ? 'Message' : dmPerm.reason}
                            aria-label={`Message ${target.username}`}
                            className="h-9 sm:h-8 px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-xs font-semibold text-white/85 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            {dmPerm.allowed ? (
                              <MessageSquare className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-white/50" />
                            )}
                            <span className="hidden sm:inline">Message</span>
                          </button>

                          {ctx.areFriends ? (
                            <span className="h-9 sm:h-8 px-2.5 rounded-lg bg-white/[0.05] border border-white/10 text-xs font-semibold text-white/60 inline-flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Friends</span>
                            </span>
                          ) : ctx.hasIncomingRequest ? (
                            <button
                              type="button"
                              disabled={busyId === target.id}
                              onClick={() =>
                                runRowAction(target.id, () =>
                                  acceptFriendRequest(user, target.id),
                                )
                              }
                              className="h-9 sm:h-8 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                          ) : ctx.hasOutgoingRequest ? (
                            <button
                              type="button"
                              disabled={busyId === target.id}
                              onClick={() =>
                                runRowAction(target.id, () =>
                                  cancelFriendRequest(user, target.id),
                                )
                              }
                              title="Cancel friend request"
                              className="h-9 sm:h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs font-semibold text-white/75 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Pending</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!friendPerm.allowed || busyId === target.id}
                              title={
                                friendPerm.allowed
                                  ? 'Send Friend Request'
                                  : friendPerm.reason
                              }
                              onClick={() => void handleSendRequestByTarget(target)}
                              className={`h-9 sm:h-8 px-3 sm:px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                friendPerm.allowed
                                  ? 'bg-white text-black hover:bg-neutral-200 border-white cursor-pointer'
                                  : 'bg-white/[0.04] border-white/10 text-white/35 cursor-not-allowed'
                              }`}
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
