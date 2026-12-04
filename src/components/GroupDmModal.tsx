import { useMemo, useState } from 'react';
import { Check, Crown, LogOut, Search, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import {
  MAX_GROUP_DM_MEMBERS,
  addMembersToGroupDm,
  createGroupDm,
  removeOrLeaveGroupDm,
  renameGroupDm,
  type GroupDmThread,
  type SocialState,
} from '../lib/social';
import { resolveMemberPresence, type PresenceRecord } from '../lib/servers';
import { AvatarMedia } from './ProfileMedia';
import { PresenceDot } from './StatusIndicator';

interface GroupDmModalProps {
  mode: 'create' | 'manage';
  user: UserProfile;
  allUsers: UserProfile[];
  presence: Record<string, PresenceRecord>;
  social: SocialState;
  group?: GroupDmThread | null;
  onClose: () => void;
  onCreated?: (group: GroupDmThread) => void;
  onLeftOrDissolved?: (groupId: string) => void;
  onInspectProfile?: (userId: string) => void;
}

export function GroupDmModal({
  mode,
  user,
  allUsers,
  presence,
  social,
  group,
  onClose,
  onCreated,
  onLeftOrDissolved,
  onInspectProfile,
}: GroupDmModalProps) {
  const [groupName, setGroupName] = useState(group?.name ?? '');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);

  const existingMemberSet = useMemo(
    () => new Set(group?.memberIds ?? []),
    [group?.memberIds],
  );

  const candidateUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allUsers.filter((u) => {
      if (!u.id || u.id === user.id || u.isBot) return false;
      if (social.blockedIds.has(u.id) || social.blockedByIds.has(u.id)) return false;
      if (mode === 'manage' && existingMemberSet.has(u.id)) return false;
      if (!q) return true;
      return (
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const af = social.friendIds.has(a.id) ? 0 : 1;
      const bf = social.friendIds.has(b.id) ? 0 : 1;
      if (af !== bf) return af - bf;
      return (a.displayName || a.username).localeCompare(b.displayName || b.username);
    });

    return list;
  }, [allUsers, user.id, social, search, mode, existingMemberSet]);

  const userMap = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of allUsers) map.set(u.id, u);
    map.set(user.id, user);
    return map;
  }, [allUsers, user]);

  const currentMembers = useMemo(() => {
    if (!group) return [];
    return group.memberIds
      .map((id) => userMap.get(id))
      .filter((u): u is UserProfile => Boolean(u));
  }, [group, userMap]);

  function toggleSelect(uid: string) {
    setError('');
    setSelectedIds((prev) => {
      if (prev.includes(uid)) return prev.filter((id) => id !== uid);
      const maxAdd =
        mode === 'manage'
          ? MAX_GROUP_DM_MEMBERS - existingMemberSet.size
          : MAX_GROUP_DM_MEMBERS - 1;
      if (prev.length >= maxAdd) {
        setError(`Maximum ${MAX_GROUP_DM_MEMBERS} members per group DM.`);
        return prev;
      }
      return [...prev, uid];
    });
  }

  async function handleCreate() {
    if (selectedIds.length === 0) {
      setError('Pick at least 1 member to start a group DM.');
      return;
    }
    setBusy(true);
    setError('');
    const picked = selectedIds
      .map((id) => userMap.get(id))
      .filter((u): u is UserProfile => Boolean(u));
    const res = await createGroupDm({
      creator: user,
      members: picked,
      name: groupName,
    });
    setBusy(false);
    if (!res.ok || !res.group) {
      setError(res.error || 'Could not create group DM.');
      return;
    }
    onCreated?.(res.group);
    onClose();
  }

  async function handleRename() {
    if (!group) return;
    if (!groupName.trim()) {
      setError('Group name cannot be empty.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await renameGroupDm(group.groupId, user.id, groupName);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not rename group DM.');
    }
  }

  async function handleAddSelectedMembers() {
    if (!group || selectedIds.length === 0) return;
    setBusy(true);
    setError('');
    const res = await addMembersToGroupDm(group.groupId, user.id, selectedIds);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not add members.');
      return;
    }
    setSelectedIds([]);
  }

  async function handleKickOrLeave(targetId: string) {
    if (!group) return;
    setBusy(true);
    setError('');
    const res = await removeOrLeaveGroupDm(group.groupId, user.id, targetId);
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not update membership.');
      return;
    }
    if (targetId === user.id || res.dissolved) {
      onLeftOrDissolved?.(group.groupId);
      onClose();
    }
  }

  const isOwner = Boolean(group && group.ownerId === user.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Create Group DM' : 'Manage Group DM'}
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[88dvh] discord-glass-popover rounded-2xl border border-white/15 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/15 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                {mode === 'create' ? 'New Group DM' : group?.name || 'Group DM'}
              </h2>
              <p className="text-[11px] text-white/50 truncate">
                {mode === 'create'
                  ? `Select friends or members (up to ${MAX_GROUP_DM_MEMBERS})`
                  : `${currentMembers.length} member${currentMembers.length === 1 ? '' : 's'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
          {/* Group Name */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-white/55">
              Group Name {mode === 'create' ? '(optional)' : ''}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value.slice(0, 60))}
                placeholder="e.g. Squad Chat, Game Night..."
                className="flex-1 min-w-0 h-9 px-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
              {mode === 'manage' && group && groupName.trim() !== group.name && (
                <button
                  type="button"
                  disabled={busy || !groupName.trim()}
                  onClick={() => void handleRename()}
                  className="h-9 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                >
                  Save
                </button>
              )}
            </div>
          </div>

          {/* Current Members (Manage Mode) */}
          {mode === 'manage' && group && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                Current Members ({currentMembers.length})
              </p>
              <div className="rounded-xl border border-white/10 bg-black/30 divide-y divide-white/[0.06] max-h-48 overflow-y-auto">
                {currentMembers.map((m) => {
                  const resolved = resolveMemberPresence(m, presence, user.id, {
                    friendIds: social.friendIds,
                  });
                  const isGroupOwner = group.ownerId === m.id;
                  return (
                    <div
                      key={m.id}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectProfile?.(m.id)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <div className="relative shrink-0">
                          <AvatarMedia
                            avatarUrl={m.avatarUrl}
                            avatarColor={m.avatarColor}
                            avatarCrop={m.avatarCrop ?? DEFAULT_CROP}
                            sizeClass="w-7 h-7"
                            logoClass="w-4 h-4"
                          />
                          <PresenceDot
                            status={resolved.status}
                            size="xs"
                            ringColor="#101012"
                            className="absolute -bottom-0.5 -right-0.5"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate group-hover:underline flex items-center gap-1">
                            <span>{m.displayName || m.username}</span>
                            {isGroupOwner && (
                              <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                            )}
                          </p>
                          <p className="text-[10.5px] text-white/45 truncate">
                            @{m.username}
                          </p>
                        </div>
                      </button>

                      {isOwner && m.id !== user.id && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleKickOrLeave(m.id)}
                          title={`Remove @${m.username}`}
                          className="h-7 px-2 rounded-md text-[11px] font-medium text-rose-300 hover:bg-rose-500/15 inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Chips */}
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedIds.map((uid) => {
                const u = userMap.get(uid);
                if (!u) return null;
                return (
                  <button
                    key={uid}
                    type="button"
                    onClick={() => toggleSelect(uid)}
                    className="h-7 pl-2 pr-1.5 rounded-lg bg-white/[0.12] hover:bg-white/[0.18] border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="truncate max-w-[120px]">
                      {u.displayName || u.username}
                    </span>
                    <X className="w-3 h-3 text-white/70" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Add People Search & List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                {mode === 'create' ? 'Select Members' : 'Add More Members'}
              </span>
              {mode === 'manage' && selectedIds.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAddSelectedMembers()}
                  className="h-6 px-2.5 rounded-md bg-white text-black text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Add ({selectedIds.length})</span>
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search friends or users..."
                className="w-full h-9 pl-8 pr-3 rounded-lg discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
              />
            </div>

            <div className="rounded-xl border border-white/10 bg-black/30 divide-y divide-white/[0.06] max-h-56 overflow-y-auto">
              {candidateUsers.length === 0 ? (
                <p className="py-6 px-3 text-center text-xs text-white/45">
                  No available members match your search.
                </p>
              ) : (
                candidateUsers.map((candidate) => {
                  const selected = selectedIds.includes(candidate.id);
                  const isFriend = social.friendIds.has(candidate.id);
                  const resolved = resolveMemberPresence(candidate, presence, user.id, {
                    friendIds: social.friendIds,
                  });
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => toggleSelect(candidate.id)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                        selected ? 'bg-white/[0.12]' : 'hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <AvatarMedia
                            avatarUrl={candidate.avatarUrl}
                            avatarColor={candidate.avatarColor}
                            avatarCrop={candidate.avatarCrop ?? DEFAULT_CROP}
                            sizeClass="w-8 h-8"
                            logoClass="w-4 h-4"
                          />
                          <PresenceDot
                            status={resolved.status}
                            size="xs"
                            ringColor="#101012"
                            className="absolute -bottom-0.5 -right-0.5"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {candidate.displayName || candidate.username}
                            {isFriend && (
                              <span className="ml-1.5 text-[10px] font-medium text-emerald-300/85">
                                Friend
                              </span>
                            )}
                          </p>
                          <p className="text-[10.5px] text-white/45 truncate">
                            @{candidate.username}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-white border-white text-black'
                            : 'border-white/25 bg-black/40 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-300">{error}</p>
          )}
        </div>

        <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2 shrink-0 bg-black/25">
          {mode === 'manage' && group ? (
            confirmLeave ? (
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-xs text-rose-200">Leave this group DM?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                    className="h-8 px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleKickOrLeave(user.id)}
                    className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    Confirm Leave
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="h-9 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-semibold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Leave Group</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || selectedIds.length === 0}
                onClick={() => void handleCreate()}
                className="h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {busy
                    ? 'Creating...'
                    : `Create Group DM${selectedIds.length > 0 ? ` (${selectedIds.length + 1})` : ''}`}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
